package com.assetstree.jira.dto;

import javax.xml.bind.annotation.XmlAccessType;
import javax.xml.bind.annotation.XmlAccessorType;
import javax.xml.bind.annotation.XmlElement;
import javax.xml.bind.annotation.XmlRootElement;

@XmlRootElement(name = "portalLayout")
@XmlAccessorType(XmlAccessType.PROPERTY)
public class PortalLayoutDto {
    private String layout = "";
    /** Comma list of pick-preview columns; empty when unused. */
    private String columns = "";

    @XmlElement
    public String getLayout() {
        return layout;
    }

    public void setLayout(String layout) {
        this.layout = layout == null ? "" : layout;
    }

    @XmlElement
    public String getColumns() {
        return columns;
    }

    public void setColumns(String columns) {
        this.columns = columns == null ? "" : columns;
    }
}
