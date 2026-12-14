package com.assetstree.jira.service;

import org.junit.Test;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

public class CommentHtmlTest {
    @Test
    public void keepsRichCommentMarkupAndDropsScripts() {
        String cleaned = CommentHtml.clean(
                "<p><span style=\"color:#0052cc;font-family:Arial\">Hi</span></p>"
                        + "<table><tr><td>1</td></tr></table>"
                        + "<img src=\"/plugins/servlet/asset-tree-file?id=9&amp;inline=1\">"
                        + "<script>alert(1)</script>");
        assertTrue(cleaned.contains("<span style=\"color:#0052cc;font-family:arial;\">Hi</span>"));
        assertTrue(cleaned.contains("<table><tr><td>1</td></tr></table>"));
        assertTrue(cleaned.contains("<img src=\"/plugins/servlet/asset-tree-file?id=9&amp;inline=1\">"));
        assertFalse(cleaned.contains("script"));
        assertEquals("", CommentHtml.clean("<img src=\"javascript:alert(1)\">"));
    }
}
