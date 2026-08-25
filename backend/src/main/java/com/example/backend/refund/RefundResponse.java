package com.example.backend.refund;

import java.math.BigDecimal;
import java.time.LocalDate;

/** API view of a refund, with the supplier relation flattened. */
public record RefundResponse(
        Long id,
        Long supplierId,
        String supplierName,
        BigDecimal amount,
        LocalDate refundDate,
        String reason,
        String notes) {

    public static RefundResponse from(Refund refund) {
        return new RefundResponse(
                refund.getId(),
                refund.getSupplier() != null ? refund.getSupplier().getId() : null,
                refund.getSupplier() != null ? refund.getSupplier().getName() : null,
                refund.getAmount(),
                refund.getRefundDate(),
                refund.getReason(),
                refund.getNotes());
    }
}
