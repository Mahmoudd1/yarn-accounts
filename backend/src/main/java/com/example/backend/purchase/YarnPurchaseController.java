package com.example.backend.purchase;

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
@RequestMapping("/api/purchases")
public class YarnPurchaseController {

    private final YarnPurchaseService purchaseService;
    private final QuickPurchaseService quickPurchaseService;

    public YarnPurchaseController(YarnPurchaseService purchaseService,
            QuickPurchaseService quickPurchaseService) {
        this.purchaseService = purchaseService;
        this.quickPurchaseService = quickPurchaseService;
    }

    @GetMapping
    public List<YarnPurchaseResponse> getAll() {
        return purchaseService.findAll();
    }

    @GetMapping("/{id}")
    public YarnPurchaseResponse getById(@PathVariable Long id) {
        return purchaseService.findById(id);
    }

    @PostMapping
    public ResponseEntity<YarnPurchaseResponse> create(@Valid @RequestBody YarnPurchaseRequest request) {
        YarnPurchaseResponse created = purchaseService.create(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    /** One-step entry: names in, purchase (and optional payment) out. */
    @PostMapping("/quick")
    public ResponseEntity<QuickPurchaseResponse> quickAdd(@Valid @RequestBody QuickPurchaseRequest request) {
        QuickPurchaseResponse created = quickPurchaseService.quickAdd(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    public YarnPurchaseResponse update(@PathVariable Long id, @Valid @RequestBody YarnPurchaseRequest request) {
        return purchaseService.update(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        purchaseService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
