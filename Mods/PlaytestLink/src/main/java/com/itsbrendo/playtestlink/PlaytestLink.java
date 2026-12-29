package com.itsbrendo.playtestlink;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.mojang.brigadier.arguments.StringArgumentType;
import net.minecraft.ChatFormatting;
import net.minecraft.commands.CommandSourceStack;
import net.minecraft.commands.Commands;
import net.minecraft.network.chat.ClickEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.HoverEvent;
import net.minecraft.network.chat.MutableComponent;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerPlayer;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.event.RegisterCommandsEvent;
import net.minecraftforge.event.TickEvent;
import net.minecraftforge.event.entity.living.LivingDeathEvent;
import net.minecraftforge.event.entity.player.PlayerEvent;
import net.minecraftforge.event.server.ServerStartedEvent;
import net.minecraftforge.event.server.ServerStoppingEvent;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.loading.FMLEnvironment;
import net.minecraftforge.fml.loading.FMLPaths;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

/**
 * For Brendan's own test server only. It must never be in a pack that players download.
 * It does nothing in a player's game: it only wakes up on a dedicated server.
 */
@Mod("playtestlink")
public class PlaytestLink {
    static final Logger LOG = LoggerFactory.getLogger("PlaytestLink");
    private static final int FIX_CHECK = 60; // seconds
    private static final int SEND_EVERY = 30;
    private static final int SUMMARY_EVERY = 300;
    private static final int MAX_NOTE = 300;

    private Path root;
    private Path home;
    private Settings settings;
    Cleaner cleaner;
    ErrorLog errors;
    Outbox outbox;
    Fixes fixes;
    JsonObject pace = new JsonObject();
    String fingerprint = "unknown";
    int startMark;

    private MinecraftServer server;
    private Session session;
    private ScheduledExecutorService worker;
    private GitHub github;
    private volatile String connection = "not checked yet";
    private long nextSummary;
    private volatile int errorsSent;
    private String seenCommit = "";
    private int failures;
    private volatile long tryAgainAt;
    private volatile boolean busy;
    private String lastFix = "";
    private long lastFixAt;
    private final Map<String, String> offered = new HashMap<>();
    private final Map<UUID, Long> lastNote = new HashMap<>();

    public PlaytestLink() {
        if (FMLEnvironment.dist != Dist.DEDICATED_SERVER) return;
        root = FMLPaths.GAMEDIR.get().toAbsolutePath().normalize();
        home = root.resolve("playtestlink");
        try {
            Files.createDirectories(home);
        } catch (IOException e) {
            LOG.error("Can't make the playtestlink folder, so Playtest Link stays off", e);
            return;
        }
        settings = new Settings(home);
        cleaner = new Cleaner(home.resolve("players.json"));
        errors = new ErrorLog();
        outbox = new Outbox(home.resolve("outbox.json"));
        fixes = new Fixes(root, home);
        for (String line : fixes.checkLastStart()) {
            LOG.warn(line);
            outbox.event("**" + line + "**");
        }
        readPace();
        MinecraftForge.EVENT_BUS.register(this);
    }

    private void readPace() {
        Path file = home.resolve("pace.json");
        try (var in = PlaytestLink.class.getResourceAsStream("/playtestlink-pace.json")) {
            if (!Files.exists(file)) Files.write(file, in.readAllBytes());
        } catch (IOException e) {
            LOG.warn("Can't write pace.json: {}", e.toString());
        }
        pace = Files2.readJson(file);
    }

    // ---- The server's life ----

