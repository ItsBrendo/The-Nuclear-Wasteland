package com.itsbrendo.playtestlink;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/** Talks to GitHub's API and nothing else. It never follows a redirect to another place. */
final class GitHub {
    private static final int MAX = 16 << 20;
    private static final String API = api();

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15))
            .followRedirects(HttpClient.Redirect.NEVER).build();
    private final String repo;
    private final String key;
    private String etag = "";
    private String head = "";

    GitHub(String repo, String key) {
        this.repo = repo;
        this.key = key;
    }

    /** Tests may use a stand-in, but only one on this same computer. */
    private static String api() {
        String test = System.getProperty("playtestlink.api", "");
        return test.matches("http://127\\.0\\.0\\.1:\\d+") ? test : "https://api.github.com";
    }

    static final class Refused extends IOException {
        final int status;

        Refused(int status, String message) {
            super(message);
            this.status = status;
        }
    }

    private HttpResponse<InputStream> send(String method, String path, String body, String accept, String ifNew) throws IOException {
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(API + "/repos/" + repo + path))
                .timeout(Duration.ofSeconds(60))
                .header("Authorization", "Bearer " + key)
                .header("Accept", accept)
                .header("User-Agent", "playtest-link")
                .header("X-GitHub-Api-Version", "2022-11-28")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8));
        if (!ifNew.isEmpty()) request.header("If-None-Match", ifNew);
        try {
            return http.send(request.build(), HttpResponse.BodyHandlers.ofInputStream());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IOException("stopped");
        }
    }

    private byte[] call(String method, String path, String body, String accept) throws IOException {
        HttpResponse<InputStream> answer = send(method, path, body, accept, "");
        try (InputStream in = answer.body()) {
            byte[] bytes = in.readNBytes(MAX + 1);
            int status = answer.statusCode();
            if (status / 100 != 2) throw refused(status);
            if (bytes.length > MAX) throw new IOException("GitHub's answer is too large");
            return bytes;
        }
    }

    private static Refused refused(int status) {
        return new Refused(status, switch (status) {
            case 401 -> "GitHub didn't accept the key. It is wrong, expired or deleted";
            case 403, 429 -> "GitHub refused. The key lacks a permission, or its hourly limit is used up";
            case 404 -> "the key can't see the repository, the branch or the report page";
            case 301, 302, 307, 308 -> "the repository was moved or renamed";
            default -> "GitHub answered " + status;
        });
    }

    private JsonElement json(String method, String path, JsonObject body) throws IOException {
        return JsonParser.parseString(new String(call(method, path, body == null ? null : body.toString(), "application/vnd.github+json"), StandardCharsets.UTF_8));
    }

    boolean isPrivate() throws IOException {
        JsonObject about = json("GET", "", null).getAsJsonObject();
        return about.has("private") && about.get("private").getAsBoolean();
    }

    /** The newest commit of a branch. Asking again when nothing changed doesn't use up GitHub's limit. */
    String head(String branch) throws IOException {
        HttpResponse<InputStream> answer = send("GET", "/commits/" + branch, null, "application/vnd.github.sha", etag);
        try (InputStream in = answer.body()) {
            byte[] bytes = in.readNBytes(200);
            if (answer.statusCode() == 304) return head;
            if (answer.statusCode() != 200) throw refused(answer.statusCode());
            String sha = new String(bytes, StandardCharsets.UTF_8).strip();
            if (!sha.matches("[0-9a-f]{40}")) throw new IOException("GitHub gave no commit name");
            etag = answer.headers().firstValue("ETag").orElse("");
            return head = sha;
        }
    }

    JsonObject tree(String commit) throws IOException {
        JsonObject tree = json("GET", "/git/trees/" + commit + "?recursive=1", null).getAsJsonObject();
        if (tree.has("truncated") && tree.get("truncated").getAsBoolean()) throw new IOException("GitHub sent an incomplete file list");
        return tree;
    }

    /** A file by the hash of its content, checked on arrival. */
    byte[] blob(String hash) throws IOException {
        byte[] bytes = call("GET", "/git/blobs/" + hash, null, "application/vnd.github.raw+json");
        if (!Files2.gitHash(bytes).equals(hash)) throw new IOException("a file arrived damaged");
        return bytes;
    }

    long comment(int page, String text) throws IOException {
        JsonObject body = new JsonObject();
        body.addProperty("body", text);
        return json("POST", "/issues/" + page + "/comments", body).getAsJsonObject().get("id").getAsLong();
    }

    void editComment(long id, String text) throws IOException {
        JsonObject body = new JsonObject();
        body.addProperty("body", text);
        json("PATCH", "/issues/comments/" + id, body);
    }
}
