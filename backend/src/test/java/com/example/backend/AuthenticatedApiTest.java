package com.example.backend;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.boot.test.web.server.LocalServerPort;

/**
 * Base for tests that call the API as a signed-in user.
 *
 * <p>The API requires authentication, so these tests log in for real rather than
 * disabling security -- every request they make also exercises the session and
 * CSRF handling. A {@code @BeforeEach} here runs before the subclass's own.
 */
public abstract class AuthenticatedApiTest {

    /** Seeded by UserSeeder from src/test/resources/application-test.properties. */
    protected static final String TEST_USER = "alpha";
    protected static final String TEST_PASSWORD = "shared-test-password";

    protected final CookieManager cookies = new CookieManager();
    protected final HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();

    @LocalServerPort
    protected int port;

    @BeforeEach
    void signIn() throws Exception {
        // Any request seeds the CSRF cookie; /api/auth/me is open and answers 401 when signed out.
        send(request("/api/auth/me").GET().build());

        HttpResponse<byte[]> response = send(mutating("/api/auth/login")
                .POST(HttpRequest.BodyPublishers.ofByteArray(
                        ("{\"username\":\"" + TEST_USER + "\",\"password\":\"" + TEST_PASSWORD + "\"}")
                                .getBytes(StandardCharsets.UTF_8)))
                .build());

        assertThat(response.statusCode())
                .as("sign in as %s -> %s", TEST_USER, new String(response.body(), StandardCharsets.UTF_8))
                .isEqualTo(200);
    }

    protected HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
    }

    /** A request builder carrying JSON content type and the CSRF token. */
    protected HttpRequest.Builder mutating(String path) {
        return request(path)
                .header("Content-Type", "application/json")
                .header("X-XSRF-TOKEN", csrfToken());
    }

    protected HttpResponse<byte[]> send(HttpRequest request) throws Exception {
        return http.send(request, HttpResponse.BodyHandlers.ofByteArray());
    }

    protected String csrfToken() {
        return cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> "XSRF-TOKEN".equals(cookie.getName()))
                .map(HttpCookie::getValue)
                .findFirst()
                .orElse("");
    }
}
