package com.example.backend.payment;

import com.example.backend.supplier.Supplier;
import com.example.backend.supplier.SupplierRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PaymentService {

    private final PaymentRepository paymentRepository;
    private final SupplierRepository supplierRepository;

    public PaymentService(PaymentRepository paymentRepository, SupplierRepository supplierRepository) {
        this.paymentRepository = paymentRepository;
        this.supplierRepository = supplierRepository;
    }

    public List<PaymentResponse> findAll() {
        return paymentRepository.findAll().stream().map(PaymentResponse::from).toList();
    }

    public PaymentResponse findById(Long id) {
        return PaymentResponse.from(findEntity(id));
    }

    public List<PaymentResponse> findBySupplier(Long supplierId) {
        if (!supplierRepository.existsById(supplierId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Supplier not found: " + supplierId);
        }
        return paymentRepository.findBySupplierIdOrderByPaymentDateDesc(supplierId).stream()
                .map(PaymentResponse::from).toList();
    }

    public PaymentResponse create(PaymentRequest request) {
        Payment payment = new Payment();
        apply(payment, request);
        return PaymentResponse.from(paymentRepository.save(payment));
    }

    public PaymentResponse update(Long id, PaymentRequest request) {
        Payment existing = findEntity(id);
        apply(existing, request);
        return PaymentResponse.from(paymentRepository.save(existing));
    }

    public void delete(Long id) {
        if (!paymentRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found: " + id);
        }
        paymentRepository.deleteById(id);
    }

    private Payment findEntity(Long id) {
        return paymentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found: " + id));
    }

    private void apply(Payment payment, PaymentRequest request) {
        Supplier supplier = supplierRepository.findById(request.supplierId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Supplier not found: " + request.supplierId()));

        payment.setSupplier(supplier);
        payment.setAmount(request.amount());
        payment.setPaymentDate(request.paymentDate());
        payment.setMethod(request.method());
        payment.setNotes(request.notes());
    }
}