    @SubscribeEvent
    public void started(ServerStartedEvent event) {
        server = event.getServer();
        fingerprint = Fixes.fingerprint(root);
        if (fixes.hasBrokenStart()) {
            fixes.startWorked();
            outbox.event("The server started fine with its restart fixes. In now: " + String.join(", ", fixes.appliedIds()));
        }
        startMark = errors.mark();
        errorsSent = startMark;
        session = new Session(this, server);
        listenToQuests();
        Runtime.getRuntime().addShutdownHook(new Thread(this::applyAfterStop, "PlaytestLink fixes"));
        connect();
        worker = Executors.newSingleThreadScheduledExecutor(r -> {
            Thread t = new Thread(r, "PlaytestLink");
            t.setDaemon(true);
            return t;
        });
        worker.scheduleWithFixedDelay(this::exchange, 3, 1, TimeUnit.SECONDS);
        LOG.info("Playtest Link is {}. {}", settings.on() ? "on" : "off", settings.keyProblem.isEmpty() ? "Repository: " + settings.repo() : settings.keyProblem);
    }

    private void connect() {
        settings.readKey();
        github = settings.key.isEmpty() ? null : new GitHub(settings.repo(), settings.key);
        connection = settings.keyProblem.isEmpty() ? "not checked yet" : settings.keyProblem;
        failures = 0;
        tryAgainAt = 0;
        seenCommit = "";
    }

    @SubscribeEvent
    public void stopping(ServerStoppingEvent event) {
        if (session == null) return;
        String summary = session.summary(true);
        if (session.hasPlayers()) saveReport(summary);
        outbox.summary(summary);
        CompletableFuture<Void> last = CompletableFuture.runAsync(() -> {
            nextSummary = 0;
            tryAgainAt = 0;
            send();
        }, worker);
        try {
            last.get(20, TimeUnit.SECONDS);
        } catch (Exception e) {
            LOG.warn("The last report wasn't sent. It is in playtestlink/reports");
        }
        worker.shutdownNow();
    }

    /**
     * Restart fixes go in as the very last thing, because Forge writes the world's settings files once more while it stops.
     */
    private void applyAfterStop() {
        try {
            server.getRunningThread().join(90_000);
            if (server.getRunningThread().isAlive()) return; // Not safe yet. The fixes wait for the next stop.
        } catch (InterruptedException e) {
            return;
        }
        for (String line : fixes.applyWaiting()) {
            System.out.println("[PlaytestLink] " + line);
            outbox.event(line + ".");
        }
    }

