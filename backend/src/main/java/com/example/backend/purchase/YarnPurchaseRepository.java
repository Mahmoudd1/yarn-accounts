package com.example.backend.purchase;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface YarnPurchaseRepository extends JpaRepository<YarnPurchase, Long> {

    List<YarnPurchase> findBySupplierIdOrderByPurchaseDateDesc(Long supplierId);

    List<YarnPurchase> findByYarnTypeIdOrderByPurchaseDateDesc(Long yarnTypeId);

    boolean existsBySupplierId(Long supplierId);

    boolean existsByYarnTypeId(Long yarnTypeId);
}
