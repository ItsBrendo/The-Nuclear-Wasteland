package com.itsbrendo.playtestlink;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.LightLayer;
import net.minecraft.world.level.saveddata.SavedData;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.HitResult;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.stream.Collectors;

/** What happens while people play: pace, deaths, bug notes, errors and server speed. */
final class Session {
    static final int EVERY = 100; // ticks between looks at the players
    private static final DateTimeFormatter CLOCK = DateTimeFormatter.ofPattern("HH:mm");

    /** Kept inside the world, so a new world starts from zero. */
    static final class Progress extends SavedData {
        JsonObject json = new JsonObject();

        static Progress load(CompoundTag tag) {
            Progress p = new Progress();
            p.json = JsonParser.parseString(tag.getString("json")).getAsJsonObject();
            return p;
        }

        @Override
        public CompoundTag save(CompoundTag tag) {
            tag.putString("json", json.toString());
            return tag;
        }

        double get(String name) {
            return json.has(name) ? json.get(name).getAsDouble() : 0;
        }

        void put(String name, double value) {
            json.addProperty(name, value);
            setDirty();
        }

        JsonObject part(String name) {
            if (!json.has(name)) json.add(name, new JsonObject());
            return json.getAsJsonObject(name);
        }
    }

    private final PlaytestLink link;
    private final MinecraftServer server;
    private final Progress progress;
    private final String started = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm"));
    private final Map<UUID, double[]> lastSeen = new HashMap<>();
    private final Map<UUID, ArrayDeque<Double>> recentDeaths = new HashMap<>();
    private final List<String> deaths = new ArrayList<>();
    private final List<String> notes = new ArrayList<>();
    private final List<String> changes = new ArrayList<>();
    private final TreeMap<String, Integer> deathCauses = new TreeMap<>();
    private final java.util.Set<String> players = new java.util.TreeSet<>();
    private int mostPlayers;
    private int slowLooks;
    private double worstTick;
    private double tickSum;
    private int tickCount;
    private double lastSlowReport = -1000;
    private double sessionMinutes;

    Session(PlaytestLink link, MinecraftServer server) {
        this.link = link;
        this.server = server;
        progress = server.overworld().getDataStorage().computeIfAbsent(Progress::load, Progress::new, "playtestlink");
    }

    double minutes() {
        return progress.get("minutes");
    }

    private static String clock() {
        return LocalDateTime.now().format(CLOCK);
    }

    static String length(double minutes) {
        int m = (int) minutes;
        return m < 60 ? m + " min" : m / 60 + " h " + String.format("%02d", m % 60);
    }

    void look() {
        List<ServerPlayer> online = server.getPlayerList().getPlayers();
        boolean active = false;
        for (ServerPlayer p : online) {
            players.add(link.cleaner.player(p.getGameProfile().getName()));
            double[] now = {p.getX(), p.getZ(), p.getYRot(), p.getXRot(), minutesUp()};
            double[] was = lastSeen.get(p.getUUID());
            boolean moved = was == null || Math.abs(now[0] - was[0]) + Math.abs(now[1] - was[1]) > 0.5 || now[2] != was[2] || now[3] != was[3];
            if (!moved) now[4] = was[4];
            lastSeen.put(p.getUUID(), now);
            // Someone who hasn't moved for three minutes is away, and that time doesn't count.
            if (minutesUp() - now[4] < 3 && !p.isSpectator()) active = true;
        }
        mostPlayers = Math.max(mostPlayers, online.size());
        if (active) {
            double step = EVERY / 1200.0;
            sessionMinutes += step;
            progress.put("minutes", minutes() + step);
            pace(online);
        }
        if (online.isEmpty()) return;
        double tick = server.getAverageTickTime();
        tickSum += tick;
        tickCount++;
        worstTick = Math.max(worstTick, tick);
        slowLooks = tick > 50 ? slowLooks + 1 : 0;
        if (slowLooks >= 6 && minutesUp() - lastSlowReport > 15) {
            lastSlowReport = minutesUp();
            link.outbox.event("**The server is slow**: " + Math.round(tick) + " ms a tick for 30 seconds (50 is the limit).\n\n"
                    + online.stream().map(this::where).collect(Collectors.joining("\n")));
        }
    }

