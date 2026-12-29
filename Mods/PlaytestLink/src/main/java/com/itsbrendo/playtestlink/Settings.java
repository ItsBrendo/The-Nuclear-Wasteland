package com.itsbrendo.playtestlink;

import com.google.gson.JsonObject;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

/** playtestlink/settings.json, and the key in its own file. */
final class Settings {
    private static final String KEY_HELP = "Replace this line with your GitHub key. It starts with github_pat_. Never share this file.\n";

    private final Path file;
    private final Path keyFile;
    private final JsonObject json;
    String key = "";
    String keyProblem = "";

    Settings(Path home) {
        file = home.resolve("settings.json");
        keyFile = home.resolve("key.txt");
        json = Files2.readJson(file);
        fill("on", true);
        fill("applyWithoutAsking", false);
        if (!json.has("repository")) json.addProperty("repository", "ItsBrendo/TNW-Playtest");
        if (!json.has("branch")) json.addProperty("branch", "live");
        if (!json.has("reportPage")) json.addProperty("reportPage", 1);
        Files2.writeJson(file, json);
        readKey();
    }

    private void fill(String name, boolean value) {
        if (!json.has(name)) json.addProperty(name, value);
    }

    void readKey() {
        key = "";
        keyProblem = "";
        try {
            if (!Files.exists(keyFile)) Files.writeString(keyFile, KEY_HELP);
            String text = Files.readString(keyFile).replace("\ufeff", "").strip();
            // Only fine-grained keys, because an older kind opens every repository of its owner.
            if (text.matches("github_pat_[A-Za-z0-9_]{20,}")) key = text;
            else keyProblem = text.isEmpty() || text.equals(KEY_HELP.strip()) ? "no key yet, so reports stay on this computer"
                    : "playtestlink/key.txt doesn't hold a fine-grained GitHub key (they start with github_pat_)";
        } catch (IOException e) {
            keyProblem = "playtestlink/key.txt can't be read";
        }
    }

    boolean on() {
        return json.get("on").getAsBoolean();
    }

    boolean auto() {
        return json.get("applyWithoutAsking").getAsBoolean();
    }

    void set(String name, boolean value) {
        json.addProperty(name, value);
        Files2.writeJson(file, json);
    }

    String repo() {
        String repo = json.get("repository").getAsString();
        return repo.matches("[A-Za-z0-9-]+/[A-Za-z0-9._-]+") ? repo : "invalid/invalid";
    }

    String branch() {
        String branch = json.get("branch").getAsString();
        return branch.matches("[A-Za-z0-9][A-Za-z0-9_-]*") ? branch : "live";
    }

    int page() {
        return json.get("reportPage").getAsInt();
    }
}
