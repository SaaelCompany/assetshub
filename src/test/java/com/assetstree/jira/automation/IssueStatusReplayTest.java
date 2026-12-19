package com.assetstree.jira.automation;

import com.assetstree.jira.event.IssueLinkedEvent;
import org.junit.Test;

import java.util.HashMap;
import java.util.Map;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

/** Linking equipment marks the request event so the status rule can run without a transition. */
public class IssueStatusReplayTest {
    @Test
    public void markedRequestEventIsALinkReplay() {
        Map<String, Object> params = new HashMap<String, Object>();
        params.put(IssueLinkedEvent.REPLAY, Boolean.TRUE);
        assertTrue(IssueStatusTrigger.linkedReplay(params));
        assertFalse(IssueStatusTrigger.linkedReplay(null));
        assertFalse(IssueStatusTrigger.linkedReplay(new HashMap<String, Object>()));
    }

    @Test
    public void linkedEventStillCarriesTheCurrentStatus() {
        IssueLinkedEvent event = new IssueLinkedEvent(15L, "SD-4", 3L, "10001", "В работе");
        IssueStatusTrigger trigger = new IssueStatusTrigger();
        String body = trigger.serializeEvent(event);
        assertTrue(body.contains("\"event\":\"issue.status\""));
        assertTrue(body.contains("\"status\":\"10001\""));
        assertTrue(body.contains("В работе"));
    }
}