    private double minutesUp() {
        return server.getTickCount() / 1200.0;
    }

    private void pace(List<ServerPlayer> online) {
        JsonObject plan = link.pace;
        JsonObject done = progress.part("milestones");
        JsonObject told = progress.part("told");
        boolean first = true;
        if (plan.has("milestones")) for (JsonElement e : plan.getAsJsonArray("milestones")) {
            JsonObject m = e.getAsJsonObject();
            String name = m.get("name").getAsString();
            if (done.has(name)) continue;
            if (online.stream().anyMatch(p -> reached(m, p))) {
                milestone(m);
                continue;
            }
            if (!first) continue;
            first = false;
            if (m.has("to") && minutes() > m.get("to").getAsDouble() && !told.has("slow " + name)) {
                told.addProperty("slow " + name, true);
                progress.setDirty();
                link.outbox.event("**Too slow**: no " + words(name) + " after " + length(minutes()) + " of play. The plan is " + plan(m) + ".\n\n" + situation());
            }
        }
        double quiet = minutes() - progress.get("lastProgress");
        double limit = plan.has("staleMinutes") ? plan.get("staleMinutes").getAsDouble() : 40;
        if (quiet > limit && progress.get("toldStale") < progress.get("lastProgress") + 0.001) {
            progress.put("toldStale", minutes());
            link.outbox.event("**Progress is stale**: no new quest or milestone for " + length(quiet) + " of play.\n\n" + situation());
        }
    }

    private static boolean reached(JsonObject m, ServerPlayer p) {
        if (p.isCreative() || p.isSpectator()) return false;
        if (m.has("item")) {
            String id = m.get("item").getAsString();
            for (int i = 0; i < p.getInventory().getContainerSize(); i++) if (id(p.getInventory().getItem(i)).equals(id)) return true;
        }
        if (m.has("armor")) {
            var start = java.util.regex.Pattern.compile(m.get("armor").getAsString());
            for (EquipmentSlot slot : EquipmentSlot.values())
                if (slot.isArmor() && !start.matcher(id(p.getItemBySlot(slot))).lookingAt()) return false;
            return true;
        }
        return m.has("dimension") && p.level().dimension().location().toString().equals(m.get("dimension").getAsString());
    }

    private static String id(ItemStack stack) {
        return stack.isEmpty() ? "nothing" : BuiltInRegistries.ITEM.getKey(stack.getItem()).toString();
    }

    private static String plan(JsonObject m) {
        return length(m.get("from").getAsDouble()) + " to " + length(m.get("to").getAsDouble());
    }

    private void milestone(JsonObject m) {
        String name = m.get("name").getAsString();
        progress.part("milestones").addProperty(name, minutes());
        progress.put("lastProgress", minutes());
        if (m.has("from") && minutes() < m.get("from").getAsDouble())
            link.outbox.event("**Too quick**: " + words(name) + " after " + length(minutes()) + " of play. The plan is " + plan(m) + ".\n\n" + situation());
    }

    void quest(String id, String title) {
        JsonObject quests = progress.part("quests");
        if (quests.has(id)) return;
        JsonObject q = new JsonObject();
        q.addProperty("title", title);
        q.addProperty("minute", minutes());
        quests.add(id, q);
        progress.put("lastProgress", minutes());
    }

    void death(LivingEntity victim, DamageSource source) {
        if (!(victim instanceof ServerPlayer p)) {
            String type = BuiltInRegistries.ENTITY_TYPE.getKey(victim.getType()).toString();
            if (!(source.getEntity() instanceof ServerPlayer killer) || killer.isCreative() || !link.pace.has("milestones")) return;
            for (JsonElement e : link.pace.getAsJsonArray("milestones")) {
                JsonObject m = e.getAsJsonObject();
                if (m.has("kill") && m.get("kill").getAsString().equals(type) && !progress.part("milestones").has(m.get("name").getAsString())) milestone(m);
            }
            return;
        }
        String cause = source.getMsgId() + (source.getEntity() == null ? "" : " by " + BuiltInRegistries.ENTITY_TYPE.getKey(source.getEntity().getType()));
        deathCauses.merge(cause, 1, Integer::sum);
        progress.put("deaths", progress.get("deaths") + 1);
        deaths.add("| " + clock() + " | " + link.cleaner.player(p.getGameProfile().getName()) + " | " + cause + " | " + place(p) + " | " + armor(p) + " |");
        ArrayDeque<Double> recent = recentDeaths.computeIfAbsent(p.getUUID(), k -> new ArrayDeque<>());
        recent.add(minutesUp());
        while (!recent.isEmpty() && minutesUp() - recent.peek() > 5) recent.remove();
        if (recent.size() == 3) link.outbox.event("**Dying over and over**: " + link.cleaner.player(p.getGameProfile().getName())
                + " died 3 times in 5 minutes. The last one was " + cause + ".\n\n" + where(p) + debug());
    }

