package com.example.backend.yarntype;

import com.example.backend.purchase.YarnPurchaseResponse;
import com.example.backend.purchase.YarnPurchaseService;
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
@RequestMapping("/api/yarn-types")
public class YarnTypeController {

    private final YarnTypeService yarnTypeService;
    private final YarnPurchaseService purchaseService;

    public YarnTypeController(YarnTypeService yarnTypeService, YarnPurchaseService purchaseService) {
        this.yarnTypeService = yarnTypeService;
        this.purchaseService = purchaseService;
    }

    @GetMapping
    public List<YarnType> getAll() {
        return yarnTypeService.findAll();
    }

    @GetMapping("/{id}")
    public YarnType getById(@PathVariable Long id) {
        return yarnTypeService.findById(id);
    }

    @GetMapping("/{id}/purchases")
    public List<YarnPurchaseResponse> getPurchases(@PathVariable Long id) {
        return purchaseService.findByYarnType(id);
    }

    @PostMapping
    public ResponseEntity<YarnType> create(@Valid @RequestBody YarnType yarnType) {
        YarnType created = yarnTypeService.create(yarnType);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    public YarnType update(@PathVariable Long id, @Valid @RequestBody YarnType yarnType) {
        return yarnTypeService.update(id, yarnType);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        yarnTypeService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
