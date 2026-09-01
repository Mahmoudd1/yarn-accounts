package com.example.backend;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Price and volume aggregates: totals per yarn type and supplier comparison. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(locations = "classpath:application-test.properties", properties = {
        "spring.datasource.url=jdbc:h2:mem:analysistest;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class AnalysisTests extends AuthenticatedApiTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private long cotton;
    private long cheapSupplier;
    private long pricySupplier;

    private String cheapName;
    private String pricyName;

    @BeforeEach
    void seedPurchaseHistory() throws Exception {
        // Yarn type names are unique and the in-memory database is shared across
        // the class, so each test needs its own fixtures.
        String unique = String.valueOf(System.nanoTime());
        cheapName = "Delta Fibres " + unique;
        pricyName = "Nile Yarns " + unique;

        cotton = post("/api/yarn-types", """
                {"name":"Cotton 30/1 %s","defaultUnit":"kg"}
                """.formatted(unique)).get("id").asLong();

        cheapSupplier = post("/api/suppliers", """
                {"name":"%s"}
                """.formatted(cheapName)).get("id").asLong();
        pricySupplier = post("/api/suppliers", """
                {"name":"%s"}
                """.formatted(pricyName)).get("id").asLong();

        // Delta: unit price 10, but 500 transport on 100 kg -> 15.00 per kg delivered.
        purchase(cheapSupplier, cotton, "100", "10", "500", "2026-08-01");
        // Nile: unit price 12, no transport -> 12.00 per kg delivered. The higher
        // sticker price is actually the better deal.
        purchase(pricySupplier, cotton, "100", "12", "0", "2026-08-02");
        purchase(pricySupplier, cotton, "50", "14", "0", "2026-08-20");
    }

    @Test
    void totalsPerYarnTypeCoverEverySupplier() throws Exception {
        JsonNode types = get("/api/analysis/yarn-types");
        JsonNode type = find(types, cotton);

        assertThat(type.get("purchaseCount").asInt()).isEqualTo(3);
        assertThat(type.get("supplierCount").asInt()).isEqualTo(2);
        // 100 + 100 + 50
        assertThat(type.get("totalQuantity").decimalValue()).isEqualByComparingTo("250");
        // (100*10+500) + (100*12) + (50*14) = 1500 + 1200 + 700
        assertThat(type.get("totalCost").decimalValue()).isEqualByComparingTo("3400.00");
        assertThat(type.get("minUnitPrice").decimalValue()).isEqualByComparingTo("10");
        assertThat(type.get("maxUnitPrice").decimalValue()).isEqualByComparingTo("14");
        assertThat(type.get("lastPurchaseDate").asText()).isEqualTo("2026-08-20");
    }

    @Test
    void theCheapestUnitPriceIsNotAutomaticallyTheBestSupplier() throws Exception {
        JsonNode type = find(get("/api/analysis/yarn-types"), cotton);
        JsonNode best = type.get("bestSupplier");

        // Delta has the lowest unit price (10 vs 12), but its transport makes each
        // delivered kilo cost 15. Ranking on unit price alone would pick wrongly.
        assertThat(best.get("supplierId").asLong()).isEqualTo(pricySupplier);
        assertThat(best.get("supplierName").asText()).isEqualTo(pricyName);
        assertThat(type.get("minUnitPrice").decimalValue()).isEqualByComparingTo("10");
    }

    @Test
    void suppliersAreRankedByWhatAUnitActuallyCosts() throws Exception {
        JsonNode suppliers = get("/api/analysis/yarn-types/" + cotton + "/suppliers");
        assertThat(suppliers.size()).isEqualTo(2);

        JsonNode nile = suppliers.get(0);
        assertThat(nile.get("supplierName").asText()).isEqualTo(pricyName);
        // (1200 + 700) / 150
        assertThat(nile.get("effectiveUnitCost").decimalValue()).isEqualByComparingTo("12.6667");
        // Weighted by quantity: (100*12 + 50*14) / 150, not the plain mean of 13.
        assertThat(nile.get("avgUnitPrice").decimalValue()).isEqualByComparingTo("12.6667");
        assertThat(nile.get("purchaseCount").asInt()).isEqualTo(2);
        assertThat(nile.get("lastUnitPrice").decimalValue()).isEqualByComparingTo("14");
        assertThat(nile.get("lastPurchaseDate").asText()).isEqualTo("2026-08-20");

        JsonNode delta = suppliers.get(1);
        assertThat(delta.get("supplierName").asText()).isEqualTo(cheapName);
        // 1500 / 100 -- transport included
        assertThat(delta.get("effectiveUnitCost").decimalValue()).isEqualByComparingTo("15.0000");
        // Excluding transport it looks cheaper, which is the trap.
        assertThat(delta.get("avgUnitPrice").decimalValue()).isEqualByComparingTo("10.0000");
    }

    @Test
    void aYarnTypeNobodyHasSoldReportsZerosAndNoBestSupplier() throws Exception {
        long unused = post("/api/yarn-types", """
                {"name":"Never Bought %s"}
                """.formatted(System.nanoTime())).get("id").asLong();

        JsonNode type = find(get("/api/analysis/yarn-types"), unused);
        assertThat(type.get("purchaseCount").asInt()).isZero();
        assertThat(type.get("supplierCount").asInt()).isZero();
        assertThat(type.get("totalQuantity").decimalValue()).isEqualByComparingTo("0");
        assertThat(type.get("bestSupplier").isNull()).isTrue();
        // No quantity means no per-unit figure to report, rather than a divide by zero.
        assertThat(type.get("effectiveUnitCost").isNull()).isTrue();
    }

    @Test
    void anUnknownYarnTypeIs404() throws Exception {
        assertThat(send(request("/api/analysis/yarn-types/999999/suppliers").GET().build()).statusCode())
                .isEqualTo(404);
    }

    private void purchase(long supplierId, long yarnTypeId, String quantity, String unitPrice,
            String transportFee, String date) throws Exception {
        post("/api/purchases", """
                {"supplierId":%d,"yarnTypeId":%d,"quantity":%s,"unitPrice":%s,"transportFee":%s,"purchaseDate":"%s"}
                """.formatted(supplierId, yarnTypeId, quantity, unitPrice, transportFee, date));
    }

    private JsonNode find(JsonNode rows, long yarnTypeId) {
        for (JsonNode row : rows) {
            if (row.get("yarnTypeId").asLong() == yarnTypeId) {
                return row;
            }
        }
        throw new AssertionError("yarn type " + yarnTypeId + " not in the analysis");
    }

    private JsonNode post(String path, String json) throws Exception {
        HttpResponse<byte[]> response = send(mutating(path)
                .POST(HttpRequest.BodyPublishers.ofByteArray(json.getBytes(StandardCharsets.UTF_8)))
                .build());
        assertThat(response.statusCode())
                .as("POST %s -> %s", path, new String(response.body(), StandardCharsets.UTF_8))
                .isEqualTo(201);
        return JSON.readTree(response.body());
    }

    private JsonNode get(String path) throws Exception {
        return JSON.readTree(send(request(path).GET().build()).body());
    }
}
