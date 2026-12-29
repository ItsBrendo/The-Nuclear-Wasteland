package com.itsbrendo.playtestlink;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;
import java.util.regex.Pattern;

/**
 * One change from the private repository: the folder fixes/&lt;id&gt;/ with fix.json and files/.
 * It can only touch pack settings and scripts. It can never add a program: no jars, no start files, no startup scripts.
 */
final class Fix {
    static final Pattern ID = Pattern.compile("[0-9]{3}-[a-z0-9]+(?:-[a-z0-9]+)*");
    static final int MAX_FILES = 60;
    static final int MAX_SIZE = 4 << 20;
    private static final Pattern NAME = Pattern.compile("[A-Za-z0-9_][A-Za-z0-9_.-]*");
    private static final Pattern WINDOWS_DEVICE = Pattern.compile("(?i)(con|prn|aux|nul|com[0-9]|lpt[0-9])(\\..*)?");

    enum When { LIVE, RESTART, NEVER }

    enum Fit { READY, ALREADY_IN, OTHER_BUILD }

    final String id;
    final String title;
    final String why;
    /** Path in the server folder, and the git hash of the new content. Null deletes the file. */
    final Map<String, String> files = new TreeMap<>();
    /** What the server must hold before the fix. Null means the file must not exist yet. */
    final Map<String, String> base = new TreeMap<>();
    /** Single settings to change inside config files, by path. */
    final Map<String, JsonArray> settings = new TreeMap<>();
    /** Changes whenever anything in the fix changes, so an approval counts for exactly what was shown. */
    final String version;

    Fix(String id, String version, JsonObject json, Map<String, String> tree) throws IOException {
        this.id = id;
        this.version = version;
        title = text(json, "title", 100);
        why = text(json, "why", 400);
        if (title.isEmpty()) throw new IOException("it has no title");
        files.putAll(tree);
        if (json.has("delete")) for (JsonElement e : json.getAsJsonArray("delete")) files.put(e.getAsString(), null);
        if (json.has("set")) for (Map.Entry<String, JsonElement> e : json.getAsJsonObject("set").entrySet()) {
            Values.check(e.getKey(), e.getValue().getAsJsonArray());
            if (files.containsKey(e.getKey())) throw new IOException("it changes " + e.getKey() + " twice");
            settings.put(e.getKey(), e.getValue().getAsJsonArray());
        }
        int count = files.size() + settings.size();
        if (count == 0 || count > MAX_FILES) throw new IOException("it changes " + count + " files");
        JsonObject before = json.has("base") ? json.getAsJsonObject("base") : new JsonObject();
        for (String path : files.keySet()) {
            if (when(path) == When.NEVER) throw new IOException("it isn't allowed to change " + path);
            if (!before.has(path)) throw new IOException("it doesn't say what it changes " + path + " from");
            String hash = before.get(path).getAsString();
            if (!hash.equals("new") && !hash.matches("[0-9a-f]{40}")) throw new IOException("the starting point of " + path + " is not valid");
            base.put(path, hash.equals("new") ? null : hash);
        }
    }

    private static String text(JsonObject json, String name, int max) {
        String s = json.has(name) ? json.get(name).getAsString().replaceAll("[\\p{Cntrl}\u00a7]", " ").strip() : "";
        return s.length() > max ? s.substring(0, max) : s;
    }

    /** Whether a path may be changed, and if that works while people play. Everything not listed is refused. */
    static When when(String path) {
        String[] parts = path.split("/", -1);
        if (parts.length < 2 || path.length() > 200) return When.NEVER;
        for (String part : parts)
            if (!NAME.matcher(part).matches() || part.endsWith(".") || WINDOWS_DEVICE.matcher(part).matches()) return When.NEVER;
        String type = path.substring(path.lastIndexOf('.') + 1);
        if (path.startsWith("kubejs/server_scripts/")) return type.equals("js") ? When.LIVE : When.NEVER;
        if (path.startsWith("kubejs/data/")) {
            if (parts.length < 5 || !type.matches("json|nbt|mcfunction")) return When.NEVER;
            // The game reads these once, while a world loads.
            return parts[3].matches("worldgen|dimension|dimension_type|damage_type|chat_type|trim_material|trim_pattern") ? When.RESTART : When.LIVE;
        }
        if (path.startsWith("config/incontrol/")) return type.equals("json") ? When.LIVE : When.NEVER;
        if (path.startsWith("config/ftbquests/quests/")) return type.equals("snbt") ? When.LIVE : When.NEVER;
        if (path.startsWith("config/") || path.startsWith("defaultconfigs/") || path.startsWith("world/serverconfig/"))
            return type.toLowerCase(Locale.ROOT).matches("toml|json|json5|cfg|snbt|properties") ? When.RESTART : When.NEVER;
        return When.NEVER;
    }

    boolean needsRestart() {
        return !settings.isEmpty() || files.keySet().stream().anyMatch(p -> when(p) == When.RESTART);
    }

    /** The place on disk. A shortcut or link in the way that leads out of the server folder is refused. */
    static Path target(Path root, String path) throws IOException {
        if (when(path) == When.NEVER) throw new IOException("not allowed: " + path);
        Path real = root.toRealPath();
        Path target = real.resolve(path).normalize();
        Path there = target;
        while (!Files.exists(there, java.nio.file.LinkOption.NOFOLLOW_LINKS)) there = there.getParent();
        if (!target.startsWith(real) || !there.toRealPath().equals(there)) throw new IOException(path + " leads outside the server folder");
        return target;
    }

    Fit fit(Path root) throws IOException {
        boolean in = true;
        boolean fits = true;
        for (String path : files.keySet()) {
            Path target = target(root, path);
            if (!Files2.holds(target, files.get(path))) in = false;
            if (!Files2.holds(target, base.get(path))) fits = false;
        }
        for (String path : settings.keySet()) {
            Fit one = Values.fit(target(root, path), settings.get(path));
            if (one != Fit.ALREADY_IN) in = false;
            if (one != Fit.READY) fits = false;
        }
        return in ? Fit.ALREADY_IN : fits ? Fit.READY : Fit.OTHER_BUILD;
    }
}
