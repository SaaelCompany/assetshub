package com.assetstree.jira.model;

import javax.xml.bind.annotation.XmlAccessType;
import javax.xml.bind.annotation.XmlAccessorType;

import java.util.List;

@XmlAccessorType(XmlAccessType.PROPERTY)
public class PlaceTypeDraft {
    private String typeKey;
    private List<String> typeKeys;
    private Boolean flatten;
    private String label;

    public String getTypeKey() {
        return typeKey;
    }

    public void setTypeKey(String typeKey) {
        this.typeKey = typeKey;
    }

    public List<String> getTypeKeys() {
        return typeKeys;
    }

    public void setTypeKeys(List<String> typeKeys) {
        this.typeKeys = typeKeys;
    }

    /** Keep the type on the place itself, even when the schema nests it under a parent. */
    public Boolean getFlatten() {
        return flatten;
    }

    public void setFlatten(Boolean flatten) {
        this.flatten = flatten;
    }

    /** Place-local name for this type. Reports and import still use the type key. */
    public String getLabel() {
        return label;
    }

    public void setLabel(String label) {
        this.label = label;
    }
}
