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

/**
 * End-to-end proof that non-Latin free text survives the full round trip:
 * HTTP request bytes -> JSON binding -> JPA/H2 -> JSON response bytes.
 *
 * <p>Assertions are made on raw bytes rather than on decoded Strings, so a
 * charset mistake anywhere in the stack fails the test instead of being hidden
 * by a lenient decode on the way out.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(locations = "classpath:application-test.properties", properties = {
        "spring.datasource.url=jdbc:h2:mem:arabicencodingtest;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class ArabicTextEncodingTests extends AuthenticatedApiTest {

    private static final String SUPPLIER_NAME = "شركة الغزل المصرية";
    private static final String SUPPLIER_ADDRESS = "١٢ شارع الجمهورية، المحلة الكبرى";
    private static final String YARN_TYPE_NAME = "قطن ٣٠";
    // Yarn type names are unique, so each test creates its own.
    private static final String OTHER_YARN_TYPE_NAME = "صوف ٢٠";
    private static final String COLOR_OR_LOT = "أزرق داكن";
    private static final String PAYMENT_METHOD = "تحويل بنكي";
    private static final String NOTES = "ملاحظات على الطلب";

    /**
     * The JDK client (inherited from the base class) is used deliberately: it does
     * no charset negotiation of its own, so what is asserted here is exactly what
     * goes over the wire.
     */
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Test
    void supplierWithArabicNameSurvivesTheRoundTripByteForByte() throws Exception {
        JsonNode created = postJson("/api/suppliers", """
                {"name":"%s","address":"%s","notes":"%s"}
                """.formatted(SUPPLIER_NAME, SUPPLIER_ADDRESS, NOTES));

        assertThat(created.get("name").asText()).isEqualTo(SUPPLIER_NAME);
        long id = created.get("id").asLong();

        // Raw response bytes must carry the exact UTF-8 encoding of the name.
        HttpResponse<byte[]> fetched = getBytes("/api/suppliers/" + id);
        assertThat(fetched.statusCode()).isEqualTo(200);
        assertContainsUtf8(fetched.body(), SUPPLIER_NAME);
        assertContainsUtf8(fetched.body(), SUPPLIER_ADDRESS);
        assertContainsUtf8(fetched.body(), NOTES);

        JsonNode reread = JSON.readTree(fetched.body());
        assertThat(reread.get("name").asText()).isEqualTo(SUPPLIER_NAME);
        assertThat(reread.get("address").asText()).isEqualTo(SUPPLIER_ADDRESS);

        // Code-point equality: no normalisation, substitution or truncation.
        assertThat(reread.get("name").asText().codePoints().toArray())
                .isEqualTo(SUPPLIER_NAME.codePoints().toArray());

        // The collection endpoint must be just as clean.
        assertContainsUtf8(getBytes("/api/suppliers").body(), SUPPLIER_NAME);
    }

    @Test
    void yarnTypeWithArabicNameAndArabicIndicDigitsSurvivesTheRoundTrip() throws Exception {
        JsonNode created = postJson("/api/yarn-types", """
                {"name":"%s","defaultUnit":"كجم","notes":"%s"}
                """.formatted(YARN_TYPE_NAME, NOTES));

        assertThat(created.get("name").asText()).isEqualTo(YARN_TYPE_NAME);
        long id = created.get("id").asLong();

        HttpResponse<byte[]> fetched = getBytes("/api/yarn-types/" + id);
        assertContainsUtf8(fetched.body(), YARN_TYPE_NAME);
        assertContainsUtf8(fetched.body(), "كجم");

        JsonNode reread = JSON.readTree(fetched.body());
        assertThat(reread.get("name").asText().codePoints().toArray())
                .isEqualTo(YARN_TYPE_NAME.codePoints().toArray());
        assertThat(reread.get("defaultUnit").asText()).isEqualTo("كجم");

        assertContainsUtf8(getBytes("/api/yarn-types").body(), YARN_TYPE_NAME);
    }

    @Test
    void arabicFreeTextOnPurchasesAndPaymentsSurvivesTheRoundTrip() throws Exception {
        long supplierId = postJson("/api/suppliers", """
                {"name":"%s"}
                """.formatted(SUPPLIER_NAME)).get("id").asLong();
        long yarnTypeId = postJson("/api/yarn-types", """
                {"name":"%s"}
                """.formatted(OTHER_YARN_TYPE_NAME)).get("id").asLong();

        JsonNode purchase = postJson("/api/purchases", """
                {"supplierId":%d,"yarnTypeId":%d,"colorOrLot":"%s","quantity":10,"unitPrice":12.5,
                 "transportFee":30,"purchaseDate":"2026-08-01","notes":"%s"}
                """.formatted(supplierId, yarnTypeId, COLOR_OR_LOT, NOTES));
        assertThat(purchase.get("colorOrLot").asText()).isEqualTo(COLOR_OR_LOT);

        HttpResponse<byte[]> purchases = getBytes("/api/purchases");
        assertContainsUtf8(purchases.body(), COLOR_OR_LOT);
        // Names reached this DTO through a JPA relation, not straight from the request body.
        assertContainsUtf8(purchases.body(), SUPPLIER_NAME);
        assertContainsUtf8(purchases.body(), OTHER_YARN_TYPE_NAME);

        JsonNode payment = postJson("/api/payments", """
                {"supplierId":%d,"amount":100,"paymentDate":"2026-08-05","method":"%s","notes":"%s"}
                """.formatted(supplierId, PAYMENT_METHOD, NOTES));
        assertThat(payment.get("method").asText()).isEqualTo(PAYMENT_METHOD);

        HttpResponse<byte[]> payments = getBytes("/api/payments");
        assertContainsUtf8(payments.body(), PAYMENT_METHOD);
        assertContainsUtf8(payments.body(), NOTES);
    }

    @Test
    void arabicNameIsNotRejectedByValidationAndIsNotTreatedAsBlank() throws Exception {
        // @NotBlank must accept a name made only of Arabic letters and Arabic-Indic digits.
        HttpResponse<byte[]> response = post("/api/yarn-types", """
                {"name":"%s"}
                """.formatted("حرير ٤٠"));
        assertThat(response.statusCode()).isEqualTo(201);
        assertContainsUtf8(response.body(), "حرير ٤٠");
    }

    private JsonNode postJson(String path, String json) throws Exception {
        HttpResponse<byte[]> response = post(path, json);
        assertThat(response.statusCode())
                .as("POST %s -> %s", path, new String(response.body(), StandardCharsets.UTF_8))
                .isEqualTo(201);
        return JSON.readTree(response.body());
    }

    /** Sends the body as explicit UTF-8 bytes so the request side is pinned too. */
    private HttpResponse<byte[]> post(String path, String json) throws Exception {
        return send(mutating(path)
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofByteArray(json.getBytes(StandardCharsets.UTF_8)))
                .build());
    }

    private HttpResponse<byte[]> getBytes(String path) throws Exception {
        return send(request(path).GET().build());
    }

    private static void assertContainsUtf8(byte[] body, String expected) {
        assertThat(body).isNotNull();
        byte[] needle = expected.getBytes(StandardCharsets.UTF_8);
        assertThat(indexOf(body, needle))
                .as("raw response bytes should contain the UTF-8 encoding of \"%s\", but were: %s",
                        expected, new String(body, StandardCharsets.UTF_8))
                .isGreaterThanOrEqualTo(0);
    }

    private static int indexOf(byte[] haystack, byte[] needle) {
        outer:
        for (int i = 0; i <= haystack.length - needle.length; i++) {
            for (int j = 0; j < needle.length; j++) {
                if (haystack[i + j] != needle[j]) {
                    continue outer;
                }
            }
            return i;
        }
        return -1;
    }
}
