package com.itsbrendo.playtestlink;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;

import java.io.IOException;
import java.nio.file.Path;

/** Reports waiting to be sent. They survive a restart and a lost connection. */
final class Outbox {
    private static final int MAX_WAITING = 200;
    private static final int MAX_TEXT = 60000;

    private final Path file;
    private final JsonArray events;
    private String summary = "";
    private String sentSummary = "";
    private long summaryId;

    Outbox(Path file) {
        this.file = file;
        JsonObject saved = Files2.readJson(file);
        events = saved.has("events") ? saved.getAsJsonArray("events") : new JsonArray();
    }

    synchronized void event(String text) {
        events.add(cut(text, 12000));
        while (events.size() > MAX_WAITING) events.remove(0);
        save();
    }

    synchronized void summary(String text) {
        summary = cut(text, MAX_TEXT);
    }

    synchronized int waiting() {
        return events.size();
    }

    private static String cut(String s, int max) {
        return s.length() > max ? s.substring(0, max) + "\n\n(cut)" : s;
    }

    private void save() {
        JsonObject out = new JsonObject();
        out.add("events", events);
        Files2.writeJson(file, out);
    }

    /** The summary is one comment that is updated in place. News goes out together, as one new comment. */
    void send(GitHub github, int page, boolean withSummary) throws IOException {
        String text;
        int count;
        String sum;
        synchronized (this) {
            sum = summary;
            StringBuilder all = new StringBuilder();
            count = 0;
            while (count < events.size()) {
                String next = events.get(count).getAsString();
                if (!all.isEmpty() && all.length() + next.length() > MAX_TEXT) break;
                all.append(all.isEmpty() ? "" : "\n\n---\n\n").append(next);
                count++;
            }
            text = all.toString();
        }
        if (withSummary && !sum.isEmpty() && !sum.equals(sentSummary)) {
            if (summaryId == 0) summaryId = github.comment(page, sum);
            else github.editComment(summaryId, sum);
            sentSummary = sum;
        }
        if (count > 0) {
            github.comment(page, text);
            synchronized (this) {
                for (int i = 0; i < count; i++) events.remove(0);
                save();
            }
        }
    }
}