    /** A note from /bug, with what was going on around the player. */
    void bug(ServerPlayer p, String note) {
        String who = link.cleaner.player(p.getGameProfile().getName());
        String said = link.cleaner.words(note);
        notes.add("- " + clock() + " " + who + ": " + said);
        StringBuilder out = new StringBuilder("**Bug note** from " + who + ", " + length(minutes()) + " into this world\n\n> " + said + "\n\n" + where(p));
        HitResult hit = p.pick(20, 1, false);
        if (hit instanceof BlockHitResult block && hit.getType() == HitResult.Type.BLOCK)
            out.append("\n- Looking at: `").append(BuiltInRegistries.BLOCK.getKey(p.level().getBlockState(block.getBlockPos()).getBlock())).append("` at ").append(block.getBlockPos().toShortString());
        out.append("\n- Holding: `").append(id(p.getMainHandItem())).append("`, wearing ").append(armor(p));
        Map<String, Integer> mobs = new TreeMap<>();
        double nearest = 99;
        for (Entity e : p.level().getEntities(p, p.getBoundingBox().inflate(32), x -> x instanceof Enemy)) {
            mobs.merge(BuiltInRegistries.ENTITY_TYPE.getKey(e.getType()).toString(), 1, Integer::sum);
            nearest = Math.min(nearest, e.distanceTo(p));
        }
        out.append("\n- Monsters within 32 blocks: ").append(mobs.isEmpty() ? "none" : mobs.entrySet().stream()
                .map(e -> e.getValue() + " " + e.getKey()).collect(Collectors.joining(", ")) + " (nearest " + Math.round(nearest) + " blocks)");
        out.append(debug());
        link.outbox.event(out.toString());
    }

    void change(String text) {
        changes.add("- " + clock() + " " + text);
    }

    private String debug() {
        List<String> lines = link.errors.debugLines(12);
        return lines.isEmpty() ? "" : "\n\n<details><summary>Last lines of /tnwdebug</summary>\n\n```\n" + link.cleaner.code(String.join("\n", lines)) + "\n```\n</details>";
    }

    private String words(String s) {
        return link.cleaner.words(s);
    }

    private String situation() {
        return server.getPlayerList().getPlayers().stream().map(this::where).collect(Collectors.joining("\n"))
                + "\n\nLast quests: " + lastQuests(5) + "\nDeaths in this world: " + (int) progress.get("deaths");
    }

    private String lastQuests(int max) {
        List<Map.Entry<String, JsonElement>> all = new ArrayList<>(progress.part("quests").entrySet());
        all.sort((a, b) -> Double.compare(b.getValue().getAsJsonObject().get("minute").getAsDouble(), a.getValue().getAsJsonObject().get("minute").getAsDouble()));
        return all.isEmpty() ? "none" : all.stream().limit(max).map(e -> words(e.getValue().getAsJsonObject().get("title").getAsString())
                + " (" + length(e.getValue().getAsJsonObject().get("minute").getAsDouble()) + ")").collect(Collectors.joining(", "));
    }

    private static String place(ServerPlayer p) {
        return p.level().dimension().location().getPath() + " " + p.blockPosition().toShortString();
    }

    private static String armor(ServerPlayer p) {
        List<String> out = new ArrayList<>();
        for (EquipmentSlot slot : new EquipmentSlot[]{EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET})
            if (!p.getItemBySlot(slot).isEmpty()) out.add(BuiltInRegistries.ITEM.getKey(p.getItemBySlot(slot).getItem()).getPath());
        return out.isEmpty() ? "no armour" : String.join(", ", out);
    }

