package com.assetstree.jira.service;

import org.junit.Test;

import static org.junit.Assert.assertEquals;

public class AssetFileStoreTest {
    @Test
    public void cardAttachmentLimitIsOneHundredMegabytes() {
        assertEquals(100 * 1024 * 1024, AssetFileStore.MAX_BYTES);
    }
}
