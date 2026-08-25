package com.example.backend;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Refund CRUD, the refund-aware balance, and the combined history ledger. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(locations = "classpath:application-test.properties", properties = {
        "spring.datasource.url=jdbc:h2:mem:refundhistorytest;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class RefundAndHistoryTests extends AuthenticatedApiTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private long supplierId;
    private long yarnTypeId;

    @BeforeEach
    void createSupplierAndYarnType() throws Exception {
        supplierId = post("/api/suppliers", """
                {"name":"Ledger Co %s"}
                """.formatted(System.nanoTime()), 201).get("id").asLong();
        yarnTypeId = post("/api/yarn-types", """
                {"name":"Yarn %s"}
                """.formatted(System.nanoTime()), 201).get("id").asLong();
    }

    @Test
    void refundCrudRoundTrips() throws Exception {
        JsonNode created = post("/api/refunds", """
                {"supplierId":%d,"amount":40,"refundDate":"2026-08-10","reason":"Damaged cones","notes":"2 boxes"}
                """.formatted(supplierId), 201);
        long refundId = created.get("id").asLong();
        assertThat(created.get("reason").asText()).isEqualTo("Damaged cones");
        assertThat(created.get("supplierId").asLong()).isEqualTo(supplierId);

        assertThat(get("/api/refunds/" + refundId).get("amount").decimalValue()).isEqualByComparingTo("40");

        JsonNode updated = put("/api/refunds/" + refundId, """
                {"supplierId":%d,"amount":55,"refundDate":"2026-08-11","reason":"Short delivery"}
                """.formatted(supplierId));
        assertThat(updated.get("amount").decimalValue()).isEqualByComparingTo("55");
        assertThat(updated.get("reason").asText()).isEqualTo("Short delivery");

        assertThat(get("/api/suppliers/" + supplierId + "/refunds").size()).isEqualTo(1);

        assertThat(delete("/api/refunds/" + refundId)).isEqualTo(204);
        assertThat(status("/api/refunds/" + refundId)).isEqualTo(404);
    }

    @Test
    void rejectsInvalidRefunds() throws Exception {
        assertThat(postStatus("/api/refunds", """
                {"supplierId":%d,"amount":0,"refundDate":"2026-08-10"}
                """.formatted(supplierId))).isEqualTo(400);

        assertThat(postStatus("/api/refunds", """
                {"amount":-5}
                """)).isEqualTo(400);

        assertThat(postStatus("/api/refunds", """
                {"supplierId":999999,"amount":5,"refundDate":"2026-08-10"}
                """)).isEqualTo(400);

        assertThat(status("/api/suppliers/999999/refunds")).isEqualTo(404);
    }

    @Test
    void balanceSubtractsRefundsAsWellAsPayments() throws Exception {
        // 10 x 12.50 + 30 transport = 155.00
        post("/api/purchases", purchaseJson(10, "12.50", 30, "2026-08-01"), 201);
        post("/api/payments", """
                {"supplierId":%d,"amount":100,"paymentDate":"2026-08-05","method":"cash"}
                """.formatted(supplierId), 201);

        JsonNode before = get("/api/suppliers/" + supplierId + "/balance");
        assertThat(before.get("totalRefunded").decimalValue()).isEqualByComparingTo("0.00");
        assertThat(before.get("balance").decimalValue()).isEqualByComparingTo("55.00");

        post("/api/refunds", """
                {"supplierId":%d,"amount":20,"refundDate":"2026-08-06","reason":"Damaged"}
                """.formatted(supplierId), 201);

        JsonNode after = get("/api/suppliers/" + supplierId + "/balance");
        assertThat(after.get("totalPurchases").decimalValue()).isEqualByComparingTo("155.00");
        assertThat(after.get("totalPaid").decimalValue()).isEqualByComparingTo("100.00");
        assertThat(after.get("totalRefunded").decimalValue()).isEqualByComparingTo("20.00");
        // 155 - 100 - 20
        assertThat(after.get("balance").decimalValue()).isEqualByComparingTo("35.00");
    }

    @Test
    void historyIsChronologicalWithARunningBalanceThatEndsAtTheCurrentBalance() throws Exception {
        // Deliberately created out of order to prove the endpoint sorts by date.
        post("/api/payments", """
                {"supplierId":%d,"amount":100,"paymentDate":"2026-08-05","method":"bank transfer"}
                """.formatted(supplierId), 201);
        post("/api/purchases", purchaseJson(10, "12.50", 30, "2026-08-01"), 201);
        post("/api/refunds", """
                {"supplierId":%d,"amount":20,"refundDate":"2026-08-10","reason":"Damaged cones"}
                """.formatted(supplierId), 201);

        JsonNode history = get("/api/suppliers/" + supplierId + "/history");
        assertThat(history.size()).isEqualTo(3);

        assertThat(history.get(0).get("date").asText()).isEqualTo("2026-08-01");
        assertThat(history.get(0).get("type").asText()).isEqualTo("PURCHASE");
        assertThat(history.get(0).get("direction").asText()).isEqualTo("DEBIT");
        assertThat(history.get(0).get("description").asText()).contains(" x 10");
        assertThat(history.get(0).get("amount").decimalValue()).isEqualByComparingTo("155.00");
        assertThat(history.get(0).get("runningBalance").decimalValue()).isEqualByComparingTo("155.00");

        assertThat(history.get(1).get("date").asText()).isEqualTo("2026-08-05");
        assertThat(history.get(1).get("type").asText()).isEqualTo("PAYMENT");
        assertThat(history.get(1).get("direction").asText()).isEqualTo("CREDIT");
        assertThat(history.get(1).get("description").asText()).isEqualTo("bank transfer");
        assertThat(history.get(1).get("runningBalance").decimalValue()).isEqualByComparingTo("55.00");

        assertThat(history.get(2).get("date").asText()).isEqualTo("2026-08-10");
        assertThat(history.get(2).get("type").asText()).isEqualTo("REFUND");
        assertThat(history.get(2).get("direction").asText()).isEqualTo("CREDIT");
        assertThat(history.get(2).get("description").asText()).isEqualTo("Damaged cones");
        assertThat(history.get(2).get("runningBalance").decimalValue()).isEqualByComparingTo("35.00");

        // The ledger must land exactly on the independently computed balance.
        assertThat(history.get(history.size() - 1).get("runningBalance").decimalValue())
                .isEqualByComparingTo(get("/api/suppliers/" + supplierId + "/balance").get("balance").decimalValue());
    }

    @Test
    void yarnTypeTotalsSumQuantityAndCostPerType() throws Exception {
        long secondYarnType = post("/api/yarn-types", """
                {"name":"Aaa Silk %s","defaultUnit":"meters"}
                """.formatted(System.nanoTime()), 201).get("id").asLong();

        // Two purchases of the first yarn type, one of the second.
        post("/api/purchases", purchaseJson(10, "12.50", 30, "2026-08-01"), 201);
        post("/api/purchases", purchaseJson(4, "5", 0, "2026-08-05"), 201);
        post("/api/purchases", """
                {"supplierId":%d,"yarnTypeId":%d,"quantity":7.5,"unitPrice":2,"purchaseDate":"2026-08-07"}
                """.formatted(supplierId, secondYarnType), 201);

        JsonNode totals = get("/api/suppliers/" + supplierId + "/yarn-totals");
        assertThat(totals.size()).isEqualTo(2);

        // Ordered by yarn type name, so "Aaa Silk" comes first.
        JsonNode silk = totals.get(0);
        assertThat(silk.get("yarnTypeId").asLong()).isEqualTo(secondYarnType);
        assertThat(silk.get("defaultUnit").asText()).isEqualTo("meters");
        assertThat(silk.get("totalQuantity").decimalValue()).isEqualByComparingTo("7.5");
        assertThat(silk.get("totalCost").decimalValue()).isEqualByComparingTo("15.00");
        assertThat(silk.get("purchaseCount").asInt()).isEqualTo(1);

        JsonNode yarn = totals.get(1);
        assertThat(yarn.get("yarnTypeId").asLong()).isEqualTo(yarnTypeId);
        // quantity 10 + 4; cost (10*12.50+30) + (4*5)
        assertThat(yarn.get("totalQuantity").decimalValue()).isEqualByComparingTo("14");
        assertThat(yarn.get("totalCost").decimalValue()).isEqualByComparingTo("175.00");
        assertThat(yarn.get("purchaseCount").asInt()).isEqualTo(2);
    }

    @Test
    void yarnTypeTotalsCountPurchasesOnlyAndUnknownSuppliersAre404() throws Exception {
        // Payments and refunds must not leak into a purchase-quantity breakdown.
        post("/api/payments", """
                {"supplierId":%d,"amount":50,"paymentDate":"2026-08-05"}
                """.formatted(supplierId), 201);
        post("/api/refunds", """
                {"supplierId":%d,"amount":10,"refundDate":"2026-08-06"}
                """.formatted(supplierId), 201);

        assertThat(get("/api/suppliers/" + supplierId + "/yarn-totals").size()).isZero();
        assertThat(status("/api/suppliers/999999/yarn-totals")).isEqualTo(404);
    }

    @Test
    void historyIsEmptyForASupplierWithNoActivityAndUnknownSuppliersAre404() throws Exception {
        assertThat(get("/api/suppliers/" + supplierId + "/history").size()).isZero();
        assertThat(status("/api/suppliers/999999/history")).isEqualTo(404);
    }

    @Test
    void supplierWithOnlyRefundsCannotBeDeleted() throws Exception {
        long refundId = post("/api/refunds", """
                {"supplierId":%d,"amount":15,"refundDate":"2026-08-10"}
                """.formatted(supplierId), 201).get("id").asLong();

        HttpResponse<byte[]> blocked = send(mutating("/api/suppliers/" + supplierId).DELETE().build());
        assertThat(blocked.statusCode()).isEqualTo(409);
        assertThat(new String(blocked.body(), StandardCharsets.UTF_8))
                .contains("Cannot delete supplier with existing refunds");

        // Once the refund is gone the supplier can be removed.
        assertThat(delete("/api/refunds/" + refundId)).isEqualTo(204);
        assertThat(delete("/api/suppliers/" + supplierId)).isEqualTo(204);
    }

    private String purchaseJson(int quantity, String unitPrice, int transportFee, String date) {
        return """
                {"supplierId":%d,"yarnTypeId":%d,"quantity":%d,"unitPrice":%s,"transportFee":%d,"purchaseDate":"%s"}
                """.formatted(supplierId, yarnTypeId, quantity, unitPrice, transportFee, date);
    }

    private JsonNode post(String path, String json, int expectedStatus) throws Exception {
        HttpResponse<byte[]> response = send(mutating(path)
                .POST(HttpRequest.BodyPublishers.ofByteArray(json.getBytes(StandardCharsets.UTF_8)))
                .build());
        assertThat(response.statusCode())
                .as("POST %s -> %s", path, new String(response.body(), StandardCharsets.UTF_8))
                .isEqualTo(expectedStatus);
        return JSON.readTree(response.body());
    }

    private int postStatus(String path, String json) throws Exception {
        return send(mutating(path)
                .POST(HttpRequest.BodyPublishers.ofByteArray(json.getBytes(StandardCharsets.UTF_8)))
                .build()).statusCode();
    }

    private JsonNode put(String path, String json) throws Exception {
        HttpResponse<byte[]> response = send(mutating(path)
                .PUT(HttpRequest.BodyPublishers.ofByteArray(json.getBytes(StandardCharsets.UTF_8)))
                .build());
        assertThat(response.statusCode()).isEqualTo(200);
        return JSON.readTree(response.body());
    }

    private JsonNode get(String path) throws Exception {
        return JSON.readTree(send(request(path).GET().build()).body());
    }

    private int status(String path) throws Exception {
        return send(request(path).GET().build()).statusCode();
    }

    private int delete(String path) throws Exception {
        return send(mutating(path).DELETE().build()).statusCode();
    }

}
