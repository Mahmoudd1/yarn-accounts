package com.example.backend.analysis;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * What one supplier has charged for one yarn type.
 *
 * <p>Two different "price" figures are reported on purpose:
 * <ul>
 *   <li>{@code avgUnitPrice} — quantity-weighted average of the unit price alone.
 *   <li>{@code effectiveUnitCost} — total spend divided by total quantity, so it
 *       includes transport. This is what a unit actually costs, and it is what
 *       suppliers are ranked by: a low unit price with heavy transport is not a
 *       better deal, and comparing on unit price alone hides that.
 * </ul>
 */
public record SupplierPriceStats(
        Long supplierId,
        String supplierName,
        int purchaseCount,
        BigDecimal totalQuantity,
        BigDecimal totalCost,
        BigDecimal minUnitPrice,
        BigDecimal maxUnitPrice,
        BigDecimal avgUnitPrice,
        BigDecimal effectiveUnitCost,
        BigDecimal lastUnitPrice,
        LocalDate lastPurchaseDate) {
}
