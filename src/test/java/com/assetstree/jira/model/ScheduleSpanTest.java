package com.assetstree.jira.model;

import org.junit.Test;

import static org.junit.Assert.assertEquals;

public class ScheduleSpanTest {
    @Test
    public void onceKeepsInclusiveEnd() {
        assertEquals(11, ScheduleSpan.extraDays("2026-11-01", "2026-11-12", 1, "once"));
        assertEquals("2026-11-12", ScheduleSpan.alignedEndsOn("2026-11-01", "2026-11-12", 1, "once"));
    }

    @Test
    public void emptyOrSameDayMeansSingle() {
        assertEquals(0, ScheduleSpan.extraDays("2026-11-01", "", 1, "once"));
        assertEquals(0, ScheduleSpan.extraDays("2026-11-01", "2026-11-01", 1, "once"));
        assertEquals("", ScheduleSpan.alignedEndsOn("2026-11-01", "2026-11-01", 1, "once"));
    }

    @Test
    public void repeatingUsesFirstShownAgainstEndsOn() {
        // Stored lastDone is the day before the first shown monthly occurrence.
        assertEquals(11, ScheduleSpan.extraDays("2026-10-01", "2026-11-12", 1, "month"));
        assertEquals("2026-11-12", ScheduleSpan.alignedEndsOn("2026-10-01", "2026-11-12", 1, "month"));
    }
}
