package com.assetstree.jira.model;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

/** Built-in asset reports and the groupings a saved report may use. */
public final class ReportCatalog {
    public static final String STATUS = "status";
    public static final String TYPE = "type";
    public static final String PLACE = "place";
    public static final String HOLDER = "holder";
    public static final String ISSUED = "issued";
    public static final String SERVICE = "service";
    public static final String WARRANTY = "warranty";
    public static final String COST = "cost";
    public static final String RECEIPTS = "receipts";
    public static final String AGE = "age";
    public static final String WRITEOFF = "writeoff";
    public static final String WORK = "work";
    public static final String DONE = "done";
    public static final String FIELD = "field";
    public static final String FAULTS = "faults";
    public static final String REQUESTS = "requests";
    public static final String IDLE = "idle";
    public static final String PTO = "pto";

    private static final List<String> STANDARD = Collections.unmodifiableList(Arrays.asList(
            STATUS, TYPE, PLACE, HOLDER, ISSUED, RECEIPTS, COST, WARRANTY, AGE, WRITEOFF, WORK, DONE,
            FAULTS, REQUESTS, IDLE, PTO));
    private static final List<String> GROUPS = Collections.unmodifiableList(Arrays.asList(
            STATUS, TYPE, PLACE, "branch", HOLDER, ISSUED, "month", "age", WARRANTY, WRITEOFF, "kind", DONE, "who", FIELD));
    private static final List<String> OPS_AXES = Collections.unmodifiableList(Arrays.asList(
            TYPE, PLACE, "branch", "asset", HOLDER));
    private static final List<String> DONE_AXES = Collections.unmodifiableList(Arrays.asList(
            "kind", "month", PLACE, TYPE, "who", "asset", "state"));
    /** Long enough for every chart name joined once. The short column stays separate. */
    private static final int CHART_LIMIT = 120;
    private static final List<String> CHARTS = Collections.unmodifiableList(Arrays.asList(
            "donut", "pie", "bar", "bars", "line", "area", "histogram", "scatter", "radar", "gantt", "venn"));

    private ReportCatalog() {
    }

    public static List<String> standard() {
        return STANDARD;
    }

    public static boolean isStandard(String key) {
        return key != null && STANDARD.contains(key.trim().toLowerCase(Locale.ROOT));
    }

    public static String group(String raw) {
        if (raw == null) {
            return "";
        }
        String value = raw.trim().toLowerCase(Locale.ROOT);
        if (GROUPS.contains(value)) {
            return "who".equals(value) ? "" : value;
        }
        if (value.indexOf('+') < 0 || value.length() > 16) {
            return "";
        }
        String[] parts = value.split("\\+");
        if (parts.length < 2) {
            return "";
        }
        StringBuilder out = new StringBuilder();
        List<String> seen = new ArrayList<String>();
        for (String part : parts) {
            if (!GROUPS.contains(part) || seen.contains(part)) {
                return "";
            }
            seen.add(part);
            if (out.length() > 0) {
                out.append('+');
            }
            out.append(part);
        }
        if (seen.contains(DONE) || seen.contains("who")) {
            if (!DONE.equals(seen.get(0))) {
                return "";
            }
            for (int i = 1; i < seen.size(); i++) {
                if (!DONE_AXES.contains(seen.get(i))) {
                    return "";
                }
            }
        }
        return out.length() > 16 ? "" : out.toString();
    }

    /** Faults, requests, downtime, or maintenance. A saved report stores this in the metric. */
    public static boolean ops(String key) {
        return FAULTS.equals(key) || REQUESTS.equals(key) || IDLE.equals(key) || PTO.equals(key);
    }

    /** Count, cost, or one of the operational measures. */
    public static String measure(String raw) {
        if (raw == null) {
            return "count";
        }
        String value = raw.trim().toLowerCase(Locale.ROOT);
        if ("cost".equals(value) || ops(value)) {
            return value;
        }
        return "count";
    }

    /** One or two axes for a constructed operational report. */
    public static String opsGroup(String raw) {
        if (raw == null) {
            return "";
        }
        String value = raw.trim().toLowerCase(Locale.ROOT);
        if (OPS_AXES.contains(value)) {
            return value;
        }
        if (value.indexOf('+') < 0 || value.length() > 16) {
            return "";
        }
        String[] parts = value.split("\\+");
        if (parts.length != 2 || parts[0].equals(parts[1])) {
            return "";
        }
        if (!OPS_AXES.contains(parts[0]) || !OPS_AXES.contains(parts[1])) {
            return "";
        }
        return value;
    }

    public static boolean period(String key) {
        return REQUESTS.equals(key) || IDLE.equals(key) || PTO.equals(key);
    }

    public static boolean doneReport(String group) {
        return DONE.equals(group) || (group != null && group.startsWith(DONE + "+"));
    }

    /** True when the saved report groups by a type field, alone or with another axis. */
    public static boolean groupsField(String group) {
        return FIELD.equals(group)
                || (group != null && (group.startsWith(FIELD + "+") || group.contains("+" + FIELD)));
    }

    public static String savedKey(int id) {
        return "s" + id;
    }

    public static int savedId(String key) {
        if (key == null || key.length() < 2 || key.charAt(0) != 's') {
            return 0;
        }
        try {
            return Integer.parseInt(key.substring(1));
        } catch (NumberFormatException ex) {
            return 0;
        }
    }

    /** A chart the report screen can draw. Anything else is rejected. */
    public static String chart(String raw) {
        if (raw == null) {
            return "";
        }
        String value = raw.trim().toLowerCase(Locale.ROOT);
        if (CHARTS.contains(value)) {
            return value;
        }
        if (value.indexOf(',') < 0 || value.length() > CHART_LIMIT) {
            return "";
        }
        String[] parts = value.split(",");
        if (parts.length < 2) {
            return "";
        }
        StringBuilder out = new StringBuilder();
        List<String> seen = new ArrayList<String>();
        for (String part : parts) {
            String item = part.trim();
            if (!CHARTS.contains(item) || seen.contains(item)) {
                return "";
            }
            seen.add(item);
            if (out.length() > 0) {
                out.append(',');
            }
            out.append(item);
        }
        return out.length() > CHART_LIMIT ? "" : out.toString();
    }

    /** Type-field key used when a saved report groups or filters by a field. */
    public static String fieldKey(String raw) {
        if (raw == null) {
            return "";
        }
        String value = raw.trim().toLowerCase(Locale.ROOT);
        if (value.isEmpty() || value.length() > 40 || value.charAt(0) < 'a' || value.charAt(0) > 'z') {
            return "";
        }
        for (int i = 1; i < value.length(); i++) {
            char ch = value.charAt(i);
            boolean ok = (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9') || ch == '-';
            if (!ok) {
                return "";
            }
        }
        return value;
    }

    /** Human field label stored with a field report so shared keys stay distinct across types. */
    public static String fieldTitle(String raw) {
        if (raw == null) {
            return "";
        }
        String value = raw.trim();
        if (value.length() > 120) {
            return value.substring(0, 120);
        }
        return value;
    }
}
