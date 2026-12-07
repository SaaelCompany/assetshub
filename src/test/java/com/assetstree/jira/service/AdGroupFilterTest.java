package com.assetstree.jira.service;

import org.junit.Test;

import static org.junit.Assert.assertEquals;

public class AdGroupFilterTest {
    @Test
    public void escapeKeepsTheFilterClosed() {
        assertEquals("AD\\*Clinic\\(Ufa\\)", TniLdap.escape("AD*Clinic(Ufa)"));
    }
}
