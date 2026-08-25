package com.example.backend.refund;

import com.example.backend.supplier.Supplier;
import com.example.backend.supplier.SupplierRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class RefundService {

    private final RefundRepository refundRepository;
    private final SupplierRepository supplierRepository;

    public RefundService(RefundRepository refundRepository, SupplierRepository supplierRepository) {
        this.refundRepository = refundRepository;
        this.supplierRepository = supplierRepository;
    }

    public List<RefundResponse> findAll() {
        return refundRepository.findAll().stream().map(RefundResponse::from).toList();
    }

    public RefundResponse findById(Long id) {
        return RefundResponse.from(findEntity(id));
    }

    public List<RefundResponse> findBySupplier(Long supplierId) {
        if (!supplierRepository.existsById(supplierId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Supplier not found: " + supplierId);
        }
        return refundRepository.findBySupplierIdOrderByRefundDateDesc(supplierId).stream()
                .map(RefundResponse::from).toList();
    }

    public RefundResponse create(RefundRequest request) {
        Refund refund = new Refund();
        apply(refund, request);
        return RefundResponse.from(refundRepository.save(refund));
    }

    public RefundResponse update(Long id, RefundRequest request) {
        Refund existing = findEntity(id);
        apply(existing, request);
        return RefundResponse.from(refundRepository.save(existing));
    }

    public void delete(Long id) {
        if (!refundRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Refund not found: " + id);
        }
        refundRepository.deleteById(id);
    }

    private Refund findEntity(Long id) {
        return refundRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Refund not found: " + id));
    }

    private void apply(Refund refund, RefundRequest request) {
        Supplier supplier = supplierRepository.findById(request.supplierId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Supplier not found: " + request.supplierId()));

        refund.setSupplier(supplier);
        refund.setAmount(request.amount());
        refund.setRefundDate(request.refundDate());
        refund.setReason(request.reason());
        refund.setNotes(request.notes());
    }
}
