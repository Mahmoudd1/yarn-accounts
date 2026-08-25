package com.example.backend.payment;

import java.math.BigDecimal;
import java.time.LocalDate;

/** API view of a payment, with the supplier relation flattened. */
public record PaymentResponse(
        Long id,
        Long supplierId,
        String supplierName,
        BigDecimal amount,
        LocalDate paymentDate,
        String method,
        String notes) {

    public static PaymentResponse from(Payment payment) {
        return new PaymentResponse(
                payment.getId(),
                payment.getSupplier() != null ? payment.getSupplier().getId() : null,
                payment.getSupplier() != null ? payment.getSupplier().getName() : null,
                payment.getAmount(),
                payment.getPaymentDate(),
                payment.getMethod(),
                payment.getNotes());
    }
}
