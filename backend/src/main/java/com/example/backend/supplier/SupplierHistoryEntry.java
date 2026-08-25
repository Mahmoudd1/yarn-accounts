package com.example.backend.supplier;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * One line of a supplier's account history, normalised across the three record
 * types so they can be listed together.
 */
public record SupplierHistoryEntry(
        Long id,
        LocalDate date,
        EntryType type,
        String description,
        BigDecimal amount,
        Direction direction,
        /** Account position after this entry is applied, oldest entry first. */
        BigDecimal runningBalance) {

    public enum EntryType {
        PURCHASE,
        PAYMENT,
        REFUND
    }

    /** A purchase increases what is owed; payments and refunds reduce it. */
    public enum Direction {
        DEBIT,
        CREDIT
    }
}
