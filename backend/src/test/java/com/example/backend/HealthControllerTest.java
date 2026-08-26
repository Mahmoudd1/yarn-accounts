package com.example.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.sql.Connection;
import java.sql.SQLException;
import java.util.Map;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

/**
 * The container health check and any load balancer in front of the app act on
 * this endpoint, so a broken database has to be visible in its status code.
 */
class HealthControllerTest {

    @Test
    void reportsHealthyWhenTheDatabaseAnswers() throws Exception {
        DataSource dataSource = mock(DataSource.class);
        Connection connection = mock(Connection.class);
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.isValid(anyInt())).thenReturn(true);

        ResponseEntity<Map<String, String>> response = new HealthController(dataSource).health();

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(response.getBody()).containsEntry("status", "OK").containsEntry("database", "UP");
    }

    @Test
    void reportsUnavailableWhenTheConnectionCannotBeObtained() throws Exception {
        DataSource dataSource = mock(DataSource.class);
        when(dataSource.getConnection()).thenThrow(new SQLException("pool exhausted"));

        ResponseEntity<Map<String, String>> response = new HealthController(dataSource).health();

        // 503, not 200: an orchestrator must be able to route traffic away.
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(response.getBody()).containsEntry("database", "DOWN");
    }

    @Test
    void reportsUnavailableWhenTheConnectionIsInvalid() throws Exception {
        DataSource dataSource = mock(DataSource.class);
        Connection connection = mock(Connection.class);
        when(dataSource.getConnection()).thenReturn(connection);
        when(connection.isValid(anyInt())).thenReturn(false);

        ResponseEntity<Map<String, String>> response = new HealthController(dataSource).health();

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    }

    @Test
    void doesNotLeakTheFailureReasonToTheCaller() throws Exception {
        DataSource dataSource = mock(DataSource.class);
        when(dataSource.getConnection())
                .thenThrow(new SQLException("FATAL: password authentication failed for user \"yarn\""));

        ResponseEntity<Map<String, String>> response = new HealthController(dataSource).health();

        // The endpoint is public; the reason belongs in the log, not the body.
        assertThat(response.getBody().toString()).doesNotContain("password").doesNotContain("yarn");
    }
}
