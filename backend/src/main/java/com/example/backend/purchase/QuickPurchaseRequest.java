package com.example.backend.purchase;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * One-shot purchase entry. Supplier and yarn type are given by name rather than
 * id: an existing one is matched case-insensitively, otherwise it is created.
 */
public record QuickPurchaseRequest(

        @NotBlank(message = "Supplier name is required")
        String supplierName,

        @NotBlank(message = "Yarn type name is required")
        String yarnTypeName,

        @NotNull(message = "Purchase date is required")
        LocalDate purchaseDate,

        @NotNull(message = "Quantity is required")
        @DecimalMin(value = "0", inclusive = false, message = "Quantity must be greater than 0")
        BigDecimal quantity,

        @NotNull(message = "Unit price is required")
        @DecimalMin(value = "0", message = "Unit price must be 0 or greater")
        BigDecimal unitPrice,

        @DecimalMin(value = "0", message = "Transport fee must be 0 or greater")
        BigDecimal transportFee,

        @DecimalMin(value = "0", message = "Amount paid must be 0 or greater")
        BigDecimal amountPaid) {
}
