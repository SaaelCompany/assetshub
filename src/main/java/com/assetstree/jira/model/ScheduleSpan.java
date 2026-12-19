package com.assetstree.jira.model;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/**
 * Multi-day calendar works store the inclusive end of the first shown occurrence in {@code endsOn}.
 * Later occurrences reuse that length.
 */
public final class ScheduleSpan {
    private static final int MAX_EXTRA = 365;

    private ScheduleSpan() {
    }

    public static String clean(String endsOn) {
        String iso = FieldDates.canonical(endsOn);
        return iso == null ? "" : iso;
    }

    public static LocalDate firstShown(String lastDone, int count, String unit) {
        String cleanUnit = ServiceDue.unit(unit);
        if (ServiceDue.ONCE.equals(cleanUnit) || !ServiceDue.countAllowed(count, cleanUnit)) {
            String iso = FieldDates.canonical(lastDone);
            return iso == null || iso.isEmpty() ? null : LocalDate.parse(iso);
        }
        return ServiceDue.next(lastDone, count, cleanUnit);
    }

    /** Extra days after the start day; 0 means a single-day work. */
    public static int extraDays(String lastDone, String endsOn, int count, String unit) {
        LocalDate first = firstShown(lastDone, count, unit);
        String endIso = clean(endsOn);
        if (first == null || endIso.isEmpty()) {
            return 0;
        }
        LocalDate end = LocalDate.parse(endIso);
        long days = ChronoUnit.DAYS.between(first, end);
        if (days <= 0) {
            return 0;
        }
        if (days > MAX_EXTRA) {
            return MAX_EXTRA;
        }
        return (int) days;
    }

    public static LocalDate endOf(LocalDate start, int extraDays) {
        if (start == null) {
            return null;
        }
        int extra = extraDays < 0 ? 0 : (extraDays > MAX_EXTRA ? MAX_EXTRA : extraDays);
        return start.plusDays(extra);
    }

    public static String alignedEndsOn(String lastDone, String endsOn, int count, String unit) {
        String endIso = clean(endsOn);
        if (endIso.isEmpty()) {
            return "";
        }
        int extra = extraDays(lastDone, endIso, count, unit);
        if (extra <= 0) {
            return "";
        }
        LocalDate first = firstShown(lastDone, count, unit);
        if (first == null) {
            return "";
        }
        return endOf(first, extra).toString();
    }
}
