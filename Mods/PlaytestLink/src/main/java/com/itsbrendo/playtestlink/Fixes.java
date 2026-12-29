package com.itsbrendo.playtestlink;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** Reads fixes, puts their files in place with a backup, and takes them out again. Knows nothing about the running game. */
final class Fixes {
    private final Path root;
    private final Path home;
    private final Path stateFile;
    private final JsonArray applied;
    private final JsonArray waiting;
    /** Versions of fixes that broke something or were undone. They are never offered or put in by themselves again. */
    private final JsonObject unwanted;

    /** Problems with fixes that can't be offered, by fix id. */
    final Map<String, String> problems = new TreeMap<>();
    final Map<String, Fix> known = new TreeMap<>();

    Fixes(Path root, Path home) {
        this.root = root;
        this.home = home;
        stateFile = home.resolve("state.json");
        JsonObject state = Files2.readJson(stateFile);
        applied = state.has("applied") ? state.getAsJsonArray("applied") : new JsonArray();
        waiting = state.has("waiting") ? state.getAsJsonArray("waiting") : new JsonArray();
        unwanted = state.has("unwanted") ? state.getAsJsonObject("unwanted") : new JsonObject();
    }

    private void save() {
        JsonObject state = Files2.readJson(stateFile);
        state.add("applied", applied);
        state.add("waiting", waiting);
        state.add("unwanted", unwanted);
        Files2.writeJson(stateFile, state);
    }

    /** Reads every fix in a commit. One broken fix doesn't stop the others. */
    synchronized void read(GitHub github, String commit) throws IOException {
        Map<String, String> settings = new TreeMap<>();
        Map<String, Map<String, String>> files = new HashMap<>();
        Map<String, String> bad = new TreeMap<>();
        for (JsonElement e : github.tree(commit).getAsJsonArray("tree")) {
            JsonObject entry = e.getAsJsonObject();
            String[] parts = entry.get("path").getAsString().split("/", 4);
            if (parts.length < 3 || !parts[0].equals("fixes") || !Fix.ID.matcher(parts[1]).matches()) continue;
            String type = entry.get("type").getAsString();
            if (type.equals("tree")) continue;
            String mode = entry.get("mode").getAsString();
            if (!type.equals("blob") || !mode.matches("100(644|755)")) bad.put(parts[1], "it holds a link instead of a file");
            else if (entry.has("size") && entry.get("size").getAsLong() > Fix.MAX_SIZE) bad.put(parts[1], "a file is too large");
            else if (parts.length == 3 && parts[2].equals("fix.json")) settings.put(parts[1], entry.get("sha").getAsString());
            else if (parts.length == 4 && parts[2].equals("files")) files.computeIfAbsent(parts[1], k -> new TreeMap<>()).put(parts[3], entry.get("sha").getAsString());
        }
        Map<String, Fix> found = new TreeMap<>();
        for (Map.Entry<String, String> s : settings.entrySet()) {
            String id = s.getKey();
            if (bad.containsKey(id)) continue;
            Map<String, String> tree = files.getOrDefault(id, Map.of());
            String version = Files2.gitHash((s.getValue() + new TreeMap<>(tree)).getBytes(StandardCharsets.UTF_8));
            Fix old = known.get(id);
            if (old != null && old.version.equals(version)) {
                found.put(id, old);
                continue;
            }
            byte[] json = github.blob(s.getValue());
            try {
                found.put(id, new Fix(id, version, JsonParser.parseString(new String(json, StandardCharsets.UTF_8)).getAsJsonObject(), tree));
            } catch (Exception e) {
                bad.put(id, e instanceof IOException ? e.getMessage() : "its fix.json can't be read");
            }
        }
        known.clear();
        known.putAll(found);
        problems.clear();
        problems.putAll(bad);
    }