    private String where(ServerPlayer p) {
        ServerLevel level = p.serverLevel();
        BlockPos at = p.blockPosition();
        long time = server.overworld().getDayTime();
        return "- " + link.cleaner.player(p.getGameProfile().getName()) + ": " + place(p) + ", health " + Math.round(p.getHealth()) + ", food " + p.getFoodData().getFoodLevel()
                + ", block light " + level.getBrightness(LightLayer.BLOCK, at) + ", sky light " + level.getBrightness(LightLayer.SKY, at)
                + ", day " + (time / 24000 + 1) + " time " + time % 24000 + (level.isRaining() ? ", raining" : "")
                + effects(p);
    }

    private static String effects(ServerPlayer p) {
        String all = p.getActiveEffects().stream().map(e -> BuiltInRegistries.MOB_EFFECT.getKey(e.getEffect()).getPath()).sorted().collect(Collectors.joining(", "));
        return all.isEmpty() ? "" : ", effects: " + all;
    }

    boolean hasPlayers() {
        return !players.isEmpty();
    }

    String summary(boolean ended) {
        StringBuilder out = new StringBuilder("## Playtest " + started + (ended ? " (ended " + clock() + ")" : "") + "\n\n");
        out.append("Build fingerprint `").append(link.fingerprint).append("` · ").append(players.isEmpty() ? "nobody yet" : String.join(", ", players))
                .append(" (").append(mostPlayers).append(" at once) · ").append(length(sessionMinutes)).append(" of play, ").append(length(minutes())).append(" in this world\n\n");
        out.append("Server speed: ").append(tickCount == 0 ? "not measured" : Math.round(tickSum / tickCount) + " ms a tick on average, " + Math.round(worstTick) + " at worst (50 is the limit)").append("\n\n");

        out.append("### Pace\n\n| Milestone | Reached | Plan |\n|---|---|---|\n");
        JsonObject done = progress.part("milestones");
        JsonArray plan = link.pace.has("milestones") ? link.pace.getAsJsonArray("milestones") : new JsonArray();
        for (JsonElement e : plan) {
            JsonObject m = e.getAsJsonObject();
            String name = m.get("name").getAsString();
            String at = "not yet";
            if (done.has(name)) {
                double t = done.get(name).getAsDouble();
                at = length(t) + (t < m.get("from").getAsDouble() ? " (too quick)" : t > m.get("to").getAsDouble() ? " (too slow)" : "");
            }
            out.append("| ").append(words(name)).append(" | ").append(at).append(" | ").append(plan(m)).append(" |\n");
        }
        out.append("\nQuests done: ").append(progress.part("quests").size()).append(". Latest: ").append(lastQuests(8)).append("\n");

        out.append("\n### Deaths: ").append(deaths.size()).append(" this session, ").append((int) progress.get("deaths")).append(" in this world\n");
        if (!deaths.isEmpty()) {
            out.append("\n").append(deathCauses.entrySet().stream().sorted((a, b) -> b.getValue() - a.getValue()).map(e -> e.getValue() + " " + e.getKey()).collect(Collectors.joining(", ")));
            out.append("\n\n| Time | Who | Cause | Where | Armour |\n|---|---|---|---|---|\n");
            deaths.stream().skip(Math.max(0, deaths.size() - 30)).forEach(d -> out.append(d).append('\n'));
        }
        if (!notes.isEmpty()) {
            out.append("\n### Bug notes\n\n");
            notes.stream().skip(Math.max(0, notes.size() - 40)).forEach(n -> out.append(n).append('\n'));
        }
        out.append("\n### Fixes\n\n");
        List<String> in = link.fixes.appliedIds();
        out.append("In this server: ").append(in.isEmpty() ? "none" : String.join(", ", in)).append("\n");
        changes.forEach(c -> out.append(c).append('\n'));

        List<ErrorLog.Kind> all = link.errors.since(0);
        out.append("\n### Errors: ").append(all.size()).append(" different, ").append(link.errors.since(link.startMark).size()).append(" of them since the server was up\n");
        return out.toString();
    }
}
