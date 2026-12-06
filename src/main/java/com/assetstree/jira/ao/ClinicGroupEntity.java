package com.assetstree.jira.ao;

import net.java.ao.Entity;
import net.java.ao.schema.Indexed;
import net.java.ao.schema.StringLength;
import net.java.ao.schema.Table;

/** A Jira (or AD-synced) group linked to a clinic access circle. */
@Table("AST_CLINIC_GROUP")
public interface ClinicGroupEntity extends Entity {
    @Indexed
    int getCircleId();

    void setCircleId(int circleId);

    @Indexed
    @StringLength(255)
    String getGroupName();

    void setGroupName(String groupName);
}
