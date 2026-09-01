package com.example.backend.analysis;

import com.example.backend.purchase.YarnPurchase;
import com.example.backend.purchase.YarnPurchaseRepository;
import com.example.backend.supplier.Supplier;
import com.example.backend.yarntype.YarnType;
import com.example.backend.yarntype.YarnTypeRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

/**
 * Price and volume aggregates over the purchase history.
 *
 * <p>Everything is computed from the purchase rows on each request; no totals
 * are stored, in keeping with the rest of the app.
 */
@Service
public class AnalysisService {

    /** Per-unit money keeps four places; totals are money and keep two. */
    private static final int UNIT_SCALE = 4;
    private static final int MONEY_SCALE = 2;

    private final YarnPurchaseRepository purchaseRepository;
    private final YarnTypeRepository yarnTypeRepository;

    public AnalysisService(YarnPurchaseRepository purchaseRepository, YarnTypeRepository yarnTypeRepository) {
        this.purchaseRepository = purchaseRepository;
        this.yarnTypeRepository = yarnTypeRepository;
    }

    /** One row per yarn type, including types never bought (zeroed, no best supplier). */
    public List<YarnTypeAnalysis> yarnTypeAnalysis() {
        Map<Long, List<YarnPurchase>> byYarnType = new LinkedHashMap<>();
        for (YarnPurchase purchase : purchaseRepository.findAll()) {
            if (purchase.getYarnType() != null) {
                byYarnType.computeIfAbsent(purchase.getYarnType().getId(), key -> new ArrayList<>()).add(purchase);
            }
        }

        return yarnTypeRepository.findAll().stream()
                .map(yarnType -> analyse(yarnType, byYarnType.getOrDefault(yarnType.getId(), List.of())))
                .sorted(Comparator.comparing(YarnTypeAnalysis::yarnTypeName,
                        Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)))
                .toList();
    }

    /** Every supplier that has sold this yarn type, cheapest effective cost first. */
    public List<SupplierPriceStats> suppliersFor(Long yarnTypeId) {
        if (!yarnTypeRepository.existsById(yarnTypeId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Yarn type not found: " + yarnTypeId);
        }
        return supplierStats(purchaseRepository.findByYarnTypeIdOrderByPurchaseDateDesc(yarnTypeId));
    }

    private YarnTypeAnalysis analyse(YarnType yarnType, List<YarnPurchase> purchases) {
        List<SupplierPriceStats> suppliers = supplierStats(purchases);

        BigDecimal totalQuantity = sum(purchases, YarnPurchase::getQuantity);
        BigDecimal totalCost = sum(purchases, YarnPurchase::getTotalCost).setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        return new YarnTypeAnalysis(
                yarnType.getId(),
                yarnType.getName(),
                yarnType.getDefaultUnit(),
                purchases.size(),
                suppliers.size(),
                totalQuantity,
                totalCost,
                purchases.stream().map(YarnPurchase::getUnitPrice).min(Comparator.naturalOrder()).orElse(null),
                purchases.stream().map(YarnPurchase::getUnitPrice).max(Comparator.naturalOrder()).orElse(null),
                weightedUnitPrice(purchases),
                perUnit(totalCost, totalQuantity),
                purchases.stream().map(YarnPurchase::getPurchaseDate).max(Comparator.naturalOrder()).orElse(null),
                suppliers.isEmpty() ? null : suppliers.get(0));
    }

    private List<SupplierPriceStats> supplierStats(List<YarnPurchase> purchases) {
        Map<Long, List<YarnPurchase>> bySupplier = new LinkedHashMap<>();
        for (YarnPurchase purchase : purchases) {
            if (purchase.getSupplier() != null) {
                bySupplier.computeIfAbsent(purchase.getSupplier().getId(), key -> new ArrayList<>()).add(purchase);
            }
        }

        return bySupplier.values().stream()
                .map(this::statsFor)
                // Cheapest per delivered unit first, so the head of the list is the
                // best deal; ties fall back to the name for a stable order.
                .sorted(Comparator.comparing(SupplierPriceStats::effectiveUnitCost,
                                Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(SupplierPriceStats::supplierName,
                                Comparator.nullsLast(String.CASE_INSENSITIVE_ORDER)))
                .toList();
    }

    private SupplierPriceStats statsFor(List<YarnPurchase> purchases) {
        Supplier supplier = purchases.get(0).getSupplier();

        BigDecimal totalQuantity = sum(purchases, YarnPurchase::getQuantity);
        BigDecimal totalCost = sum(purchases, YarnPurchase::getTotalCost).setScale(MONEY_SCALE, RoundingMode.HALF_UP);

        // Most recent purchase wins; id breaks a same-day tie so the answer is stable.
        YarnPurchase latest = purchases.stream()
                .max(Comparator.comparing(YarnPurchase::getPurchaseDate).thenComparing(YarnPurchase::getId))
                .orElseThrow();

        return new SupplierPriceStats(
                supplier.getId(),
                supplier.getName(),
                purchases.size(),
                totalQuantity,
                totalCost,
                purchases.stream().map(YarnPurchase::getUnitPrice).min(Comparator.naturalOrder()).orElse(null),
                purchases.stream().map(YarnPurchase::getUnitPrice).max(Comparator.naturalOrder()).orElse(null),
                weightedUnitPrice(purchases),
                perUnit(totalCost, totalQuantity),
                latest.getUnitPrice(),
                latest.getPurchaseDate());
    }

    /**
     * Average unit price weighted by quantity, excluding transport: a 1000 kg
     * order at 10 should count for far more than a 1 kg order at 30, which a
     * plain mean of the prices would not reflect.
     */
    private BigDecimal weightedUnitPrice(List<YarnPurchase> purchases) {
        BigDecimal quantity = sum(purchases, YarnPurchase::getQuantity);
        if (quantity.signum() == 0) {
            return null;
        }
        BigDecimal spend = purchases.stream()
                .map(purchase -> purchase.getQuantity().multiply(purchase.getUnitPrice()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return spend.divide(quantity, UNIT_SCALE, RoundingMode.HALF_UP);
    }

    private BigDecimal perUnit(BigDecimal totalCost, BigDecimal totalQuantity) {
        if (totalQuantity == null || totalQuantity.signum() == 0) {
            return null;
        }
        return totalCost.divide(totalQuantity, UNIT_SCALE, RoundingMode.HALF_UP);
    }

    private BigDecimal sum(List<YarnPurchase> purchases, java.util.function.Function<YarnPurchase, BigDecimal> field) {
        return purchases.stream()
                .map(field)
                .filter(value -> value != null)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
