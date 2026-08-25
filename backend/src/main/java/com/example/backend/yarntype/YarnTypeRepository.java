package com.example.backend.yarntype;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface YarnTypeRepository extends JpaRepository<YarnType, Long> {

    Optional<YarnType> findByNameIgnoreCase(String name);
}
