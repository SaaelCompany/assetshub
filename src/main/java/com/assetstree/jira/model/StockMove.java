package com.assetstree.jira.model;

/**
 * Warehouse / reserve hand-off into operation.
 * Status {@code in_stock} or {@code reserve} may move to {@code in_use}.
 */
public final class StockMove {
    private StockMove() {
    }

    public static boolean fromShelf(String status) {
        String key = Statuses.canonical(status);
        return Statuses.IN_STOCK.equals(key) || Statuses.RESERVE.equals(key);
    }

    public static String targetStatus() {
        return Statuses.IN_USE;
    }
}
