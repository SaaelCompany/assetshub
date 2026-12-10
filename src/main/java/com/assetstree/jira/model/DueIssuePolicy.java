package com.assetstree.jira.model;

import com.assetstree.jira.dto.ModuleSetupDto;

import java.util.Locale;

/** Built-in overdue maintenance → request → status, without Automation. */
public final class DueIssuePolicy {
    private DueIssuePolicy() {
    }

    public static boolean enabled(ModuleSetupDto setup) {
        return setup != null && Boolean.TRUE.equals(setup.getScheduleDueIssue())
                && issueType(setup).length() > 0;
    }

    public static String issueType(ModuleSetupDto setup) {
        if (setup == null || setup.getScheduleDueIssueType() == null) {
            return "";
        }
        return setup.getScheduleDueIssueType().trim();
    }

    public static String statusKey(ModuleSetupDto setup) {
        if (setup == null || setup.getScheduleDueStatus() == null || setup.getScheduleDueStatus().trim().isEmpty()) {
            return Statuses.MAINTENANCE;
        }
        String key = Statuses.canonical(setup.getScheduleDueStatus().trim());
        return Statuses.allowed(key) ? key : Statuses.MAINTENANCE;
    }

    public static boolean kindMatches(ModuleSetupDto setup, String kind) {
        String wanted = WorkKind.clean(kind);
        if (wanted.isEmpty()) {
            wanted = WorkKind.TO;
        }
        String raw = setup == null || setup.getScheduleDueKinds() == null ? "" : setup.getScheduleDueKinds().trim();
        if (raw.isEmpty()) {
            return WorkKind.TO.equals(wanted);
        }
        String[] parts = raw.toLowerCase(Locale.ROOT).split(",");
        for (int i = 0; i < parts.length; i++) {
            String token = parts[i] == null ? "" : parts[i].trim();
            if ("*".equals(token) || "all".equals(token)) {
                return true;
            }
            String id = WorkKind.id(token);
            if (!id.isEmpty() && id.equals(wanted)) {
                return true;
            }
        }
        return false;
    }

    public static String storeKinds(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return "to";
        }
        StringBuilder stored = new StringBuilder();
        String[] parts = raw.split(",");
        for (int i = 0; i < parts.length; i++) {
            String token = parts[i] == null ? "" : parts[i].trim().toLowerCase(Locale.ROOT);
            if ("*".equals(token) || "all".equals(token)) {
                return "*";
            }
            String id = WorkKind.id(token);
            if (id.isEmpty()) {
                continue;
            }
            if (stored.length() > 0) {
                stored.append(',');
            }
            stored.append(id);
            if (stored.length() > 80) {
                break;
            }
        }
        return stored.length() == 0 ? "to" : stored.toString();
    }

    public static String storeType(String raw) {
        if (raw == null) {
            return "";
        }
        String value = raw.trim();
        if (value.length() > 40 || !value.matches("[A-Za-z0-9._-]{0,40}")) {
            return "";
        }
        return value;
    }

    public static String storeStatus(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return Statuses.MAINTENANCE;
        }
        String key = Statuses.canonical(raw.trim());
        return Statuses.allowed(key) ? key : Statuses.MAINTENANCE;
    }
}
