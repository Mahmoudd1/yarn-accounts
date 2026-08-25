package com.example.backend.supplier;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupplierRepository extends JpaRepository<Supplier, Long> {

    /**
     * Supplier names are not unique, so this deliberately takes the oldest match
     * rather than failing when a name has been entered twice.
     */
    Optional<Supplier> findFirstByNameIgnoreCaseOrderByIdAsc(String name);
}
