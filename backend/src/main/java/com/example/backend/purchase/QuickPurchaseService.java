package com.example.backend.purchase;

import com.example.backend.payment.Payment;
import com.example.backend.payment.PaymentRepository;
import com.example.backend.supplier.Supplier;
import com.example.backend.supplier.SupplierRepository;
import com.example.backend.supplier.SupplierService;
import com.example.backend.yarntype.YarnType;
import com.example.backend.yarntype.YarnTypeRepository;
import java.math.BigDecimal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Records a purchase from plain names in one step, creating the supplier and/or
 * yarn type on the fly when they are new.
 *
 * <p>The whole thing runs in a single transaction: if any step fails, nothing is
 * left behind -- no half-created supplier, yarn type, purchase or payment.
 */
@Service
public class QuickPurchaseService {

    private final SupplierRepository supplierRepository;
    private final YarnTypeRepository yarnTypeRepository;
    private final YarnPurchaseRepository purchaseRepository;
    private final PaymentRepository paymentRepository;
    private final SupplierService supplierService;

    public QuickPurchaseService(SupplierRepository supplierRepository,
            YarnTypeRepository yarnTypeRepository,
            YarnPurchaseRepository purchaseRepository,
            PaymentRepository paymentRepository,
            SupplierService supplierService) {
        this.supplierRepository = supplierRepository;
        this.yarnTypeRepository = yarnTypeRepository;
        this.purchaseRepository = purchaseRepository;
        this.paymentRepository = paymentRepository;
        this.supplierService = supplierService;
    }

    @Transactional
    public QuickPurchaseResponse quickAdd(QuickPurchaseRequest request) {
        String supplierName = request.supplierName().trim();
        String yarnTypeName = request.yarnTypeName().trim();

        Supplier supplier = supplierRepository.findFirstByNameIgnoreCaseOrderByIdAsc(supplierName).orElse(null);
        boolean supplierCreated = supplier == null;
        if (supplierCreated) {
            Supplier fresh = new Supplier();
            fresh.setName(supplierName);
            supplier = supplierRepository.save(fresh);
        }

        YarnType yarnType = yarnTypeRepository.findByNameIgnoreCase(yarnTypeName).orElse(null);
        boolean yarnTypeCreated = yarnType == null;
        if (yarnTypeCreated) {
            YarnType fresh = new YarnType();
            fresh.setName(yarnTypeName);
            yarnType = yarnTypeRepository.save(fresh);
        }

        YarnPurchase purchase = new YarnPurchase();
        purchase.setSupplier(supplier);
        purchase.setYarnType(yarnType);
        purchase.setQuantity(request.quantity());
        purchase.setUnitPrice(request.unitPrice());
        purchase.setTransportFee(orZero(request.transportFee()));
        purchase.setPurchaseDate(request.purchaseDate());
        YarnPurchase savedPurchase = purchaseRepository.save(purchase);

        BigDecimal amountPaid = orZero(request.amountPaid());
        boolean paymentCreated = amountPaid.compareTo(BigDecimal.ZERO) > 0;
        if (paymentCreated) {
            Payment payment = new Payment();
            payment.setSupplier(supplier);
            payment.setAmount(amountPaid);
            payment.setPaymentDate(request.purchaseDate());
            paymentRepository.save(payment);
        }

        return new QuickPurchaseResponse(
                YarnPurchaseResponse.from(savedPurchase),
                supplierCreated,
                yarnTypeCreated,
                paymentCreated,
                supplierService.balance(supplier.getId()));
    }

    private static BigDecimal orZero(BigDecimal value) {
        return value != null ? value : BigDecimal.ZERO;
    }
}
