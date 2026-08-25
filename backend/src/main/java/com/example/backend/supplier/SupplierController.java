package com.example.backend.supplier;

import com.example.backend.payment.PaymentResponse;
import com.example.backend.payment.PaymentService;
import com.example.backend.purchase.YarnPurchaseResponse;
import com.example.backend.purchase.YarnPurchaseService;
import com.example.backend.refund.RefundResponse;
import com.example.backend.refund.RefundService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/suppliers")
public class SupplierController {

    private final SupplierService supplierService;
    private final YarnPurchaseService purchaseService;
    private final PaymentService paymentService;
    private final RefundService refundService;

    public SupplierController(SupplierService supplierService,
            YarnPurchaseService purchaseService,
            PaymentService paymentService,
            RefundService refundService) {
        this.supplierService = supplierService;
        this.purchaseService = purchaseService;
        this.paymentService = paymentService;
        this.refundService = refundService;
    }

    @GetMapping
    public List<Supplier> getAll() {
        return supplierService.findAll();
    }

    @GetMapping("/{id}")
    public Supplier getById(@PathVariable Long id) {
        return supplierService.findById(id);
    }

    @GetMapping("/{id}/purchases")
    public List<YarnPurchaseResponse> getPurchases(@PathVariable Long id) {
        return purchaseService.findBySupplier(id);
    }

    @GetMapping("/{id}/payments")
    public List<PaymentResponse> getPayments(@PathVariable Long id) {
        return paymentService.findBySupplier(id);
    }

    @GetMapping("/{id}/refunds")
    public List<RefundResponse> getRefunds(@PathVariable Long id) {
        return refundService.findBySupplier(id);
    }

    @GetMapping("/{id}/history")
    public List<SupplierHistoryEntry> getHistory(@PathVariable Long id) {
        return supplierService.history(id);
    }

    @GetMapping("/{id}/yarn-totals")
    public List<SupplierYarnTypeTotal> getYarnTypeTotals(@PathVariable Long id) {
        return supplierService.yarnTypeTotals(id);
    }

    @GetMapping("/{id}/balance")
    public SupplierBalanceResponse getBalance(@PathVariable Long id) {
        return supplierService.balance(id);
    }

    @PostMapping
    public ResponseEntity<Supplier> create(@Valid @RequestBody Supplier supplier) {
        Supplier created = supplierService.create(supplier);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    public Supplier update(@PathVariable Long id, @Valid @RequestBody Supplier supplier) {
        return supplierService.update(id, supplier);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        supplierService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
