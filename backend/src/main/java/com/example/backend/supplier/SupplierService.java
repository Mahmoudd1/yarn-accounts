package com.example.backend.supplier;

import com.example.backend.payment.Payment;
import com.example.backend.payment.PaymentRepository;
import com.example.backend.purchase.YarnPurchase;
import com.example.backend.purchase.YarnPurchaseRepository;
import com.example.backend.yarntype.YarnType;
import com.example.backend.refund.Refund;
import com.example.backend.refund.RefundRepository;
import com.example.backend.supplier.SupplierHistoryEntry.Direction;
import com.example.backend.supplier.SupplierHistoryEntry.EntryType;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SupplierService {

    private final SupplierRepository supplierRepository;
    private final YarnPurchaseRepository purchaseRepository;
    private final PaymentRepository paymentRepository;
    private final RefundRepository refundRepository;

    public SupplierService(SupplierRepository supplierRepository,
            YarnPurchaseRepository purchaseRepository,
            PaymentRepository paymentRepository,
            RefundRepository refundRepository) {
        this.supplierRepository = supplierRepository;
        this.purchaseRepository = purchaseRepository;
        this.paymentRepository = paymentRepository;
        this.refundRepository = refundRepository;
    }

    public List<Supplier> findAll() {
        return supplierRepository.findAll();
    }

    public Supplier findById(Long id) {
        return supplierRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Supplier not found: " + id));
    }

    public Supplier create(Supplier supplier) {
        supplier.setId(null);
        return supplierRepository.save(supplier);
    }

    public Supplier update(Long id, Supplier update) {
        Supplier existing = findById(id);
        existing.setName(update.getName());
        existing.setPhone(update.getPhone());
        existing.setAddress(update.getAddress());
        existing.setNotes(update.getNotes());
        return supplierRepository.save(existing);
    }

    public void delete(Long id) {
        if (!supplierRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Supplier not found: " + id);
        }
        if (purchaseRepository.existsBySupplierId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete supplier with existing purchases");
        }
        if (paymentRepository.existsBySupplierId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete supplier with existing payments");
        }
        if (refundRepository.existsBySupplierId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete supplier with existing refunds");
        }
        supplierRepository.deleteById(id);
    }

    /**
     * Computes the supplier's position live -- no balance is ever persisted.
     * Purchase totals are summed from each row's derived totalCost so the figure
     * always agrees with the per-row totals shown in the purchases list.
     */
    public SupplierBalanceResponse balance(Long id) {
        Supplier supplier = findById(id);

        BigDecimal totalPurchases = purchaseRepository.findBySupplierIdOrderByPurchaseDateDesc(id).stream()
                .map(YarnPurchase::getTotalCost)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalPaid = paymentRepository.findBySupplierIdOrderByPaymentDateDesc(id).stream()
                .map(Payment::getAmount)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal totalRefunded = refundRepository.findBySupplierIdOrderByRefundDateDesc(id).stream()
                .map(Refund::getAmount)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);

        return new SupplierBalanceResponse(
                supplier.getId(),
                supplier.getName(),
                totalPurchases,
                totalPaid,
                totalRefunded,
                totalPurchases.subtract(totalPaid).subtract(totalRefunded));
    }

    /**
     * The supplier's purchases, payments and refunds as one chronological ledger,
     * oldest first, each line carrying the account position after it is applied.
     *
     * <p>Entries on the same day are ordered purchase, then payment, then refund,
     * then by id, so the running balance is stable between calls.
     */
    public List<SupplierHistoryEntry> history(Long id) {
        findById(id);

        record Raw(Long entryId, java.time.LocalDate date, EntryType type, String description,
                BigDecimal amount, Direction direction) {
        }

        List<Raw> raw = new ArrayList<>();

        purchaseRepository.findBySupplierIdOrderByPurchaseDateDesc(id).forEach(purchase -> raw.add(new Raw(
                purchase.getId(),
                purchase.getPurchaseDate(),
                EntryType.PURCHASE,
                describePurchase(purchase),
                purchase.getTotalCost(),
                Direction.DEBIT)));

        paymentRepository.findBySupplierIdOrderByPaymentDateDesc(id).forEach(payment -> raw.add(new Raw(
                payment.getId(),
                payment.getPaymentDate(),
                EntryType.PAYMENT,
                payment.getMethod(),
                payment.getAmount(),
                Direction.CREDIT)));

        refundRepository.findBySupplierIdOrderByRefundDateDesc(id).forEach(refund -> raw.add(new Raw(
                refund.getId(),
                refund.getRefundDate(),
                EntryType.REFUND,
                refund.getReason(),
                refund.getAmount(),
                Direction.CREDIT)));

        raw.sort(Comparator.comparing(Raw::date)
                .thenComparing(Raw::type)
                .thenComparing(Raw::entryId));

        List<SupplierHistoryEntry> history = new ArrayList<>(raw.size());
        BigDecimal running = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        for (Raw entry : raw) {
            BigDecimal amount = entry.amount() != null ? entry.amount() : BigDecimal.ZERO;
            running = entry.direction() == Direction.DEBIT ? running.add(amount) : running.subtract(amount);
            history.add(new SupplierHistoryEntry(
                    entry.entryId(),
                    entry.date(),
                    entry.type(),
                    entry.description(),
                    amount.setScale(2, RoundingMode.HALF_UP),
                    entry.direction(),
                    running.setScale(2, RoundingMode.HALF_UP)));
        }
        return history;
    }

    /**
     * Total quantity bought from this supplier per yarn type, with the matching
     * cost and number of purchases. Ordered by yarn type name.
     *
     * <p>Quantities are summed only within a yarn type: different types can be
     * measured in different units, so a grand total across them would be meaningless.
     */
    public List<SupplierYarnTypeTotal> yarnTypeTotals(Long id) {
        findById(id);

        record Accumulator(YarnType yarnType, BigDecimal quantity, BigDecimal cost, int count) {
        }

        Map<Long, Accumulator> byYarnType = new LinkedHashMap<>();
        for (YarnPurchase purchase : purchaseRepository.findBySupplierIdOrderByPurchaseDateDesc(id)) {
            YarnType yarnType = purchase.getYarnType();
            if (yarnType == null) {
                continue;
            }
            BigDecimal quantity = purchase.getQuantity() != null ? purchase.getQuantity() : BigDecimal.ZERO;
            BigDecimal cost = purchase.getTotalCost() != null ? purchase.getTotalCost() : BigDecimal.ZERO;
            byYarnType.merge(
                    yarnType.getId(),
                    new Accumulator(yarnType, quantity, cost, 1),
                    (existing, added) -> new Accumulator(
                            existing.yarnType(),
                            existing.quantity().add(added.quantity()),
                            existing.cost().add(added.cost()),
                            existing.count() + added.count()));
        }

        return byYarnType.values().stream()
                .map(entry -> new SupplierYarnTypeTotal(
                        entry.yarnType().getId(),
                        entry.yarnType().getName(),
                        entry.yarnType().getDefaultUnit(),
                        entry.quantity(),
                        entry.cost().setScale(2, RoundingMode.HALF_UP),
                        entry.count()))
                .sorted(Comparator.comparing(SupplierYarnTypeTotal::yarnTypeName,
                        Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)))
                .toList();
    }

    /** e.g. "Cotton 30/1 x 10", with the colour/lot appended when recorded. */
    private static String describePurchase(YarnPurchase purchase) {
        String yarnType = purchase.getYarnType() != null ? purchase.getYarnType().getName() : "";
        String quantity = purchase.getQuantity() != null
                ? purchase.getQuantity().stripTrailingZeros().toPlainString()
                : "";
        String description = yarnType + " x " + quantity;
        String colorOrLot = purchase.getColorOrLot();
        return colorOrLot != null && !colorOrLot.isBlank() ? description + " (" + colorOrLot + ")" : description;
    }
}
