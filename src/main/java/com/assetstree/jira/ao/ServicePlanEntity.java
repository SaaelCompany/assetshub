package com.assetstree.jira.ao;

import net.java.ao.Entity;
import net.java.ao.schema.Indexed;
import net.java.ao.schema.StringLength;
import net.java.ao.schema.Table;

@Table("AST_PLAN")
public interface ServicePlanEntity extends Entity {
    @Indexed
    int getAssetId();

    void setAssetId(int assetId);

    /** Project of a calendar event that is not tied to an object. Empty on older rows. */
    @Indexed
    @StringLength(80)
    String getProjectKey();

    void setProjectKey(String projectKey);

    @StringLength(80)
    String getName();

    void setName(String name);

    @StringLength(16)
    String getLastDone();

    void setLastDone(String lastDone);

    /**
     * Inclusive end of the first shown occurrence ({@code yyyy-mm-dd}).
     * Empty means a single-day work; later occurrences reuse that length.
     */
    @StringLength(16)
    String getEndsOn();

    void setEndsOn(String endsOn);

    int getEveryCount();

    void setEveryCount(int everyCount);

    @StringLength(8)
    String getEveryUnit();

    void setEveryUnit(String everyUnit);

    @StringLength(40)
    String getStatusKey();

    void setStatusKey(String statusKey);

    /** 1 sends a letter to the responsible person when the date is reached. */
    int getNotifyFlag();

    void setNotifyFlag(int notifyFlag);

    /** The due day already handled, so the same date is not applied again. */
    @StringLength(16)
    String getAppliedFor();

    void setAppliedFor(String appliedFor);

    /** Work-kind id, at most 16 characters. Empty on rows created before kinds existed. */
    @StringLength(16)
    String getKind();

    void setKind(String kind);

    @StringLength(255)
    String getAssigneeKey();

    void setAssigneeKey(String assigneeKey);

    @StringLength(StringLength.UNLIMITED)
    String getNote();

    void setNote(String note);

    @StringLength(8)
    String getStartTime();

    void setStartTime(String startTime);

    @StringLength(8)
    String getEndTime();

    void setEndTime(String endTime);

    /** The day a person marked the work done. Empty until then. */
    @StringLength(16)
    String getCompletedOn();

    void setCompletedOn(String completedOn);

    /**
     * One occurrence moved or skipped without shifting the series.
     * Pairs are {@code yyyy-mm-dd>yyyy-mm-dd} or {@code yyyy-mm-dd>-}, separated by commas.
     */
    @StringLength(StringLength.UNLIMITED)
    String getMoves();

    void setMoves(String moves);

    /** Series days already handed to the calendar rule, separated by commas. */
    @StringLength(StringLength.UNLIMITED)
    String getRaised();

    void setRaised(String raised);

    /** Request keys created from this plan, {@code yyyy-mm-dd=KEY} pairs separated by commas. */
    @StringLength(StringLength.UNLIMITED)
    String getRequests();

    void setRequests(String requests);
}