    /** Fixes that can go in now, in order. */
    synchronized List<Fix> ready() {
        List<Fix> out = new ArrayList<>();
        for (Fix fix : known.values()) {
            if (isApplied(fix.id) || isWaiting(fix.id)) continue;
            try {
                if (fix.fit(root) == Fix.Fit.READY) out.add(fix);
            } catch (IOException e) {
                problems.put(fix.id, e.getMessage());
            }
        }
        return out;
    }

    synchronized void unwanted(String id) {
        Fix fix = known.get(id);
        if (fix == null) return;
        unwanted.addProperty(id, fix.version);
        save();
    }

    synchronized boolean isUnwanted(Fix fix) {
        return unwanted.has(fix.id) && unwanted.get(fix.id).getAsString().equals(fix.version);
    }

    synchronized String describe(Fix fix) {
        if (isWaiting(fix.id)) return "goes in when the server stops";
        if (isApplied(fix.id)) return "in";
        try {
            return switch (fix.fit(root)) {
                case READY -> isUnwanted(fix) ? "was in before and was taken out" : fix.needsRestart() ? "ready, needs a restart" : "ready, works right away";
                case ALREADY_IN -> "already part of this build";
                case OTHER_BUILD -> "made for other files than this server has";
            };
        } catch (IOException e) {
            return e.getMessage();
        }
    }

    private static JsonObject find(JsonArray list, String id) {
        for (JsonElement e : list) if (e.getAsJsonObject().get("id").getAsString().equals(id)) return e.getAsJsonObject();
        return null;
    }

    synchronized boolean isApplied(String id) {
        return find(applied, id) != null;
    }

    synchronized boolean isWaiting(String id) {
        return find(waiting, id) != null;
    }

    synchronized List<String> appliedIds() {
        List<String> out = new ArrayList<>();
        applied.forEach(e -> out.add(e.getAsJsonObject().get("id").getAsString()));
        return out;
    }

    synchronized List<String> waitingIds() {
        List<String> out = new ArrayList<>();
        waiting.forEach(e -> out.add(e.getAsJsonObject().get("id").getAsString()));
        return out;
    }

    synchronized boolean hasBrokenStart() {
        for (JsonElement e : applied) if (e.getAsJsonObject().has("unproven")) return true;
        return false;
    }

    /** Downloads the files of a fix. Every file is checked against the hash that was shown. */
    Map<String, byte[]> download(GitHub github, Fix fix) throws IOException {
        Map<String, byte[]> out = new LinkedHashMap<>();
        for (Map.Entry<String, String> file : fix.files.entrySet()) {
            if (file.getValue() == null) continue;
            byte[] content = github.blob(file.getValue());
            if (file.getKey().endsWith(".json")) {
                try {
                    JsonParser.parseString(new String(content, StandardCharsets.UTF_8));
                } catch (RuntimeException e) {
                    throw new IOException(file.getKey() + " has a typing mistake: " + String.valueOf(e.getMessage()).lines().findFirst().orElse(""));
                }
            }
            out.put(file.getKey(), content);
        }
        return out;
    }

    /** Keeps the files of a fix until the server stops. */
    synchronized void hold(Fix fix, Map<String, byte[]> content) throws IOException {
        if (fix.fit(root) != Fix.Fit.READY) throw new IOException("it was made for other files than this server has");
        Path folder = home.resolve("waiting").resolve(fix.id);
        for (Map.Entry<String, byte[]> file : content.entrySet()) Files2.write(folder.resolve(file.getKey()), file.getValue());
        JsonObject entry = new JsonObject();
        entry.addProperty("id", fix.id);
        entry.addProperty("title", fix.title);
        entry.add("files", hashes(fix.files));
        entry.add("base", hashes(fix.base));
        JsonObject settings = new JsonObject();
        fix.settings.forEach(settings::add);
        entry.add("set", settings);
        waiting.add(entry);
        save();
    }

    synchronized boolean cancel(String id) {
        JsonObject entry = find(waiting, id);
        if (entry == null) return false;
        waiting.remove(entry);
        save();
        return true;
    }

