package com.itsbrendo.playtestlink;

import net.minecraft.commands.CommandSourceStack;
import net.minecraft.server.MinecraftServer;

import java.io.IOException;
import java.lang.reflect.InvocationTargetException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

/** Makes the running server read changed files again. */
final class Reload {
    private Reload() {}

    static CompletableFuture<Void> run(MinecraftServer server, Collection<String> paths, ErrorLog errors) {
        boolean data = paths.stream().anyMatch(p -> p.startsWith("kubejs/"));
        boolean rules = paths.stream().anyMatch(p -> p.startsWith("config/incontrol/"));
        boolean quests = paths.stream().anyMatch(p -> p.startsWith("config/ftbquests/"));
        CompletableFuture<Void> first = data ? server.reloadResources(List.copyOf(server.getPackRepository().getSelectedIds())) : CompletableFuture.completedFuture(null);
        return first.thenRunAsync(() -> {
            if (rules) rules(errors);
            if (quests) quests(server, errors);
        }, server);
    }

    /** In Control's own reload command only works for a player, so this does the same steps directly. */
    private static void rules(ErrorLog errors) {
        try {
            Class.forName("mcjty.incontrol.ErrorHandler").getMethod("clearErrors").invoke(null);
            for (String part : List.of("areas.AreaSystem", "rules.RulesManager", "spawner.SpawnerSystem", "events.EventsSystem"))
                Class.forName("mcjty.incontrol." + part).getMethod("reloadRules").invoke(null);
        } catch (InvocationTargetException e) {
            errors.add("incontrol", "Can't read the rules" + ErrorLog.trace(e.getCause()));
        } catch (ReflectiveOperationException e) {
            errors.add("incontrol", "Can't reload In Control: " + e);
        }
    }

    private static void quests(MinecraftServer server, ErrorLog errors) {
        // FTB Quests reads the players' progress back from the last save, so without this the minutes since then are lost.
        if (!server.saveEverything(true, false, true)) errors.add("ftbquests", "The world could not be saved before the quests were read again");
        CommandSourceStack source = server.createCommandSourceStack().withSuppressedOutput();
        if (server.getCommands().performPrefixedCommand(source, "ftbquests reload") == 0) errors.add("ftbquests", "FTB Quests didn't reload");
    }

    /** FTB Quests drops a chapter it can't read without a word, so quest files are read once before they go in. */
    static void checkQuests(Path home, Map<String, byte[]> content) throws IOException {
        for (Map.Entry<String, byte[]> file : content.entrySet()) {
            if (!file.getKey().endsWith(".snbt")) continue;
            Path test = home.resolve("check.snbt");
            Files.write(test, file.getValue());
            try {
                Object tag = Class.forName("dev.ftb.mods.ftblibrary.snbt.SNBT").getMethod("tryRead", Path.class).invoke(null, test);
                if (tag == null) throw new IOException(file.getKey() + " can't be read");
            } catch (InvocationTargetException e) {
                throw new IOException(file.getKey() + " has a typing mistake: " + e.getCause().getMessage());
            } catch (ReflectiveOperationException e) {
                throw new IOException("FTB Library can't check " + file.getKey());
            } finally {
                Files.deleteIfExists(test);
            }
        }
    }
}
