package com.assetstree.jira.model;

import java.util.Locale;

/**
 * Layouts for the asset preview under the portal request field.
 * Legacy tiles/cards/list map onto tile/side/row.
 */
public final class PortalPickLayouts {
    public static final String HORIZONTAL = "horizontal";
    public static final String ROW = "row";
    public static final String SIDE = "side";
    public static final String TILE = "tile";
    public static final String FOLD = "fold";

    private PortalPickLayouts() {
    }

    public static String canonical(String raw) {
        String value = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        if ("tiles".equals(value) || "tile".equals(value) || "d".equals(value)) {
            return TILE;
        }
        if ("cards".equals(value) || "side".equals(value) || "c".equals(value)) {
            return SIDE;
        }
        if ("list".equals(value) || "row".equals(value) || "b".equals(value)) {
            return ROW;
        }
        if (HORIZONTAL.equals(value) || "a".equals(value)) {
            return HORIZONTAL;
        }
        if (FOLD.equals(value) || "e".equals(value)) {
            return FOLD;
        }
        return TILE;
    }

    public static boolean known(String raw) {
        String value = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        return HORIZONTAL.equals(value) || ROW.equals(value) || SIDE.equals(value) || TILE.equals(value)
                || FOLD.equals(value) || "tiles".equals(value) || "cards".equals(value) || "list".equals(value)
                || "a".equals(value) || "b".equals(value) || "c".equals(value) || "d".equals(value) || "e".equals(value);
    }
}
