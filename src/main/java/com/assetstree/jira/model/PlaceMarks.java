package com.assetstree.jira.model;

import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Icon and color stored on a place itself, so two branches of the same type
 * can look different in the tree.
 */
public final class PlaceMarks {
    private static final Pattern COLOR = Pattern.compile("^#[0-9A-Fa-f]{6}$");
    private static final String FALLBACK = "#5D6B82";

    private PlaceMarks() {
    }

    public static String icon(String stored, String typeIcon, boolean location) {
        if (location) {
            String own = stored == null ? "" : stored.trim().toLowerCase(Locale.ROOT);
            if (TypeIcons.isIcon(own)) {
                return own;
            }
        }
        return TypeIcons.resolve(typeIcon, location);
    }

    public static String color(String stored, String typeColor) {
        if (hex(stored)) {
            return stored.trim();
        }
        if (hex(typeColor)) {
            return typeColor.trim();
        }
        return FALLBACK;
    }

    /** Null means the draft did not send a value. Empty clears the override. */
    public static String storeIcon(String raw) {
        if (raw == null) {
            return null;
        }
        String key = raw.trim().toLowerCase(Locale.ROOT);
        if (key.isEmpty()) {
            return "";
        }
        return TypeIcons.isIcon(key) ? key : null;
    }

    /** Null means the draft did not send a value. Empty clears the override. */
    public static String storeColor(String raw) {
        if (raw == null) {
            return null;
        }
        String value = raw.trim();
        if (value.isEmpty()) {
            return "";
        }
        return hex(value) ? value : null;
    }

    private static boolean hex(String color) {
        return color != null && COLOR.matcher(color.trim()).matches();
    }
}
