package com.assetstree.jira.model;

/**
 * How one project draws the asset tree. Stored in {@code AST_PVIEW.TREE_MODE}.
 * Bit 0 lists objects. Bit 1 hides type folders so objects hang under the site.
 * Values 0 and 1 stay Site → Type and Site → Type → Object.
 */
public final class TreeMode {
    public static final int OBJECTS = 1;
    public static final int HIDE_TYPES = 2;

    private TreeMode() {
    }

    public static boolean objectsOn(int mode) {
        return (mode & OBJECTS) != 0;
    }

    public static boolean typesOn(int mode) {
        return (mode & HIDE_TYPES) == 0;
    }

    public static int pack(boolean objects, boolean types) {
        return (objects ? OBJECTS : 0) | (types ? 0 : HIDE_TYPES);
    }

    public static int change(int current, Boolean objects, Boolean types) {
        boolean showObjects = objects != null ? objects.booleanValue() : objectsOn(current);
        boolean showTypes = types != null ? types.booleanValue() : typesOn(current);
        return pack(showObjects, showTypes);
    }
}