    private static JsonObject hashes(Map<String, String> files) {
        JsonObject out = new JsonObject();
        files.forEach((path, hash) -> out.add(path, hash == null ? JsonNull.INSTANCE : new com.google.gson.JsonPrimitive(hash)));
        return out;
    }

    private static Map<String, String> hashes(JsonObject files) {
        Map<String, String> out = new TreeMap<>();
        for (String path : files.keySet()) out.put(path, files.get(path).isJsonNull() ? null : files.get(path).getAsString());
        return out;
    }

    /** Puts the files in place. Either all of them change or none. */
    synchronized void apply(Fix fix, Map<String, byte[]> content) throws IOException {
        if (fix.fit(root) != Fix.Fit.READY) throw new IOException("it was made for other files than this server has");
        put(fix.id, fix.title, fix.files, content, new JsonObject(), false);
    }

    private void put(String id, String title, Map<String, String> files, Map<String, byte[]> content, JsonObject settings, boolean unproven) throws IOException {
        String folder = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss")) + "_" + id;
        Path backup = home.resolve("backups").resolve(folder);
        for (String path : files.keySet()) {
            Path target = Fix.target(root, path);
            if (Files.exists(target)) Files2.write(backup.resolve(path), Files.readAllBytes(target));
        }
        JsonObject entry = new JsonObject();
        entry.addProperty("id", id);
        entry.addProperty("title", title);
        entry.addProperty("backup", folder);
        entry.add("files", hashes(files));
        entry.add("set", settings);
        if (unproven) entry.addProperty("unproven", 0);
        // Noted before the first file changes, so that a crash halfway can still be undone.
        applied.add(entry);
        save();
        try {
            for (String path : files.keySet()) {
                Path target = Fix.target(root, path);
                if (files.get(path) == null) Files.deleteIfExists(target);
                else Files2.write(target, content.get(path));
            }
        } catch (IOException | RuntimeException e) {
            restore(entry);
            throw e instanceof IOException io ? io : new IOException(e);
        }
    }

    /** Puts the backed up files back and forgets the fix. */
    private void restore(JsonObject entry) throws IOException {
        Path backup = home.resolve("backups").resolve(entry.get("backup").getAsString());
        for (String path : entry.getAsJsonObject("files").keySet()) {
            Path target = Fix.target(root, path);
            Path saved = backup.resolve(path);
            if (Files.exists(saved)) Files2.write(target, Files.readAllBytes(saved));
            else Files.deleteIfExists(target);
        }
        applied.remove(entry);
        save();
    }

    /** Takes a fix out. Returns the paths that changed. */
    synchronized List<String> undo(String id) throws IOException {
        JsonObject entry = find(applied, id);
        if (entry == null) throw new IOException("that fix isn't in");
        Map<String, String> files = hashes(entry.getAsJsonObject("files"));
        // Single settings go back one by one, because the mod may have rewritten the rest of its file.
        Map<String, byte[]> settings = new HashMap<>();
        if (entry.has("set")) for (Map.Entry<String, JsonElement> set : entry.getAsJsonObject("set").entrySet()) {
            settings.put(set.getKey(), Values.apply(Fix.target(root, set.getKey()), Values.reverse(set.getValue().getAsJsonArray())));
            files.remove(set.getKey());
        }
        boolean later = false;
        for (JsonElement e : applied) {
            JsonObject other = e.getAsJsonObject();
            if (other == entry) later = true;
            else if (later && other.getAsJsonObject("files").keySet().stream().anyMatch(files::containsKey))
                throw new IOException("take out " + other.get("id").getAsString() + " first, because it changed the same file later");
        }
        for (String path : files.keySet())
            if (!Files2.holds(Fix.target(root, path), files.get(path)))
                throw new IOException(path + " was changed by something else since. The old file is in playtestlink/backups/" + entry.get("backup").getAsString());
        restore(entry);
        for (Map.Entry<String, byte[]> set : settings.entrySet()) Files2.write(Fix.target(root, set.getKey()), set.getValue());
        List<String> changed = new ArrayList<>(files.keySet());
        changed.addAll(settings.keySet());
        return changed;
    }