    private void saveReport(String text) {
        try {
            Files2.write(home.resolve("reports").resolve(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm")) + ".md"), text.getBytes(StandardCharsets.UTF_8));
        } catch (IOException e) {
            LOG.warn("Can't save the report: {}", e.toString());
        }
    }

    // ---- Events in the game ----

    @SubscribeEvent
    public void tick(TickEvent.ServerTickEvent event) {
        if (event.phase == TickEvent.Phase.END && session != null && server.getTickCount() % Session.EVERY == 0) session.look();
    }

    @SubscribeEvent(priority = EventPriority.LOWEST)
    public void death(LivingDeathEvent event) {
        if (session != null && !event.getEntity().level().isClientSide) session.death(event.getEntity(), event.getSource());
    }

    @SubscribeEvent
    public void joined(PlayerEvent.PlayerLoggedInEvent event) {
        if (!(event.getEntity() instanceof ServerPlayer p)) return;
        cleaner.player(p.getGameProfile().getName());
        p.sendSystemMessage(text("This is a test server. Your progress, deaths and position are recorded for testing, without your name or chat. Found a problem? Type /bug and what happened.", ChatFormatting.GRAY));
        if (p.hasPermissions(4)) server.execute(() -> offers(p));
    }

    /** FTB Quests is used by name, so that the link also runs without it. */
    private void listenToQuests() {
        try {
            Object event = Class.forName("dev.ftb.mods.ftbquests.events.ObjectCompletedEvent").getField("QUEST").get(null);
            Class<?> actor = Class.forName("dev.architectury.event.EventActor");
            Object pass = Class.forName("dev.architectury.event.EventResult").getMethod("pass").invoke(null);
            Object listener = java.lang.reflect.Proxy.newProxyInstance(actor.getClassLoader(), new Class<?>[]{actor}, (self, method, args) -> switch (method.getName()) {
                case "act" -> {
                    try {
                        Object quest = args[0].getClass().getMethod("getQuest").invoke(args[0]);
                        long id = quest.getClass().getField("id").getLong(quest);
                        // Not getTitle(): that one only works in a player's game.
                        String raw = (String) quest.getClass().getMethod("getRawTitle").invoke(quest);
                        String title = raw.isEmpty() ? "Untitled quest " + String.format("%016X", id) : raw;
                        server.execute(() -> session.quest(String.format("%016X", id), title));
                    } catch (Exception e) {
                        LOG.warn("Can't read a finished quest: {}", e.toString());
                    }
                    yield pass;
                }
                case "equals" -> self == args[0];
                case "hashCode" -> System.identityHashCode(self);
                default -> "PlaytestLink";
            });
            Class.forName("dev.architectury.event.Event").getMethod("register", Object.class).invoke(event, listener);
        } catch (ReflectiveOperationException e) {
            LOG.warn("Can't follow quests: {}", e.toString());
        }
    }

    // ---- Talking to GitHub, on its own thread ----

    private int seconds;

    private void exchange() {
        try {
            seconds++;
            if (seconds % 60 == 0) server.execute(() -> outbox.summary(session.summary(false)));
            if (seconds % 20 == 0) newErrors();
            if (seconds % SEND_EVERY == 5) send();
            if (seconds % FIX_CHECK == 6 || seconds == 6) check();
        } catch (Throwable e) {
            LOG.warn("Playtest Link had a problem: {}", e.toString());
        }
    }

    private boolean online() {
        return settings.on() && github != null && System.currentTimeMillis() >= tryAgainAt;
    }

    private void failed(IOException e) {
        connection = e.getMessage() == null ? e.toString() : e.getMessage();
        // Waits longer after each failure, up to half an hour.
        tryAgainAt = System.currentTimeMillis() + Math.min(1800, 30L << Math.min(failures++, 6)) * 1000;
        if (failures == 1) LOG.warn("Can't reach the playtest repository: {}", connection);
    }

    /** Asked before every report: nothing leaves this computer unless GitHub says the repository is private right now. */
    private boolean safe() throws IOException {
        if (!github.isPrivate()) {
            tryAgainAt = System.currentTimeMillis() + 1800_000L;
            connection = "the repository is public, so nothing is sent there";
            LOG.warn("Playtest Link sends nothing: {}", connection);
            return false;
        }
        return true;
    }

    private void newErrors() {
        if (busy) return;
        List<ErrorLog.Kind> fresh = errors.since(errorsSent);
        if (fresh.isEmpty()) return;
        errorsSent = errors.mark();
        StringBuilder out = new StringBuilder("**New errors in the log** (" + fresh.size() + ")");
        if (!lastFix.isEmpty() && System.currentTimeMillis() - lastFixAt < 600_000) {
            out.append(", within 10 minutes of fix ").append(lastFix);
            if (fresh.stream().anyMatch(k -> k.source.startsWith("KubeJS"))) {
                String id = lastFix;
                server.execute(() -> tellOperators(text("A script error appeared after fix " + id + ". ", ChatFormatting.YELLOW).append(button("Take it out", "/playtest undo " + id, ChatFormatting.RED))));
            }
        }
        for (ErrorLog.Kind kind : fresh.subList(0, Math.min(8, fresh.size())))
            out.append("\n\n```\n").append(cleaner.code(kind.source + ": " + kind.text)).append("\n```");
        if (fresh.size() > 8) out.append("\n\n").append(fresh.size() - 8).append(" more are in the server's log.");
        outbox.event(out.toString());
    }

    private void send() {
        if (!online()) return;
        long now = System.currentTimeMillis();
        boolean summary = session.hasPlayers() && now >= nextSummary;
        if (!summary && outbox.waiting() == 0) return;
        try {
            if (!safe()) return;
            outbox.send(github, settings.page(), summary);
            if (summary) nextSummary = now + SUMMARY_EVERY * 1000L;
            connection = "connected";
            failures = 0;
        } catch (IOException e) {
            failed(e);
        }
    }

    private void check() {
        if (!online()) return;
        try {
            String commit = github.head(settings.branch());
            if (!commit.equals(seenCommit)) {
                fixes.read(github, commit);
                seenCommit = commit;
                fixes.problems.forEach((id, why) -> LOG.warn("Fix {} can't be used: {}", id, why));
            }
            connection = "connected";
            failures = 0;
            List<Fix> ready = fixes.ready();
            for (Fix fix : ready) {
                if (fixes.isUnwanted(fix)) continue;
                if (settings.auto()) {
                    // One at a time, so that a problem belongs to one fix.
                    if (!busy) server.execute(() -> take(fix.id, fix.version, this::tellOperators));
                    break;
                }
                if (fix.version.equals(offered.put(fix.id, fix.version))) continue;
                server.execute(() -> {
                    for (ServerPlayer p : server.getPlayerList().getPlayers()) if (p.hasPermissions(4)) offer(p, fix);
                });
            }
        } catch (IOException e) {
            failed(e);
        }
    }

    // ---- Fixes ----

    private void offers(ServerPlayer p) {
        if (settings.on()) for (Fix fix : fixes.ready()) if (!fixes.isUnwanted(fix)) offer(p, fix);
    }

    private void offer(ServerPlayer p, Fix fix) {
        p.sendSystemMessage(text("New fix: ", ChatFormatting.GREEN).append(text(fix.title, ChatFormatting.WHITE))
                .append(text(fix.needsRestart() ? " (after a restart) " : " (right away) ", ChatFormatting.GRAY))
                .append(button("Details", "/playtest show " + fix.id, ChatFormatting.AQUA)).append(" ")
                .append(button("Put it in", "/playtest apply " + fix.id + " " + fix.version.substring(0, 8), ChatFormatting.GREEN)));
    }

    /** Puts a fix in, but only if it is still exactly the version that was shown. */
    private void take(String id, String version, Consumer<Component> say) {
        Fix fix = fixes.known.get(id);
        if (fix == null || !fix.version.startsWith(version)) {
            say.accept(text(fix == null ? "There is no fix " + id + "." : "Fix " + id + " changed since you saw it. Look at it again with /playtest show " + id, ChatFormatting.RED));
            return;
        }
        if (busy) {
            say.accept(text("Another fix is going in. Try again in a moment.", ChatFormatting.YELLOW));
            return;
        }
        if (fixes.isApplied(id) || fixes.isWaiting(id)) {
            say.accept(text("Fix " + id + " is already in.", ChatFormatting.YELLOW));
            return;
        }
        busy = true;
        GitHub from = github;
        CompletableFuture.supplyAsync(() -> {
            try {
                return fixes.download(from, fix);
            } catch (IOException e) {
                throw new java.util.concurrent.CompletionException(e);
            }
        }, worker).whenCompleteAsync((content, problem) -> {
            try {
                if (problem != null) throw problem.getCause() instanceof IOException io ? io : new IOException(problem);
                if (fix.needsRestart()) {
                    fixes.hold(fix, content);
                    busy = false;
                    say.accept(text("Fix " + id + " goes in when the server stops. Start the server again to use it.", ChatFormatting.GREEN));
                    session.change("Fix " + id + " waits for a restart");
                    outbox.event("Fix " + id + " was approved and waits for a restart.");
                    return;
                }
                Reload.checkQuests(home, content);
                int mark = errors.mark();
                fixes.apply(fix, content);
                if (fix.files.keySet().stream().anyMatch(p -> p.startsWith("kubejs/"))) tellAll("A fix is going in. The game may stop for about 10 seconds.");
                Reload.run(server, fix.files.keySet(), errors).whenCompleteAsync((ok, reloadProblem) -> afterReload(fix, mark, reloadProblem, say), server);
            } catch (Exception e) {
                busy = false;
                String why = e.getMessage() == null ? e.toString() : e.getMessage();
                if (problem == null || why.contains("typing mistake")) fixes.unwanted(id);
                else tryAgainAt = System.currentTimeMillis() + 300_000; // Lost connection
                say.accept(text("Fix " + id + " was not put in: " + why, ChatFormatting.RED));
                outbox.event("**Fix " + id + " was not put in**\n\n```\n" + cleaner.code(why) + "\n```");
            }
        }, server);
    }

    private void afterReload(Fix fix, int mark, Throwable problem, Consumer<Component> say) {
        List<ErrorLog.Kind> bad = errors.contentErrors(mark);
        fingerprint = Fixes.fingerprint(root);
        // Some mods complain about the same small things on every reload. Only what the fix could have caused matters.
        errorsSent = errors.mark();
        if (problem == null && bad.isEmpty()) {
            busy = false;
            lastFix = fix.id;
            lastFixAt = System.currentTimeMillis();
            say.accept(text("Fix " + fix.id + " is in: " + fix.title + " ", ChatFormatting.GREEN).append(button("Undo", "/playtest undo " + fix.id, ChatFormatting.RED)));
            session.change("Fix " + fix.id + " went in while playing");
            outbox.event("Fix " + fix.id + " is in and loaded without errors.");
            return;
        }
        StringBuilder report = new StringBuilder("**Fix " + fix.id + " broke something and was taken out again**");
        if (problem != null) report.append("\n\n```\n").append(cleaner.code(problem + ErrorLog.trace(problem))).append("\n```");
        bad.stream().limit(8).forEach(k -> report.append("\n\n```\n").append(cleaner.code(k.source + ": " + k.text)).append("\n```"));
        outbox.event(report.toString());
        session.change("Fix " + fix.id + " broke something and was taken out");
        fixes.unwanted(fix.id);
        try {
            fixes.undo(fix.id);
        } catch (IOException e) {
            busy = false;
            say.accept(text("Fix " + fix.id + " broke something and couldn't be taken out: " + e.getMessage(), ChatFormatting.RED));
            return;
        }
        Reload.run(server, fix.files.keySet(), errors).whenCompleteAsync((ok, p) -> {
            busy = false;
            errorsSent = errors.mark();
            fingerprint = Fixes.fingerprint(root);
            say.accept(text("Fix " + fix.id + " broke something, so it was taken out again. Claude gets the details.", ChatFormatting.YELLOW));
        }, server);
    }

    private void undo(String id, Consumer<Component> say) {
        if (busy) {
            say.accept(text("Another fix is going in. Try again in a moment.", ChatFormatting.YELLOW));
            return;
        }
        if (fixes.cancel(id)) {
            fixes.unwanted(id);
            say.accept(text("Fix " + id + " won't go in.", ChatFormatting.GREEN));
            outbox.event("Fix " + id + " was cancelled before the restart.");
            return;
        }
        List<String> paths;
        try {
            paths = fixes.undo(id);
            fixes.unwanted(id);
        } catch (IOException e) {
            say.accept(text("Can't undo: " + e.getMessage(), ChatFormatting.RED));
            return;
        }
        busy = true;
        boolean restart = paths.stream().anyMatch(p -> Fix.when(p) == Fix.When.RESTART);
        Reload.run(server, paths, errors).whenCompleteAsync((ok, problem) -> {
            errorsSent = errors.mark();
            busy = false;
            if (id.equals(lastFix)) lastFix = "";
            fingerprint = Fixes.fingerprint(root);
            say.accept(text("Fix " + id + " is out." + (restart ? " Restart the server to finish." : "") + " Things it already changed in the world stay.", ChatFormatting.GREEN));
            session.change("Fix " + id + " was undone");
            outbox.event("**Fix " + id + " was undone** by an operator.");
        }, server);
    }

    // ---- Commands ----

    @SubscribeEvent
    public void commands(RegisterCommandsEvent event) {
        event.getDispatcher().register(Commands.literal("bug").then(Commands.argument("what happened", StringArgumentType.greedyString()).executes(c -> {
            ServerPlayer p = c.getSource().getPlayerOrException();
            long now = System.currentTimeMillis();
            if (now - lastNote.getOrDefault(p.getUUID(), 0L) < 10_000) {
                c.getSource().sendFailure(Component.literal("Wait a few seconds before the next note."));
                return 0;
            }
            lastNote.put(p.getUUID(), now);
            String note = StringArgumentType.getString(c, "what happened");
            session.bug(p, note.length() > MAX_NOTE ? note.substring(0, MAX_NOTE) : note);
            c.getSource().sendSuccess(() -> text("Thanks, noted with your position and what is around you.", ChatFormatting.GREEN), false);
            return 1;
        })));
        event.getDispatcher().register(Commands.literal("playtest").requires(s -> s.hasPermission(4))
                .executes(c -> status(c.getSource()))
                .then(Commands.literal("status").executes(c -> status(c.getSource())))
                .then(Commands.literal("fixes").executes(c -> list(c.getSource())))
                .then(Commands.literal("show").then(fixArgument().executes(c -> show(c.getSource(), StringArgumentType.getString(c, "fix")))))
                .then(Commands.literal("apply").then(fixArgument()
                        .executes(c -> show(c.getSource(), StringArgumentType.getString(c, "fix")))
                        .then(Commands.argument("version", StringArgumentType.word()).executes(c -> {
                            CommandSourceStack s = c.getSource();
                            String version = StringArgumentType.getString(c, "version");
                            if (version.length() < 8) return 0;
                            if (!settings.on() || github == null) {
                                s.sendFailure(Component.literal("Playtest Link is off or has no key. See /playtest"));
                                return 0;
                            }
                            take(StringArgumentType.getString(c, "fix"), version, s::sendSystemMessage);
                            return 1;
                        }))))
                .then(Commands.literal("undo").then(fixArgument().executes(c -> {
                    undo(StringArgumentType.getString(c, "fix"), c.getSource()::sendSystemMessage);
                    return 1;
                })))
                .then(Commands.literal("auto")
                        .then(Commands.literal("on").executes(c -> auto(c.getSource(), true)))
                        .then(Commands.literal("off").executes(c -> auto(c.getSource(), false))))
                .then(Commands.literal("on").executes(c -> power(c.getSource(), true)))
                .then(Commands.literal("off").executes(c -> power(c.getSource(), false))));
    }

    private com.mojang.brigadier.builder.RequiredArgumentBuilder<CommandSourceStack, String> fixArgument() {
        return Commands.argument("fix", StringArgumentType.word()).suggests((c, b) -> {
            fixes.known.keySet().stream().filter(id -> id.startsWith(b.getRemaining())).forEach(b::suggest);
            return b.buildFuture();
        });
    }

    private int power(CommandSourceStack s, boolean on) {
        settings.set("on", on);
        connect();
        s.sendSystemMessage(text(on ? "Playtest Link is on." : "Playtest Link is off. Nothing is sent and no fixes come in. Fixes that are in stay in.", ChatFormatting.GREEN));
        return 1;
    }

    private int auto(CommandSourceStack s, boolean on) {
        settings.set("applyWithoutAsking", on);
        offered.clear();
        s.sendSystemMessage(text(on ? "Fixes now go in without asking." : "You are asked before each fix.", ChatFormatting.GREEN));
        return 1;
    }

    private int status(CommandSourceStack s) {
        s.sendSystemMessage(text("Playtest Link", ChatFormatting.GOLD).append(text(settings.on() ? " is on" : " is off", ChatFormatting.WHITE)));
        s.sendSystemMessage(line("GitHub", settings.on() ? connection : "switched off"));
        s.sendSystemMessage(line("Fixes", fixes.ready().size() + " ready, " + fixes.appliedIds().size() + " in, " + fixes.waitingIds().size() + " waiting for a restart"));
        s.sendSystemMessage(line("New fixes", settings.auto() ? "go in without asking" : "wait for your click"));
        s.sendSystemMessage(line("Reports waiting", String.valueOf(outbox.waiting())));
        s.sendSystemMessage(line("Played in this world", Session.length(session.minutes())));
        s.sendSystemMessage(button("Show fixes", "/playtest fixes", ChatFormatting.AQUA).append(" ")
                .append(settings.on() ? button("Switch off", "/playtest off", ChatFormatting.RED) : button("Switch on", "/playtest on", ChatFormatting.GREEN)));
        return 1;
    }

    private int list(CommandSourceStack s) {
        if (fixes.known.isEmpty() && fixes.problems.isEmpty()) s.sendSystemMessage(text("No fixes yet.", ChatFormatting.GRAY));
        fixes.known.values().forEach(f -> s.sendSystemMessage(button(f.id, "/playtest show " + f.id, ChatFormatting.AQUA).append(text(" " + f.title, ChatFormatting.WHITE)).append(text(" (" + fixes.describe(f) + ")", ChatFormatting.GRAY))));
        fixes.problems.forEach((id, why) -> s.sendSystemMessage(text(id + " can't be used: " + why, ChatFormatting.RED)));
        return 1;
    }

    private int show(CommandSourceStack s, String id) {
        Fix fix = fixes.known.get(id);
        if (fix == null) {
            s.sendFailure(Component.literal("There is no fix " + id + ". See /playtest fixes"));
            return 0;
        }
        s.sendSystemMessage(text(fix.title, ChatFormatting.GOLD).append(text(" (" + fixes.describe(fix) + ")", ChatFormatting.GRAY)));
        if (!fix.why.isEmpty()) s.sendSystemMessage(text(fix.why, ChatFormatting.WHITE));
        fix.files.forEach((path, hash) -> s.sendSystemMessage(text((hash == null ? "Deletes " : fix.base.get(path) == null ? "Adds " : "Changes ") + path, ChatFormatting.GRAY)));
        fix.settings.forEach((path, list) -> list.forEach(e -> s.sendSystemMessage(text("Sets " + setting(e.getAsJsonObject()) + " in " + path, ChatFormatting.GRAY))));
        boolean in = fixes.isApplied(id) || fixes.isWaiting(id);
        if (in || fixes.ready().contains(fix)) s.sendSystemMessage(in ? button("Undo", "/playtest undo " + id, ChatFormatting.RED)
                : button("Put it in", "/playtest apply " + id + " " + fix.version.substring(0, 8), ChatFormatting.GREEN));
        return 1;
    }

    private static String setting(JsonObject change) {
        List<String> key = new java.util.ArrayList<>();
        change.getAsJsonArray("key").forEach(k -> key.add(k.getAsString()));
        String line = String.join(".", key) + " from " + change.get("from") + " to " + change.get("to");
        return (line.length() > 200 ? line.substring(0, 200) + "..." : line).replace('\u00a7', ' ');
    }

    private void tellOperators(Component message) {
        LOG.info(message.getString());
        for (ServerPlayer p : server.getPlayerList().getPlayers()) if (p.hasPermissions(4)) p.sendSystemMessage(message);
    }

    private void tellAll(String message) {
        server.getPlayerList().getPlayers().forEach(p -> p.sendSystemMessage(text(message, ChatFormatting.GRAY)));
    }

    private static MutableComponent text(String s, ChatFormatting color) {
        return Component.literal(s).withStyle(color);
    }

    private static MutableComponent line(String name, String value) {
        return text(name + ": ", ChatFormatting.GRAY).append(text(value, ChatFormatting.WHITE));
    }

    private static MutableComponent button(String label, String command, ChatFormatting color) {
        return Component.literal("[" + label + "]").withStyle(style -> style.withColor(color)
                .withClickEvent(new ClickEvent(ClickEvent.Action.RUN_COMMAND, command))
                .withHoverEvent(new HoverEvent(HoverEvent.Action.SHOW_TEXT, Component.literal(command))));
    }
}
