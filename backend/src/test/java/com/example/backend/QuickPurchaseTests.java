package com.example.backend;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Covers the quick-add endpoint, including its all-or-nothing transaction. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(locations = "classpath:application-test.properties", properties = {
        "spring.datasource.url=jdbc:h2:mem:quickpurchasetest;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class QuickPurchaseTests extends AuthenticatedApiTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Test
    void createsSupplierYarnTypePurchaseAndPaymentInOneCall() throws Exception {
        JsonNode result = quickAdd("""
                {"supplierName":"Nile Yarns","yarnTypeName":"Cotton 30/1","purchaseDate":"2026-08-01",
                 "quantity":10,"unitPrice":12.50,"transportFee":30,"amountPaid":100}
                """, 201);

        assertThat(result.get("supplierCreated").asBoolean()).isTrue();
        assertThat(result.get("yarnTypeCreated").asBoolean()).isTrue();
        assertThat(result.get("paymentCreated").asBoolean()).isTrue();

        JsonNode purchase = result.get("purchase");
        assertThat(purchase.get("supplierName").asText()).isEqualTo("Nile Yarns");
        assertThat(purchase.get("yarnTypeName").asText()).isEqualTo("Cotton 30/1");
        // 10 * 12.50 + 30
        assertThat(purchase.get("totalCost").decimalValue()).isEqualByComparingTo("155.00");

        JsonNode balance = result.get("balance");
        assertThat(balance.get("totalPurchases").decimalValue()).isEqualByComparingTo("155.00");
        assertThat(balance.get("totalPaid").decimalValue()).isEqualByComparingTo("100.00");
        assertThat(balance.get("balance").decimalValue()).isEqualByComparingTo("55.00");
    }

    @Test
    void reusesExistingSupplierAndYarnTypeMatchedCaseInsensitively() throws Exception {
        quickAdd("""
                {"supplierName":"Delta Fibres","yarnTypeName":"Acrylic 20/2","purchaseDate":"2026-08-01",
                 "quantity":1,"unitPrice":10}
                """, 201);

        JsonNode second = quickAdd("""
                {"supplierName":"  dElTa FiBrEs  ","yarnTypeName":"acrylic 20/2","purchaseDate":"2026-08-02",
                 "quantity":2,"unitPrice":10}
                """, 201);

        assertThat(second.get("supplierCreated").asBoolean()).isFalse();
        assertThat(second.get("yarnTypeCreated").asBoolean()).isFalse();
        // Name keeps its original casing rather than being overwritten by the new spelling.
        assertThat(second.get("purchase").get("supplierName").asText()).isEqualTo("Delta Fibres");
        assertThat(second.get("balance").get("totalPurchases").decimalValue()).isEqualByComparingTo("30.00");
    }

    @Test
    void omittedTransportFeeAndAmountPaidDefaultToZeroAndSkipThePayment() throws Exception {
        JsonNode result = quickAdd("""
                {"supplierName":"No Extras Co","yarnTypeName":"Wool 10","purchaseDate":"2026-08-03",
                 "quantity":4,"unitPrice":2.5}
                """, 201);

        assertThat(result.get("paymentCreated").asBoolean()).isFalse();
        assertThat(result.get("purchase").get("transportFee").decimalValue()).isEqualByComparingTo("0");
        assertThat(result.get("purchase").get("totalCost").decimalValue()).isEqualByComparingTo("10.00");
        assertThat(result.get("balance").get("totalPaid").decimalValue()).isEqualByComparingTo("0.00");
        assertThat(result.get("balance").get("balance").decimalValue()).isEqualByComparingTo("10.00");
    }

    @Test
    void rejectsInvalidInputWithoutCreatingAnything() throws Exception {
        int suppliersBefore = count("/api/suppliers");
        int yarnTypesBefore = count("/api/yarn-types");

        // Quantity must be > 0; the supplier name is new and must not be created.
        post("/api/purchases/quick", """
                {"supplierName":"Ghost Supplier","yarnTypeName":"Ghost Yarn","purchaseDate":"2026-08-04",
                 "quantity":0,"unitPrice":5}
                """, 400);

        assertThat(count("/api/suppliers")).isEqualTo(suppliersBefore);
        assertThat(count("/api/yarn-types")).isEqualTo(yarnTypesBefore);
        assertThat(bodyOf("/api/suppliers")).doesNotContain("Ghost Supplier");
        assertThat(bodyOf("/api/yarn-types")).doesNotContain("Ghost Yarn");
    }

    @Test
    void rollsBackTheSupplierAndYarnTypeWhenAlaterStepFails() throws Exception {
        int suppliersBefore = count("/api/suppliers");
        int yarnTypesBefore = count("/api/yarn-types");
        int purchasesBefore = count("/api/purchases");

        // The supplier and yarn type insert fine, then the purchase insert fails:
        // a yarn type name longer than the column blows up on flush.
        String tooLongName = "ط".repeat(300);
        HttpResponse<byte[]> response = post("/api/purchases/quick", """
                {"supplierName":"Rollback Supplier","yarnTypeName":"%s","purchaseDate":"2026-08-05",
                 "quantity":5,"unitPrice":5,"amountPaid":25}
                """.formatted(tooLongName), null);

        assertThat(response.statusCode()).isGreaterThanOrEqualTo(400);

        // Nothing from the failed call may survive.
        assertThat(count("/api/suppliers")).isEqualTo(suppliersBefore);
        assertThat(count("/api/yarn-types")).isEqualTo(yarnTypesBefore);
        assertThat(count("/api/purchases")).isEqualTo(purchasesBefore);
        assertThat(bodyOf("/api/suppliers")).doesNotContain("Rollback Supplier");
        assertThat(bodyOf("/api/payments")).doesNotContain("25");
    }

    private JsonNode quickAdd(String json, int expectedStatus) throws Exception {
        HttpResponse<byte[]> response = post("/api/purchases/quick", json, expectedStatus);
        return JSON.readTree(response.body());
    }

    private HttpResponse<byte[]> post(String path, String json, Integer expectedStatus) throws Exception {
        HttpResponse<byte[]> response = send(mutating(path)
                .POST(HttpRequest.BodyPublishers.ofByteArray(json.getBytes(StandardCharsets.UTF_8)))
                .build());
        if (expectedStatus != null) {
            assertThat(response.statusCode())
                    .as("POST %s -> %s", path, new String(response.body(), StandardCharsets.UTF_8))
                    .isEqualTo(expectedStatus);
        }
        return response;
    }

    private int count(String path) throws Exception {
        return JSON.readTree(bodyOf(path)).size();
    }

    private String bodyOf(String path) throws Exception {
        return new String(send(request(path).GET().build()).body(), StandardCharsets.UTF_8);
    }
}
