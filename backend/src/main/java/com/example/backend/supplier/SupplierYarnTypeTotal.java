package com.example.backend.supplier;

import java.math.BigDecimal;

/**
 * How much of one yarn type has been bought from a supplier, across all of that
 * supplier's purchases.
 *
 * <p>The unit is carried alongside the quantity because it differs per yarn type
 * (kg, meters, ...), so quantities are only meaningful next to their own unit --
 * they are never summed across types.
 */
public record SupplierYarnTypeTotal(
        Long yarnTypeId,
        String yarnTypeName,
        String defaultUnit,
        BigDecimal totalQuantity,
        BigDecimal totalCost,
        int purchaseCount) {
}
