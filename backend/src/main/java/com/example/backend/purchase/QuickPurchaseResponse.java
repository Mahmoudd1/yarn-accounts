package com.example.backend.purchase;

import com.example.backend.supplier.SupplierBalanceResponse;

/**
 * Outcome of a quick add: what was recorded, what had to be created along the
 * way, and where the supplier's account stands once it is all applied.
 */
public record QuickPurchaseResponse(
        YarnPurchaseResponse purchase,
        boolean supplierCreated,
        boolean yarnTypeCreated,
        boolean paymentCreated,
        SupplierBalanceResponse balance) {
}
