package com.itsbrendo.playtestlink;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

final class Files2 {
    static final Gson GSON = new GsonBuilder().setPrettyPrinting().serializeNulls().disableHtmlEscaping().create();

    private Files2() {}

    static JsonObject readJson(Path file) {
        try {
            if (Files.exists(file)) return JsonParser.parseString(Files.readString(file)).getAsJsonObject();
        } catch (Exception e) {
            PlaytestLink.LOG.warn("Can't read {}: {}", file.getFileName(), e.toString());
        }
        return new JsonObject();
    }

    static void writeJson(Path file, JsonObject json) {
        try {
            write(file, GSON.toJson(json).getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            PlaytestLink.LOG.warn("Can't write {}: {}", file.getFileName(), e.toString());
        }
    }

    /** Writes next to the target first, so a crash halfway never leaves half a file. */
    static void write(Path file, byte[] bytes) throws IOException {
        Files.createDirectories(file.getParent());
        Path temp = file.resolveSibling(file.getFileName() + ".new");
        Files.write(temp, bytes);
        Files.move(temp, file, StandardCopyOption.REPLACE_EXISTING);
    }

    /** The name git gives to this content. */
    static String gitHash(byte[] content) {
        try {
            MessageDigest sha = MessageDigest.getInstance("SHA-1");
            sha.update(("blob " + content.length + "\0").getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(sha.digest(content));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    static byte[] unixLines(byte[] content) {
        byte[] out = new byte[content.length];
        int n = 0;
        for (int i = 0; i < content.length; i++) {
            if (content[i] == '\r' && i + 1 < content.length && content[i + 1] == '\n') continue;
            out[n++] = content[i];
        }
        return java.util.Arrays.copyOf(out, n);
    }

    /** Whether a file holds this content. Windows line endings don't count as a difference. A null hash means "no such file". */
    static boolean holds(Path file, String hash) throws IOException {
        if (!Files.exists(file)) return hash == null;
        if (hash == null) return false;
        byte[] content = Files.readAllBytes(file);
        return gitHash(content).equals(hash) || gitHash(unixLines(content)).equals(hash);
    }
}
