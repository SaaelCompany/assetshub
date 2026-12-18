package com.assetstree.jira.model;

import org.junit.Test;

import static org.junit.Assert.assertEquals;

public class WorkSpanTest {
    @Test
    public void aRangeKeepsItsEndAndASingleDayStaysEmpty() {
        assertEquals("2026-11-12", WorkSpan.finish("2026-11-01", "2026-11-12"));
        assertEquals("2026-11-12", WorkSpan.finish("2026-11-01", "12.11.2026"));
        assertEquals("", WorkSpan.finish("2026-11-01", "2026-11-01"));
        assertEquals("", WorkSpan.finish("2026-11-01", "2026-10-30"));
        assertEquals("", WorkSpan.finish("2026-11-01", ""));
        assertEquals("", WorkSpan.finish("2026-11-01", null));
    }

    @Test
    public void movingTheStartKeepsTheLength() {
        assertEquals("2026-11-20", WorkSpan.shift("2026-11-01", "2026-11-09", "2026-11-12"));
        assertEquals("", WorkSpan.shift("2026-11-01", "2026-11-09", ""));
        assertEquals("", WorkSpan.shift("2026-11-01", "2026-11-09", "2026-11-01"));
    }
}
