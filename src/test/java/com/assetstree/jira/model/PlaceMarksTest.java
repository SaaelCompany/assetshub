package com.assetstree.jira.model;

import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

public class PlaceMarksTest {
    @Test
    public void aPlaceKeepsItsOwnIconWhenTheTypeIsShared() {
        assertEquals("hospital", PlaceMarks.icon("hospital", "building", true));
        assertEquals("building", PlaceMarks.icon("", "building", true));
        assertEquals("building", PlaceMarks.icon("unknown", "building", true));
    }

    @Test
    public void equipmentIgnoresAStoredPlaceIcon() {
        assertEquals("device", PlaceMarks.icon("hospital", "device", false));
    }

    @Test
    public void aPlaceKeepsItsOwnColor() {
        assertEquals("#DE350B", PlaceMarks.color("#DE350B", "#0052CC"));
        assertEquals("#0052CC", PlaceMarks.color("", "#0052CC"));
        assertEquals("#5D6B82", PlaceMarks.color(null, null));
    }

    @Test
    public void storeKeepsBlankAsClearAndRejectsJunk() {
        assertEquals("", PlaceMarks.storeIcon("  "));
        assertEquals("office", PlaceMarks.storeIcon("Office"));
        assertNull(PlaceMarks.storeIcon("not-an-icon"));
        assertNull(PlaceMarks.storeIcon(null));
        assertEquals("", PlaceMarks.storeColor(""));
        assertEquals("#00875A", PlaceMarks.storeColor("#00875A"));
        assertNull(PlaceMarks.storeColor("red"));
        assertNull(PlaceMarks.storeColor(null));
    }
}
