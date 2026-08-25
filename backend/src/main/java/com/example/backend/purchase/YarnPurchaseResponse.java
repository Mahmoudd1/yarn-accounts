package com.example.backend.purchase;

import java.math.BigDecimal;
import java.time.LocalDate;

/** API view of a purchase: flattened relations plus the derived totalCost. */
public record YarnPurchaseResponse(
        Long id,
        Long supplierId,
        String supplierName,
        Long yarnTypeId,
        String yarnTypeName,
        String colorOrLot,
        BigDecimal quantity,
        BigDecimal unitPrice,
        BigDecimal transportFee,
        BigDecimal totalCost,
        LocalDate purchaseDate,
        String notes) {

    public static YarnPurchaseResponse from(YarnPurchase purchase) {
        return new YarnPurchaseResponse(
                purchase.getId(),
                purchase.getSupplier() != null ? purchase.getSupplier().getId() : null,
                purchase.getSupplier() != null ? purchase.getSupplier().getName() : null,
                purchase.getYarnType() != null ? purchase.getYarnType().getId() : null,
                purchase.getYarnType() != null ? purchase.getYarnType().getName() : null,
                purchase.getColorOrLot(),
                purchase.getQuantity(),
                purchase.getUnitPrice(),
                purchase.getTransportFee(),
                purchase.getTotalCost(),
                purchase.getPurchaseDate(),
                purchase.getNotes());
    }
}
