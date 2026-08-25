package com.example.backend.refund;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Payload for creating/updating a refund. The supplier is referenced by id. */
public record RefundRequest(

        @NotNull(message = "Supplier is required")
        Long supplierId,

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0", inclusive = false, message = "Amount must be greater than 0")
        BigDecimal amount,

        @NotNull(message = "Refund date is required")
        LocalDate refundDate,

        String reason,

        String notes) {
}
