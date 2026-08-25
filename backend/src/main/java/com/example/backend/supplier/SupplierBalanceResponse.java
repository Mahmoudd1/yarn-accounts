package com.example.backend.supplier;

import java.math.BigDecimal;

/**
 * Live account position for one supplier. Nothing here is stored: every field is
 * recomputed from the supplier's purchases, payments and refunds on each request.
 *
 * <p>balance = totalPurchases - totalPaid - totalRefunded. A positive balance
 * means money is still owed to the supplier; a negative balance means we are in
 * credit.
 */
public record SupplierBalanceResponse(
        Long supplierId,
        String supplierName,
        BigDecimal totalPurchases,
        BigDecimal totalPaid,
        BigDecimal totalRefunded,
        BigDecimal balance) {
}