    /** After the server has stopped: puts in the fixes that needed a restart. Returns a line for each. */
    synchronized List<String> applyWaiting() {
        List<String> out = new ArrayList<>();
        for (JsonElement e : waiting.deepCopy()) {
            JsonObject entry = e.getAsJsonObject();
            String id = entry.get("id").getAsString();
            try {
                if (isApplied(id)) continue; // The last stop was cut off halfway.
                Map<String, String> files = hashes(entry.getAsJsonObject("files"));
                Map<String, String> base = hashes(entry.getAsJsonObject("base"));
                Map<String, byte[]> content = new HashMap<>();
                for (String path : files.keySet()) {
                    if (!Files2.holds(Fix.target(root, path), base.get(path))) throw new IOException(path + " changed in the meantime");
                    if (files.get(path) == null) continue;
                    byte[] bytes = Files.readAllBytes(home.resolve("waiting").resolve(id).resolve(path));
                    if (!Files2.gitHash(bytes).equals(files.get(path))) throw new IOException(path + " was changed while it waited");
                    content.put(path, bytes);
                }
                // Worked out only now, because a mod may have rewritten its config file since.
                for (Map.Entry<String, JsonElement> set : entry.getAsJsonObject("set").entrySet()) {
                    byte[] bytes = Values.apply(Fix.target(root, set.getKey()), set.getValue().getAsJsonArray());
                    content.put(set.getKey(), bytes);
                    files.put(set.getKey(), Files2.gitHash(bytes));
                }
                put(id, entry.get("title").getAsString(), files, content, entry.getAsJsonObject("set"), true);
                out.add("Fix " + id + " is in place for the next start");
            } catch (IOException | RuntimeException problem) {
                out.add("Fix " + id + " was not put in: " + problem.getMessage());
            } finally {
                cancel(id);
            }
        }
        return out;
    }

    /**
     * Called very early in a start. If the last start after a restart fix never finished, that fix is taken out.
     * Returns a line for each fix that was taken out.
     */
    synchronized List<String> checkLastStart() {
        List<String> out = new ArrayList<>();
        for (int i = applied.size() - 1; i >= 0; i--) {
            JsonObject entry = applied.get(i).getAsJsonObject();
            if (!entry.has("unproven")) continue;
            if (entry.get("unproven").getAsInt() == 0) {
                entry.addProperty("unproven", 1);
                continue;
            }
            String id = entry.get("id").getAsString();
            try {
                restore(entry);
                out.add("Fix " + id + " was taken out, because the server didn't start with it");
            } catch (IOException e) {
                out.add("Fix " + id + " may stop the server from starting, and couldn't be taken out: " + e.getMessage());
            }
        }
        save();
        return out;
    }

    synchronized void startWorked() {
        applied.forEach(e -> e.getAsJsonObject().remove("unproven"));
        save();
    }

    /** One name for the pack's scripts and rules on this server. tools/playtest.py finds the commit it belongs to. */
    static String fingerprint(Path root) {
        Map<String, String> all = new TreeMap<>();
        for (String folder : List.of("kubejs/server_scripts", "config/incontrol")) {
            try (var files = Files.walk(root.resolve(folder))) {
                for (Path file : (Iterable<Path>) files.filter(Files::isRegularFile)::iterator)
                    if (file.toString().matches(".*\\.(js|json)"))
                        all.put(root.relativize(file).toString().replace('\\', '/'), Files2.gitHash(Files.readAllBytes(file)));
            } catch (IOException e) {
                return "unknown";
            }
        }
        StringBuilder text = new StringBuilder();
        all.forEach((path, hash) -> text.append(hash).append(' ').append(path).append('\n'));
        return Files2.gitHash(text.toString().getBytes(StandardCharsets.UTF_8)).substring(0, 12);
    }
}
