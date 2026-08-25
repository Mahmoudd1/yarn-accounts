package com.example.backend.purchase;

import com.example.backend.supplier.Supplier;
import com.example.backend.supplier.SupplierRepository;
import com.example.backend.yarntype.YarnType;
import com.example.backend.yarntype.YarnTypeRepository;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class YarnPurchaseService {

    private final YarnPurchaseRepository purchaseRepository;
    private final SupplierRepository supplierRepository;
    private final YarnTypeRepository yarnTypeRepository;

    public YarnPurchaseService(YarnPurchaseRepository purchaseRepository,
            SupplierRepository supplierRepository,
            YarnTypeRepository yarnTypeRepository) {
        this.purchaseRepository = purchaseRepository;
        this.supplierRepository = supplierRepository;
        this.yarnTypeRepository = yarnTypeRepository;
    }

    public List<YarnPurchaseResponse> findAll() {
        return purchaseRepository.findAll().stream().map(YarnPurchaseResponse::from).toList();
    }

    public YarnPurchaseResponse findById(Long id) {
        return YarnPurchaseResponse.from(findEntity(id));
    }

    public List<YarnPurchaseResponse> findBySupplier(Long supplierId) {
        if (!supplierRepository.existsById(supplierId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Supplier not found: " + supplierId);
        }
        return purchaseRepository.findBySupplierIdOrderByPurchaseDateDesc(supplierId).stream()
                .map(YarnPurchaseResponse::from).toList();
    }

    public List<YarnPurchaseResponse> findByYarnType(Long yarnTypeId) {
        if (!yarnTypeRepository.existsById(yarnTypeId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Yarn type not found: " + yarnTypeId);
        }
        return purchaseRepository.findByYarnTypeIdOrderByPurchaseDateDesc(yarnTypeId).stream()
                .map(YarnPurchaseResponse::from).toList();
    }

    public YarnPurchaseResponse create(YarnPurchaseRequest request) {
        YarnPurchase purchase = new YarnPurchase();
        apply(purchase, request);
        return YarnPurchaseResponse.from(purchaseRepository.save(purchase));
    }

    public YarnPurchaseResponse update(Long id, YarnPurchaseRequest request) {
        YarnPurchase existing = findEntity(id);
        apply(existing, request);
        return YarnPurchaseResponse.from(purchaseRepository.save(existing));
    }

    public void delete(Long id) {
        if (!purchaseRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Purchase not found: " + id);
        }
        purchaseRepository.deleteById(id);
    }

    private YarnPurchase findEntity(Long id) {
        return purchaseRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Purchase not found: " + id));
    }

    private void apply(YarnPurchase purchase, YarnPurchaseRequest request) {
        Supplier supplier = supplierRepository.findById(request.supplierId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Supplier not found: " + request.supplierId()));
        YarnType yarnType = yarnTypeRepository.findById(request.yarnTypeId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Yarn type not found: " + request.yarnTypeId()));

        purchase.setSupplier(supplier);
        purchase.setYarnType(yarnType);
        purchase.setColorOrLot(request.colorOrLot());
        purchase.setQuantity(request.quantity());
        purchase.setUnitPrice(request.unitPrice());
        purchase.setTransportFee(request.transportFee() != null ? request.transportFee() : BigDecimal.ZERO);
        purchase.setPurchaseDate(request.purchaseDate());
        purchase.setNotes(request.notes());
    }
}
