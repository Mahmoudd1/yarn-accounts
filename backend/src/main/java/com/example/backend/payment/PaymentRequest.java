package com.example.backend.payment;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Payload for creating/updating a payment. The supplier is referenced by id. */
public record PaymentRequest(

        @NotNull(message = "Supplier is required")
        Long supplierId,

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0", inclusive = false, message = "Amount must be greater than 0")
        BigDecimal amount,

        @NotNull(message = "Payment date is required")
        LocalDate paymentDate,

        String method,

        String notes) {
}
