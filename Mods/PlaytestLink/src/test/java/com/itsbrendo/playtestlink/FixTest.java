package com.itsbrendo.playtestlink;

import com.google.gson.JsonParser;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class FixTest {
    private static final String SCRIPT = "kubejs/server_scripts/a.js";
    private static final String SETTING = "config/mod.toml";

    @TempDir
    Path root;

    private static String hash(String s) {
        return Files2.gitHash(s.getBytes());
    }

    private void file(String path, String text) throws IOException {
        Files.createDirectories(root.resolve(path).getParent());
        Files.writeString(root.resolve(path), text);
    }

    private static Fix fix(String id, String path, String before, String after) throws IOException {
        return new Fix(id, "v".repeat(40), JsonParser.parseString("{\"title\":\"t\",\"base\":{\"" + path + "\":\"" + (before == null ? "new" : hash(before)) + "\"}"
                + (after == null ? ",\"delete\":[\"" + path + "\"]" : "") + "}").getAsJsonObject(), after == null ? Map.of() : Map.of(path, hash(after)));
    }

    private Fixes fixes() {
        return new Fixes(root, root.resolve("playtestlink"));
    }

    @Test
    void onlyPackContentCanChange() {
        for (String ok : List.of(SCRIPT, "kubejs/server_scripts/sub/b.js", "kubejs/data/tnw/loot_tables/chests/x.json", "kubejs/data/tnw/structures/silo.nbt",
                "config/incontrol/spawn.json", "config/ftbquests/quests/chapters/dead_air.snbt")) assertEquals(Fix.When.LIVE, Fix.when(ok), ok);
        for (String later : List.of(SETTING, "defaultconfigs/x-server.toml", "world/serverconfig/corrosiverain-server.toml", "kubejs/data/tnw/worldgen/structure/silo.json"))
            assertEquals(Fix.When.RESTART, Fix.when(later), later);
        for (String no : List.of("mods/x.jar", "kubejs/server_scripts/x.jar", "start.bat", "user_jvm_args.txt", "server.properties", "ops.json", "kubejs/startup_scripts/x.js",
                "kubejs/config/common.properties", "config/x.jar", "config/x.bat", "config/../ops.json", "config//x.toml", "/config/x.toml", "config/..\\ops.json", "C:/x.toml",
                "playtestlink/settings.json", "config/con.toml", "config/x.toml.", "config/x.toml:y.json", "CONFIG~1/x.toml", "config/.hidden.toml", "Kubejs/server_scripts/a.js",
                "world/level.dat", "world/datapacks/x.json", "kubejs/server_scripts/", "config/incontrol/x.toml")) assertEquals(Fix.When.NEVER, Fix.when(no), no);
    }

    @Test
    void applyThenUndoGivesTheSameBytes() throws IOException {
        file(SCRIPT, "one\r\n"); // as on Windows
        Fixes fixes = fixes();
        Fix fix = fix("001-a", SCRIPT, "one\n", "two\n");
        assertEquals(Fix.Fit.READY, fix.fit(root));
        fixes.apply(fix, Map.of(SCRIPT, "two\n".getBytes()));
        assertEquals("two\n", Files.readString(root.resolve(SCRIPT)));
        assertTrue(fixes().isApplied("001-a"), "remembered after a restart");
        fixes.undo("001-a");
        assertEquals("one\r\n", Files.readString(root.resolve(SCRIPT)));
        assertFalse(fixes().isApplied("001-a"));
    }

    @Test
    void newAndDeletedFiles() throws IOException {
        Fixes fixes = fixes();
        fixes.apply(fix("001-new", SCRIPT, null, "x"), Map.of(SCRIPT, "x".getBytes()));
        fixes.undo("001-new");
        assertFalse(Files.exists(root.resolve(SCRIPT)));
        file(SCRIPT, "old");
        fixes.apply(fix("002-gone", SCRIPT, "old", null), Map.of());
        assertFalse(Files.exists(root.resolve(SCRIPT)));
        fixes().undo("002-gone"); // read back from disk, where "no file" must survive
        assertEquals("old", Files.readString(root.resolve(SCRIPT)));
        file(SETTING, "a=1");
        fixes().hold(fix("003-gone", SETTING, "a=1", null), Map.of());
        fixes().applyWaiting();
        assertFalse(Files.exists(root.resolve(SETTING)));
    }

    @Test
    void refusesAnotherBuildAndUndoOutOfOrder() throws IOException {
        file(SCRIPT, "changed by hand");
        assertEquals(Fix.Fit.OTHER_BUILD, fix("001-a", SCRIPT, "one", "two").fit(root));
        assertThrows(IOException.class, () -> fixes().apply(fix("001-a", SCRIPT, "one", "two"), Map.of(SCRIPT, "two".getBytes())));
        file(SCRIPT, "one");
        Fixes fixes = fixes();
        fixes.apply(fix("001-a", SCRIPT, "one", "two"), Map.of(SCRIPT, "two".getBytes()));
        fixes.apply(fix("002-b", SCRIPT, "two", "three"), Map.of(SCRIPT, "three".getBytes()));
        assertThrows(IOException.class, () -> fixes.undo("001-a"));
        file(SCRIPT, "by hand");
        assertThrows(IOException.class, () -> fixes.undo("002-b"));
        assertEquals("by hand", Files.readString(root.resolve(SCRIPT)));
    }

    @Test
    void linksOutOfTheServerFolderAreRefused(@TempDir Path other) throws IOException {
        Files.createDirectories(root.resolve("kubejs"));
        Files.createSymbolicLink(root.resolve("kubejs/server_scripts"), other);
        assertThrows(IOException.class, () -> Fix.target(root, SCRIPT));
    }

    @Test
    void aRestartFixThatStopsTheServerIsTakenOut() throws IOException {
        file(SETTING, "a=1");
        Fixes fixes = fixes();
        fixes.hold(fix("003-c", SETTING, "a=1", "a=2"), Map.of(SETTING, "a=2".getBytes()));
        assertEquals("a=1", Files.readString(root.resolve(SETTING)), "nothing changes while the server runs");
        fixes().applyWaiting();
        assertEquals("a=2", Files.readString(root.resolve(SETTING)));
        assertTrue(fixes().checkLastStart().isEmpty(), "first start with it");
        assertEquals(1, fixes().checkLastStart().size(), "that start never finished");
        assertEquals("a=1", Files.readString(root.resolve(SETTING)));
    }

    @Test
    void aRestartFixThatWorksStays() throws IOException {
        file(SETTING, "a=1");
        fixes().hold(fix("003-c", SETTING, "a=1", "a=2"), Map.of(SETTING, "a=2".getBytes()));
        fixes().applyWaiting();
        Fixes started = fixes();
        started.checkLastStart();
        started.startWorked();
        assertTrue(fixes().checkLastStart().isEmpty());
        assertEquals("a=2", Files.readString(root.resolve(SETTING)));
    }

    @Test
    void waitingFilesThatWereTouchedAreRefused() throws IOException {
        file(SETTING, "a=1");
        fixes().hold(fix("003-c", SETTING, "a=1", "a=2"), Map.of(SETTING, "a=2".getBytes()));
        file("playtestlink/waiting/003-c/" + SETTING, "a=evil");
        assertTrue(fixes().applyWaiting().get(0).contains("not put in"));
        assertEquals("a=1", Files.readString(root.resolve(SETTING)));
    }

    @Test
    void privateDetailsAreTakenOut() {
        Cleaner c = new Cleaner(root.resolve("players.json"));
        assertEquals("Player A", c.player("Some_Friend"));
        assertEquals("Player B", c.player("Steve"));
        String out = c.clean("some_friend at 203.0.113.7:25565 and 2001:db8::1 or fe80:0:0:0:1:2:3:4, C:\\Users\\brend\\x, /home/bob/y, a@b.com, "
                + "0a0a0a0a-1111-2222-3333-444444444444, github_pat_abc123, STEVE");
        assertEquals("Player A at [address]:25565 and [address] or [address], C:\\Users\\[user]\\x, /home/[user]/y, [email], [id], [key], Player B", out);
        assertEquals("Stevenson at 12:06:22 net.minecraft::x mod:item", c.clean("Stevenson at 12:06:22 net.minecraft::x mod:item"));
        assertEquals("Player A", new Cleaner(root.resolve("players.json")).player("some_friend"));
        String words = c.words("hi @ItsBrendo [x](http://y) <img>");
        assertFalse(words.contains("@I") || words.contains(" <img") || words.contains("http://"), words);
    }

    @Test
    void singleSettingsSurviveARewrittenFile() throws IOException {
        file(SETTING, "#note\n[a]\n\tradius = 32\n\tspeed = 1.5\n\tlist = [\"x\"]\n");
        file("config/other.json", "{\"a\":{\"b\":[1,2]},\"keep\":true}");
        String json = "{\"title\":\"t\",\"set\":{\"config/mod.toml\":[{\"key\":[\"a\",\"radius\"],\"from\":32,\"to\":63},{\"key\":[\"a\",\"speed\"],\"from\":1.5,\"to\":2},"
                + "{\"key\":[\"a\",\"list\"],\"from\":[\"x\"],\"to\":[\"x\",\"y\"]},{\"key\":[\"a\",\"extra\"],\"from\":null,\"to\":true}],"
                + "\"config/other.json\":[{\"key\":[\"a\",\"b\",\"1\"],\"from\":2,\"to\":5}]}}";
        Fix fix = new Fix("005-s", "v".repeat(40), JsonParser.parseString(json).getAsJsonObject(), Map.of());
        assertTrue(fix.needsRestart());
        assertEquals(Fix.Fit.READY, fix.fit(root));
        fixes().hold(fix, Map.of());
        file(SETTING, "[a]\r\nspeed = 1.5\r\nradius = 32\r\nlist = [\"x\"]\r\nadded_by_mod = 1\r\n");
        assertTrue(fixes().applyWaiting().get(0).contains("in place"));
        String after = Files.readString(root.resolve(SETTING));
        assertTrue(after.contains("radius = 63") && after.contains("speed = 2.0") && after.contains("added_by_mod = 1") && after.contains("extra = true"), after);
        assertEquals(Fix.Fit.ALREADY_IN, fix.fit(root));
        file(SETTING, after.replace("added_by_mod = 1", "added_by_mod = 7"));
        fixes().undo("005-s");
        after = Files.readString(root.resolve(SETTING));
        assertTrue(after.contains("radius = 32") && after.contains("speed = 1.5") && after.contains("added_by_mod = 7") && !after.contains("extra"), after);
        assertEquals("{\"a\":{\"b\":[1,2]},\"keep\":true}", Files.readString(root.resolve("config/other.json")).replaceAll("\\s", ""));
        file(SETTING, "[a]\nradius = 40\n");
        assertEquals(Fix.Fit.OTHER_BUILD, fix.fit(root));
        assertThrows(IOException.class, () -> new Fix("006-x", "v", JsonParser.parseString("{\"title\":\"t\",\"set\":{\"server.properties\":[]}}").getAsJsonObject(), Map.of()));
    }
}
