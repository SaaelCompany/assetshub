package com.assetstree.jira.event;

/**
 * Published after equipment is attached to an existing request.
 * The request status has not changed; Automation still needs the current status
 * so a rule written for that status can set the equipment.
 */
public final class IssueLinkedEvent {
    /** Param on a published IssueEvent: equipment was just attached, status did not change. */
    public static final String REPLAY = "assetHub.linked";

    private final long issueId;
    private final String issueKey;
    private final long projectId;
    private final String statusId;
    private final String statusName;

    public IssueLinkedEvent(long issueId, String issueKey, long projectId, String statusId, String statusName) {
        this.issueId = issueId;
        this.issueKey = issueKey == null ? "" : issueKey;
        this.projectId = projectId;
        this.statusId = statusId == null ? "" : statusId;
        this.statusName = statusName == null ? "" : statusName;
    }

    public long getIssueId() {
        return issueId;
    }

    public String getIssueKey() {
        return issueKey;
    }

    public long getProjectId() {
        return projectId;
    }

    public String getStatusId() {
        return statusId;
    }

    public String getStatusName() {
        return statusName;
    }
}
