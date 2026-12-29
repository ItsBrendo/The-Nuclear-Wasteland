package com.itsbrendo.playtestlink;

import com.electronwill.nightconfig.core.CommentedConfig;
import com.electronwill.nightconfig.toml.TomlParser;
import com.electronwill.nightconfig.toml.TomlWriter;
import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonNull;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.google.gson.JsonPrimitive;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

/**
 * Changes single settings inside a config file. Mods rewrite their config files on every start, so a
 * comparison of whole files would almost never fit. Each change is {"key": ["section", "name"], "from": 1, "to": 2}.
 */
final class Values {
    private Values() {}

    static boolean supports(String path) {
        return (path.endsWith(".toml") || path.endsWith(".json")) && Fix.when(path) == Fix.When.RESTART && !path.startsWith("kubejs/");
    }

    static void check(String path, JsonArray changes) throws IOException {
        if (!supports(path) || changes.isEmpty() || changes.size() > 200) throw new IOException("it can't change single settings in " + path);
        for (JsonElement e : changes) {
            JsonObject c = e.getAsJsonObject();
            if (c.getAsJsonArray("key").isEmpty() || !c.has("from") || !c.has("to") || c.get("to").isJsonNull()) throw new IOException("a setting in " + path + " is not valid");
        }
    }

    static Fix.Fit fit(Path file, JsonArray changes) throws IOException {
        if (!Files.exists(file)) return Fix.Fit.OTHER_BUILD;
        Object config = read(file);
        boolean in = true;
        boolean fits = true;
        for (JsonElement e : changes) {
            JsonObject c = e.getAsJsonObject();
            JsonElement now = get(config, c.getAsJsonArray("key"));
            if (!same(now, c.get("to"))) in = false;
            if (!same(now, c.get("from"))) fits = false;
        }
        return in ? Fix.Fit.ALREADY_IN : fits ? Fix.Fit.READY : Fix.Fit.OTHER_BUILD;
    }

    /** The whole file with the changes made. */
    static byte[] apply(Path file, JsonArray changes) throws IOException {
        if (fit(file, changes) != Fix.Fit.READY) throw new IOException(file.getFileName() + " has other settings than expected");
        Object config = read(file);
        for (JsonElement e : changes) set(config, e.getAsJsonObject().getAsJsonArray("key"), e.getAsJsonObject().get("to"));
        String text = config instanceof CommentedConfig toml ? new TomlWriter().writeToString(toml) : Files2.GSON.toJson((JsonElement) config);
        return text.getBytes(StandardCharsets.UTF_8);
    }

    static JsonArray reverse(JsonArray changes) {
        JsonArray out = new JsonArray();
        for (JsonElement e : changes) {
            JsonObject c = e.getAsJsonObject().deepCopy();
            JsonElement from = c.get("from");
            c.add("from", c.get("to"));
            c.add("to", from);
            out.add(c);
        }
        return out;
    }

    private static Object read(Path file) throws IOException {
        String text = Files.readString(file);
        try {
            return file.toString().endsWith(".toml") ? new TomlParser().parse(text) : JsonParser.parseString(text);
        } catch (RuntimeException e) {
            throw new IOException(file.getFileName() + " can't be read");
        }
    }

    private static List<String> path(JsonArray key) {
        List<String> out = new ArrayList<>();
        key.forEach(k -> out.add(k.getAsString()));
        return out;
    }

    private static JsonElement get(Object config, JsonArray key) {
        if (config instanceof CommentedConfig toml) return json(toml.get(path(key)));
        JsonElement at = (JsonElement) config;
        for (String name : path(key)) {
            if (at instanceof JsonObject o && o.has(name)) at = o.get(name);
            else if (at instanceof JsonArray a && name.matches("\\d{1,6}") && Integer.parseInt(name) < a.size()) at = a.get(Integer.parseInt(name));
            else return JsonNull.INSTANCE;
        }
        return at;
    }

    private static void set(Object config, JsonArray key, JsonElement value) throws IOException {
        List<String> path = path(key);
        if (config instanceof CommentedConfig toml) {
            if (value.isJsonNull()) toml.remove(path);
            else toml.set(path, plain(value, toml.get(path)));
            return;
        }
        String last = path.get(path.size() - 1);
        JsonArray above = new JsonArray();
        path.subList(0, path.size() - 1).forEach(above::add);
        JsonElement parent = get(config, above);
        if (parent instanceof JsonObject o && value.isJsonNull()) o.remove(last);
        else if (parent instanceof JsonObject o) o.add(last, value);
        else if (parent instanceof JsonArray a && last.matches("\\d{1,6}") && Integer.parseInt(last) < a.size()) a.set(Integer.parseInt(last), value);
        else throw new IOException("there is no setting " + String.join(".", path));
    }

    private static JsonElement json(Object value) {
        if (value instanceof Number n) return new JsonPrimitive(n);
        if (value instanceof Boolean b) return new JsonPrimitive(b);
        if (value instanceof List<?> list) {
            JsonArray out = new JsonArray();
            list.forEach(x -> out.add(json(x)));
            return out;
        }
        return value == null ? JsonNull.INSTANCE : new JsonPrimitive(value.toString());
    }

    private static Object plain(JsonElement value, Object old) throws IOException {
        if (value instanceof JsonArray list) {
            List<Object> out = new ArrayList<>();
            for (JsonElement e : list) out.add(plain(e, null));
            return out;
        }
        if (!(value instanceof JsonPrimitive p)) throw new IOException("a setting has a value that a config file can't hold");
        if (p.isBoolean()) return p.getAsBoolean();
        if (p.isString()) return p.getAsString();
        double d = p.getAsDouble();
        if (old instanceof Double || old instanceof Float || p.getAsString().contains(".") || d != Math.rint(d)) return d;
        long l = p.getAsLong();
        return l == (int) l ? (Object) (int) l : (Object) l;
    }

    private static boolean same(JsonElement a, JsonElement b) {
        if (a instanceof JsonArray x && b instanceof JsonArray y) {
            if (x.size() != y.size()) return false;
            for (int i = 0; i < x.size(); i++) if (!same(x.get(i), y.get(i))) return false;
            return true;
        }
        if (a instanceof JsonPrimitive x && b instanceof JsonPrimitive y && x.isNumber() && y.isNumber()) return x.getAsDouble() == y.getAsDouble();
        return a.equals(b);
    }
}
