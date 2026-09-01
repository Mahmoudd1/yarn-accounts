package com.example.backend.analysis;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Purchase history for one yarn type, aggregated across every supplier, with
 * the cheapest supplier called out.
 *
 * <p>{@code bestSupplier} is the lowest {@code effectiveUnitCost}, or null when
 * the type has never been bought. It is only meaningful alongside
 * {@code supplierCount}: "best of one" is not a comparison.
 */
public record YarnTypeAnalysis(
        Long yarnTypeId,
        String yarnTypeName,
        String defaultUnit,
        int purchaseCount,
        int supplierCount,
        BigDecimal totalQuantity,
        BigDecimal totalCost,
        BigDecimal minUnitPrice,
        BigDecimal maxUnitPrice,
        BigDecimal avgUnitPrice,
        BigDecimal effectiveUnitCost,
        LocalDate lastPurchaseDate,
        SupplierPriceStats bestSupplier) {
}
