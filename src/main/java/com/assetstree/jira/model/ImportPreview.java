package com.assetstree.jira.model;

import com.assetstree.jira.dto.ImportIssueDto;
import com.assetstree.jira.dto.ImportResultDto;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Builds an import result from a plan without writing cards. */
public final class ImportPreview {
    private ImportPreview() {
    }

    public static ImportResultDto of(EquipmentExchange.Plan plan, String createLabel, String updateLabel,
                                     String skipLabel) {
        ImportResultDto result = new ImportResultDto();
        result.setPreview(Boolean.TRUE);
        if (plan == null) {
            result.setDone(true);
            return result;
        }
        int created = 0;
        int updated = 0;
        Map<String, int[]> tally = new LinkedHashMap<String, int[]>();
        List<ImportResultDto.Action> actions = new ArrayList<ImportResultDto.Action>();
        for (EquipmentExchange.Change change : plan.getChanges()) {
            if (change == null) {
                continue;
            }
            boolean fresh = change.getExistingId() == null;
            if (fresh) {
                created++;
                note(tally, change.getTypeKey(), true);
                actions.add(action(change.getRow(), "create", createLabel, change.getName(), "", change.getTypeKey()));
            } else {
                updated++;
                note(tally, change.getTypeKey(), false);
                actions.add(action(change.getRow(), "update", updateLabel, change.getName(), "", change.getTypeKey()));
            }
        }
        List<ImportIssueDto> errors = new ArrayList<ImportIssueDto>();
        int skipped = 0;
        for (EquipmentExchange.Issue issue : plan.getIssues()) {
            if (issue == null) {
                continue;
            }
            skipped++;
            String message = issue.getMessageKey() == null ? "" : issue.getMessageKey();
            if (issue.getArgument() != null && !issue.getArgument().isEmpty()) {
                message = message + " " + issue.getArgument();
            }
            errors.add(new ImportIssueDto(issue.getRow(), message));
            actions.add(action(issue.getRow(), "skip", skipLabel, issue.getArgument(), "", ""));
        }
        for (EquipmentExchange.Service wish : plan.getServices()) {
            if (wish == null) {
                continue;
            }
            updated++;
            note(tally, "service", false);
            actions.add(action(wish.getRow(), "update", updateLabel, wish.getName(), wish.getObjectKey(), "service"));
        }
        for (EquipmentExchange.Link wish : plan.getLinks()) {
            if (wish == null) {
                continue;
            }
            updated++;
            note(tally, "links", false);
            actions.add(action(wish.getRow(), "update", updateLabel, wish.getFromKey(), wish.getToKey(), "links"));
        }
        for (LifeBook.Change wish : plan.getLifecycles()) {
            if (wish == null) {
                continue;
            }
            updated++;
            note(tally, "life", false);
            actions.add(action(wish.getRow(), "update", updateLabel, "", wish.getKey(), "life"));
        }
        result.setCreated(created);
        result.setUpdated(updated);
        result.setSkipped(skipped);
        result.setErrors(errors);
        result.setActions(actions);
        List<ImportResultDto.Line> lines = new ArrayList<ImportResultDto.Line>();
        for (Map.Entry<String, int[]> entry : tally.entrySet()) {
            int[] counts = entry.getValue();
            lines.add(new ImportResultDto.Line(entry.getKey(), counts[0], counts[1]));
        }
        result.setLines(lines);
        result.setDone(true);
        return result;
    }

    private static ImportResultDto.Action action(int row, String kind, String label, String name, String key,
                                                 String typeKey) {
        ImportResultDto.Action action = new ImportResultDto.Action();
        action.setRow(row);
        action.setAction(kind);
        action.setLabel(label);
        action.setName(name == null ? "" : name);
        action.setKey(key == null ? "" : key);
        action.setTypeKey(typeKey == null ? "" : typeKey);
        return action;
    }

    private static void note(Map<String, int[]> tally, String label, boolean created) {
        String key = label == null || label.isEmpty() ? "-" : label;
        int[] counts = tally.get(key);
        if (counts == null) {
            counts = new int[] {0, 0};
            tally.put(key, counts);
        }
        if (created) {
            counts[0]++;
        } else {
            counts[1]++;
        }
    }
}
