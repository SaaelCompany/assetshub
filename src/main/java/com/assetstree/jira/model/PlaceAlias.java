package com.assetstree.jira.model;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Place-local names for one equipment type. The type key stays the same in
 * reports and import; only the tree row on this place shows Asus, HP, and so on.
 * Stored with the place pins as {@code +alias|typeKey|pinId|label}.
 */
public final class PlaceAlias {
    public static final String PREFIX = "+alias|";

    private PlaceAlias() {
    }

    public static final class Row {
        private final String typeKey;
        private final String pinId;
        private final String label;

        public Row(String typeKey, String pinId, String label) {
            this.typeKey = typeKey == null ? "" : typeKey.trim();
            this.pinId = pinId == null ? "" : pinId.trim();
            this.label = label == null ? "" : label.trim();
        }

        public String getTypeKey() {
            return typeKey;
        }

        public String getPinId() {
            return pinId;
        }

        public String getLabel() {
            return label;
        }
    }

    public static boolean isAliasLine(String line) {
        return line != null && line.trim().regionMatches(true, 0, PREFIX, 0, PREFIX.length());
    }

    public static Row parse(String line) {
        if (!isAliasLine(line)) {
            return null;
        }
        String text = line.trim().substring(PREFIX.length());
        String[] parts = text.split("\\|", 3);
        if (parts.length < 3) {
            return null;
        }
        String typeKey = parts[0] == null ? "" : parts[0].trim();
        String pinId = parts[1] == null ? "" : parts[1].trim();
        String label = parts[2] == null ? "" : parts[2].trim();
        if (typeKey.isEmpty() || pinId.isEmpty() || label.isEmpty()) {
            return null;
        }
        if (!safeToken(typeKey) || !safeToken(pinId)) {
            return null;
        }
        return new Row(typeKey, pinId, label);
    }

    public static String line(String typeKey, String pinId, String label) {
        String type = typeKey == null ? "" : typeKey.trim();
        String pin = pinId == null ? "" : pinId.trim();
        String name = cleanLabel(label);
        if (type.isEmpty() || pin.isEmpty() || name.isEmpty() || !safeToken(type) || !safeToken(pin)) {
            return "";
        }
        return PREFIX + type + "|" + pin + "|" + name;
    }

    public static String cleanLabel(String label) {
        if (label == null) {
            return "";
        }
        StringBuilder out = new StringBuilder();
        String text = label.trim();
        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            if (ch == '\n' || ch == '\r' || ch == '|') {
                continue;
            }
            out.append(ch);
        }
        return out.toString().trim();
    }

    public static String pinIdFor(String typeKey, String label) {
        String type = typeKey == null ? "" : typeKey.trim();
        String slug = slug(cleanLabel(label));
        if (type.isEmpty() || slug.isEmpty()) {
            return "";
        }
        String pin = type + "-" + slug;
        return pin.length() <= 80 ? pin : pin.substring(0, 80);
    }

    public static List<String> add(List<String> lines, String typeKey, String label) {
        String name = cleanLabel(label);
        String type = typeKey == null ? "" : typeKey.trim();
        if (type.isEmpty() || name.isEmpty()) {
            return lines == null ? new ArrayList<String>() : new ArrayList<String>(lines);
        }
        List<String> next = new ArrayList<String>();
        if (lines != null) {
            next.addAll(lines);
        }
        for (String line : next) {
            Row row = parse(line);
            if (row != null && type.equals(row.typeKey) && name.equalsIgnoreCase(row.label)) {
                return next;
            }
        }
        String pin = uniquePin(next, type, name);
        String alias = line(type, pin, name);
        if (alias.isEmpty()) {
            return next;
        }
        next.add(alias);
        return next;
    }

    public static List<String> remove(List<String> lines, String pinId) {
        String pin = pinId == null ? "" : pinId.trim();
        List<String> next = new ArrayList<String>();
        if (lines == null || pin.isEmpty()) {
            return next;
        }
        for (String line : lines) {
            Row row = parse(line);
            if (row != null && pin.equals(row.pinId)) {
                continue;
            }
            next.add(line);
        }
        return next;
    }

    public static List<Row> list(List<String> lines) {
        List<Row> rows = new ArrayList<Row>();
        if (lines == null) {
            return rows;
        }
        Map<String, Boolean> seen = new LinkedHashMap<String, Boolean>();
        for (String line : lines) {
            Row row = parse(line);
            if (row == null || seen.containsKey(row.pinId)) {
                continue;
            }
            seen.put(row.pinId, Boolean.TRUE);
            rows.add(row);
        }
        return rows;
    }

    public static List<Row> forType(List<String> lines, String typeKey) {
        String type = typeKey == null ? "" : typeKey.trim();
        List<Row> rows = new ArrayList<Row>();
        for (Row row : list(lines)) {
            if (type.equals(row.typeKey)) {
                rows.add(row);
            }
        }
        return rows;
    }

    public static List<String> pinsOnly(List<String> lines) {
        List<String> pins = new ArrayList<String>();
        if (lines == null) {
            return pins;
        }
        for (String line : lines) {
            if (!isAliasLine(line)) {
                pins.add(line);
            }
        }
        return pins;
    }

    private static String uniquePin(List<String> lines, String typeKey, String label) {
        String base = pinIdFor(typeKey, label);
        if (base.isEmpty()) {
            return "";
        }
        String pin = base;
        int n = 2;
        while (taken(lines, pin)) {
            String suffix = "-" + n;
            pin = base.length() + suffix.length() <= 80 ? base + suffix : base.substring(0, 80 - suffix.length()) + suffix;
            n++;
            if (n > 99) {
                return base;
            }
        }
        return pin;
    }

    private static boolean taken(List<String> lines, String pinId) {
        for (Row row : list(lines)) {
            if (pinId.equals(row.pinId)) {
                return true;
            }
        }
        return false;
    }

    private static String slug(String label) {
        StringBuilder out = new StringBuilder();
        String text = label.toLowerCase(Locale.ROOT);
        for (int i = 0; i < text.length(); i++) {
            char ch = text.charAt(i);
            if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')) {
                out.append(ch);
            } else if (ch == ' ' || ch == '-' || ch == '_' || ch == '.') {
                if (out.length() > 0 && out.charAt(out.length() - 1) != '-') {
                    out.append('-');
                }
            } else {
                out.append(Integer.toHexString(ch));
            }
            if (out.length() >= 40) {
                break;
            }
        }
        while (out.length() > 0 && out.charAt(out.length() - 1) == '-') {
            out.setLength(out.length() - 1);
        }
        return out.toString();
    }

    private static boolean safeToken(String value) {
        if (value == null || value.isEmpty() || value.length() > 80) {
            return false;
        }
        for (int i = 0; i < value.length(); i++) {
            char ch = value.charAt(i);
            if (ch == '|' || ch == '\n' || ch == '\r') {
                return false;
            }
        }
        return true;
    }
}
