package com.example.backend.purchase;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Payload for creating/updating a purchase. Related rows are referenced by id. */
public record YarnPurchaseRequest(

        @NotNull(message = "Supplier is required")
        Long supplierId,

        @NotNull(message = "Yarn type is required")
        Long yarnTypeId,

        String colorOrLot,

        @NotNull(message = "Quantity is required")
        @DecimalMin(value = "0", inclusive = false, message = "Quantity must be greater than 0")
        BigDecimal quantity,

        @NotNull(message = "Unit price is required")
        @DecimalMin(value = "0", message = "Unit price must be 0 or greater")
        BigDecimal unitPrice,

        @DecimalMin(value = "0", message = "Transport fee must be 0 or greater")
        BigDecimal transportFee,

        @NotNull(message = "Purchase date is required")
        LocalDate purchaseDate,

        String notes) {
}
