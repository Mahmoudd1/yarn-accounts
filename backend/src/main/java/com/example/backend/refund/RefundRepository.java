package com.example.backend.refund;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RefundRepository extends JpaRepository<Refund, Long> {

    List<Refund> findBySupplierIdOrderByRefundDateDesc(Long supplierId);

    boolean existsBySupplierId(Long supplierId);
}
