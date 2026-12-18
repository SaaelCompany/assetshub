package com.assetstree.jira.model;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/** Inclusive end of a work. An empty value means the work stays on its start day. */
public final class WorkSpan {
    public static final int MAX_DAYS = 370;

    private WorkSpan() {
    }

    /**
     * End date to store. Empty, the same day, or a day before the start
     * becomes empty so the work stays one day. A longer range is capped.
     */
    public static String finish(String start, String raw) {
        String end = FieldDates.canonical(raw);
        if (end == null || end.isEmpty() || start == null || start.isEmpty()) {
            return "";
        }
        if (end.compareTo(start) <= 0) {
            return "";
        }
        try {
            LocalDate from = LocalDate.parse(start);
            LocalDate to = LocalDate.parse(end);
            if (ChronoUnit.DAYS.between(from, to) > MAX_DAYS) {
                to = from.plusDays(MAX_DAYS);
            }
            return to.toString();
        } catch (RuntimeException ex) {
            return "";
        }
    }

    /** Keeps the same length when the start day moves. */
    public static String shift(String oldStart, String newStart, String finish) {
        String end = finish(oldStart, finish);
        if (end.isEmpty() || newStart == null || newStart.isEmpty()) {
            return "";
        }
        try {
            long days = ChronoUnit.DAYS.between(LocalDate.parse(oldStart), LocalDate.parse(end));
            return finish(newStart, LocalDate.parse(newStart).plusDays(days).toString());
        } catch (RuntimeException ex) {
            return "";
        }
    }
}
