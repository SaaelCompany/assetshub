package com.assetstree.jira.model;

import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

public class TreeModeTest {
    @Test
    public void zeroAndOneKeepTypeFolders() {
        assertFalse(TreeMode.objectsOn(0));
        assertTrue(TreeMode.typesOn(0));
        assertTrue(TreeMode.objectsOn(1));
        assertTrue(TreeMode.typesOn(1));
    }

    @Test
    public void hideTypesLeavesObjectsUnderTheSite() {
        int mode = TreeMode.pack(true, false);
        assertEquals(3, mode);
        assertTrue(TreeMode.objectsOn(mode));
        assertFalse(TreeMode.typesOn(mode));
    }

    @Test
    public void aPartialSaveKeepsTheOtherBit() {
        assertEquals(1, TreeMode.change(0, Boolean.TRUE, null));
        assertEquals(3, TreeMode.change(1, null, Boolean.FALSE));
        assertEquals(2, TreeMode.change(3, Boolean.FALSE, null));
        assertEquals(1, TreeMode.change(3, null, Boolean.TRUE));
    }

    @Test
    public void placeIconsStayOnUntilTurnedOff() {
        assertTrue(TreeMode.placeIconsOn(0));
        assertTrue(TreeMode.placeIconsOn(1));
        assertTrue(TreeMode.placeIconsOn(3));
        int hidden = TreeMode.pack(true, true, false);
        assertEquals(5, hidden);
        assertFalse(TreeMode.placeIconsOn(hidden));
        assertTrue(TreeMode.objectsOn(hidden));
        assertTrue(TreeMode.typesOn(hidden));
        assertEquals(1, TreeMode.change(5, null, null, Boolean.TRUE));
        assertEquals(7, TreeMode.change(3, null, null, Boolean.FALSE));
    }
}
