package com.itsbrendo.playtestlink;

import com.google.gson.JsonObject;

import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Takes private details out of everything that leaves this computer. The list of who is who stays here. */
final class Cleaner {
    private static final Pattern KEY = Pattern.compile("(github_pat_|gh[a-z]_)[A-Za-z0-9_]+");
    private static final Pattern UUID = Pattern.compile("(?i)\\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\b");
    private static final Pattern IPV4 = Pattern.compile("\\b\\d{1,3}(?:\\.\\d{1,3}){3}\\b");
    private static final Pattern IPV6 = Pattern.compile("(?i)(?<![0-9a-z:.])(?:(?:[0-9a-f]{1,4}:){7}[0-9a-f]{1,4}|(?:[0-9a-f]{1,4}:){1,7}:(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6})?|::[0-9a-f]{1,4}(?::[0-9a-f]{1,4}){0,6})(?![0-9a-z:.])");
    private static final Pattern HOME = Pattern.compile("(?i)([a-z]:[\\\\/]+users[\\\\/]+|/home/|/Users/)[^\\\\/\\s\"']+");
    private static final Pattern MAIL = Pattern.compile("[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)+");

    private final Path file;
    private final Map<String, String> players = new LinkedHashMap<>();
    private Pattern names;

    Cleaner(Path file) {
        this.file = file;
        JsonObject saved = Files2.readJson(file);
        for (String name : saved.keySet()) players.put(name, saved.get(name).getAsString());
        rebuild();
    }

    /** A player's stand-in name, such as "Player A". It stays the same between sessions. */
    synchronized String player(String name) {
        String key = name.toLowerCase(java.util.Locale.ROOT);
        String known = players.get(key);
        if (known != null) return known;
        int n = players.size();
        String label = "Player " + (n < 26 ? String.valueOf((char) ('A' + n)) : String.valueOf(n + 1));
        players.put(key, label);
        JsonObject out = new JsonObject();
        players.forEach(out::addProperty);
        Files2.writeJson(file, out);
        rebuild();
        return label;
    }

    private void rebuild() {
        StringBuilder all = new StringBuilder();
        players.keySet().stream().sorted((a, b) -> b.length() - a.length())
                .forEach(n -> all.append(all.isEmpty() ? "" : "|").append(Pattern.quote(n)));
        names = all.isEmpty() ? null : Pattern.compile("(?i)(?<![A-Za-z0-9_])(?:" + all + ")(?![A-Za-z0-9_])");
    }

    synchronized String clean(String text) {
        text = KEY.matcher(text).replaceAll("[key]");
        text = MAIL.matcher(text).replaceAll("[email]");
        text = HOME.matcher(text).replaceAll(m -> Matcher.quoteReplacement(m.group(1) + "[user]"));
        text = UUID.matcher(text).replaceAll("[id]");
        text = IPV4.matcher(text).replaceAll("[address]");
        text = IPV6.matcher(text).replaceAll("[address]");
        if (names != null) text = names.matcher(text).replaceAll(m -> Matcher.quoteReplacement(players.getOrDefault(m.group().toLowerCase(java.util.Locale.ROOT), "a player")));
        return text;
    }

    /** One line of someone's own words, made harmless in GitHub's formatting: no mentions, links, pictures or code. */
    String words(String text) {
        text = clean(text).replaceAll("\\s+", " ").strip();
        StringBuilder out = new StringBuilder();
        for (char c : text.toCharArray()) {
            if ("\\`*_{}[]<>#|~!".indexOf(c) >= 0) out.append('\\');
            out.append(c);
            if (c == '@' || c == ':' || c == '/') out.append('\u200b');
        }
        return out.toString();
    }

    /** Log text for a code block. */
    String code(String text) {
        return clean(text).replace("```", "'''");
    }
}
