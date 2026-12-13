package com.assetstree.jira.model;

import javax.xml.bind.annotation.XmlAccessType;
import javax.xml.bind.annotation.XmlAccessorType;

import java.util.List;

@XmlAccessorType(XmlAccessType.PROPERTY)
public class AssetDraft {
    private String name;
    private String description;
    private String typeKey;
    private String status;
    /** Epoch millis of the real status change. Null keeps the moment of the save. */
    private Long statusAt;
    private Integer parentId;
    private String projectKey;
    private String custodianKey;
    private String issuedKey;
    private String approverKey;
    private String externalId;
    private String icon;
    private String color;
    private List<AttributeDraft> attributes;

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getTypeKey() {
        return typeKey;
    }

    public void setTypeKey(String typeKey) {
        this.typeKey = typeKey;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Long getStatusAt() {
        return statusAt;
    }

    public void setStatusAt(Long statusAt) {
        this.statusAt = statusAt;
    }

    public Integer getParentId() {
        return parentId;
    }

    public void setParentId(Integer parentId) {
        this.parentId = parentId;
    }

    public String getProjectKey() {
        return projectKey;
    }

    public void setProjectKey(String projectKey) {
        this.projectKey = projectKey;
    }

    public String getCustodianKey() {
        return custodianKey;
    }

    public void setCustodianKey(String custodianKey) {
        this.custodianKey = custodianKey;
    }

    public String getIssuedKey() {
        return issuedKey;
    }

    public void setIssuedKey(String issuedKey) {
        this.issuedKey = issuedKey;
    }

    /** Write-off approver for a place. Null leaves the stored approver alone. */
    public String getApproverKey() {
        return approverKey;
    }

    public void setApproverKey(String approverKey) {
        this.approverKey = approverKey;
    }

    public String getExternalId() {
        return externalId;
    }

    public void setExternalId(String externalId) {
        this.externalId = externalId;
    }

    public String getIcon() {
        return icon;
    }

    public void setIcon(String icon) {
        this.icon = icon;
    }

    public String getColor() {
        return color;
    }

    public void setColor(String color) {
        this.color = color;
    }

    public List<AttributeDraft> getAttributes() {
        return attributes;
    }

    public void setAttributes(List<AttributeDraft> attributes) {
        this.attributes = attributes;
    }
}
