package com.example.backend;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.LinkedHashMap;
import java.util.Map;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Liveness and readiness in one endpoint, used by the browser's status strip and
 * by the container health check.
 *
 * <p>It deliberately touches the datasource. Returning OK unconditionally would
 * report a healthy container while the database is down or the pool is
 * exhausted, and a load balancer would keep sending traffic to an instance that
 * cannot serve a single request.
 */
@RestController
public class HealthController {

    private static final Logger log = LoggerFactory.getLogger(HealthController.class);
    private static final int VALIDATION_TIMEOUT_SECONDS = 2;

    private final DataSource dataSource;

    public HealthController(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @GetMapping("/api/health")
    public ResponseEntity<Map<String, String>> health() {
        Map<String, String> body = new LinkedHashMap<>();

        if (databaseIsReachable()) {
            body.put("status", "OK");
            body.put("database", "UP");
            return ResponseEntity.ok(body);
        }

        body.put("status", "DEGRADED");
        body.put("database", "DOWN");
        // 503 so orchestrators and proxies stop routing traffic here.
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(body);
    }

    /**
     * Borrows a pooled connection and asks the driver to validate it. Cheaper
     * than issuing a query, and it fails fast rather than hanging when the
     * database is unreachable.
     */
    private boolean databaseIsReachable() {
        try (Connection connection = dataSource.getConnection()) {
            return connection.isValid(VALIDATION_TIMEOUT_SECONDS);
        } catch (SQLException | RuntimeException ex) {
            // Public endpoint: log the reason, but do not return it to the caller.
            log.warn("Health check could not reach the database: {}", ex.getMessage());
            return false;
        }
    }
}
