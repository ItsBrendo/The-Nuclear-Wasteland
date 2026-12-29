package com.itsbrendo.playtestlink;

import org.apache.logging.log4j.Level;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.core.LogEvent;
import org.apache.logging.log4j.core.LoggerContext;
import org.apache.logging.log4j.core.appender.AbstractAppender;
import org.apache.logging.log4j.core.config.Property;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** Collects each different error once, and the lines of the pack's own /tnwdebug. It never looks at chat. */
final class ErrorLog extends AbstractAppender {
    private static final int MAX_KINDS = 500;
    private static final int MAX_DEBUG = 60;
    /** Parts of the game that read scripts, recipes, loot, rules and quests. */
    private static final Pattern CONTENT = Pattern.compile("(?i)kubejs|incontrol|ftb|recipe|loot|tag|advancement|function|structure|resource|condition");

    static final class Kind {
        final int order;
        final String source;
        final String text;
        int count;

        Kind(int order, String source, String text) {
            this.order = order;
            this.source = source;
            this.text = text;
        }
    }

    private final Map<String, Kind> kinds = new LinkedHashMap<>();
    private final ArrayDeque<String> debug = new ArrayDeque<>();
    private int next;

    ErrorLog() {
        super("PlaytestLink", null, null, true, Property.EMPTY_ARRAY);
        start();
        LoggerContext context = (LoggerContext) LogManager.getContext(false);
        context.getConfiguration().getRootLogger().addAppender(this, Level.INFO, null);
        context.updateLoggers();
    }

    @Override
    public void append(LogEvent event) {
        String source = event.getLoggerName();
        if (source == null || source.equals(PlaytestLink.LOG.getName())) return;
        boolean error = event.getLevel().isMoreSpecificThan(Level.ERROR);
        if (!error && !source.startsWith("KubeJS")) return;
        String text = event.getMessage().getFormattedMessage();
        if (!error) {
            int at = text.indexOf("TNWDEBUG ");
            if (at >= 0) synchronized (this) {
                debug.add(text.substring(at + 9));
                if (debug.size() > MAX_DEBUG) debug.remove();
            }
            return;
        }
        if (text.stripLeading().startsWith("at ")) return; // KubeJS logs each step of a trace as its own error
        add(source, text + trace(event.getThrown()));
    }

    static String trace(Throwable problem) {
        StringBuilder out = new StringBuilder();
        for (int depth = 0; problem != null && depth < 3; depth++, problem = problem.getCause()) {
            out.append('\n').append(depth == 0 ? "" : "Caused by: ").append(problem);
            StackTraceElement[] steps = problem.getStackTrace();
            for (int i = 0; i < Math.min(steps.length, 8); i++) out.append("\n  at ").append(steps[i]);
        }
        return out.toString();
    }

    synchronized void add(String source, String text) {
        if (text.length() > 1500) text = text.substring(0, 1500) + " ...";
        // Numbers and ids differ every time, so they don't make a new error.
        String key = source + '|' + text.lines().limit(3).reduce("", String::concat).replaceAll("(?i)[0-9a-f]{8}-[0-9a-f-]{27}|0x[0-9a-f]+|@[0-9a-f]+|\\d+", "#");
        Kind kind = kinds.get(key);
        if (kind == null) {
            if (kinds.size() >= MAX_KINDS) return;
            kinds.put(key, kind = new Kind(next++, source, text));
        }
        kind.count++;
    }

    /** A point in time to compare with later. */
    synchronized int mark() {
        return next;
    }

    synchronized List<Kind> since(int mark) {
        List<Kind> out = new ArrayList<>();
        for (Kind kind : kinds.values()) if (kind.order >= mark) out.add(kind);
        return out;
    }

    /** New errors since a mark that a content change could have caused. */
    List<Kind> contentErrors(int mark) {
        return since(mark).stream().filter(k -> CONTENT.matcher(k.source).find()).toList();
    }

    synchronized List<String> debugLines(int max) {
        List<String> all = new ArrayList<>(debug);
        return all.subList(Math.max(0, all.size() - max), all.size());
    }
}
