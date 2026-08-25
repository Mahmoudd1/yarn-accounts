package com.example.backend;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.backend.auth.AppUser;
import com.example.backend.auth.AppUserRepository;
import java.net.CookieManager;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;

/**
 * The login itself: who gets in, what a rejection reveals, and what an
 * unauthenticated caller can reach.
 *
 * <p>This one does not extend {@link AuthenticatedApiTest} -- it needs to drive
 * the signed-out state itself.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestPropertySource(locations = "classpath:application-test.properties", properties = {
        "spring.datasource.url=jdbc:h2:mem:authtest;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class AuthenticationTests {

    @LocalServerPort
    private int port;

    @Autowired
    private AppUserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void theThreeConfiguredLoginsAreSeeded() {
        List<String> usernames = userRepository.findAll().stream().map(AppUser::getUsername).sorted().toList();
        assertThat(usernames).containsExactly("alpha", "bravo", "charlie");
    }

    @Test
    void passwordsAreStoredAsBcryptHashesNotPlaintext() {
        AppUser user = userRepository.findByUsernameIgnoreCase("alpha").orElseThrow();

        assertThat(user.getPasswordHash()).isNotEqualTo("shared-test-password");
        // BCrypt hashes are self-describing: algorithm, cost, then salt+digest.
        assertThat(user.getPasswordHash()).matches("^\\$2[aby]\\$\\d{2}\\$.{53}$");
        assertThat(passwordEncoder.matches("shared-test-password", user.getPasswordHash())).isTrue();
        assertThat(passwordEncoder.matches("wrong", user.getPasswordHash())).isFalse();
    }

    @Test
    void eachAccountGetsItsOwnSaltSoIdenticalPasswordsHashDifferently() {
        // All three fixtures share one password, yet no two hashes may match --
        // that is exactly what a per-password salt buys.
        List<String> hashes = userRepository.findAll().stream().map(AppUser::getPasswordHash).toList();
        assertThat(hashes).doesNotHaveDuplicates();
    }

    @Test
    void businessEndpointsRejectAnonymousCallers() throws Exception {
        Session session = new Session();

        for (String path : List.of("/api/suppliers", "/api/purchases", "/api/payments",
                "/api/refunds", "/api/yarn-types")) {
            assertThat(session.get(path).statusCode()).as("anonymous GET %s", path).isEqualTo(401);
        }
    }

    @Test
    void healthAndLoginStayOpen() throws Exception {
        Session session = new Session();
        assertThat(session.get("/api/health").statusCode()).isEqualTo(200);
        // Open, but reports that nobody is signed in.
        assertThat(session.get("/api/auth/me").statusCode()).isEqualTo(401);
    }

    @Test
    void wrongPasswordAndUnknownUserAreIndistinguishable() throws Exception {
        Session session = new Session();

        HttpResponse<byte[]> wrongPassword = session.login("alpha", "not-the-password");
        HttpResponse<byte[]> unknownUser = session.login("does-not-exist", "not-the-password");

        assertThat(wrongPassword.statusCode()).isEqualTo(401);
        assertThat(unknownUser.statusCode()).isEqualTo(401);
        // Same body: a caller must not be able to tell which usernames are real.
        assertThat(session.bodyOf(wrongPassword)).isEqualTo(session.bodyOf(unknownUser));
        assertThat(session.bodyOf(wrongPassword)).doesNotContain("alpha");
    }

    @Test
    void aFailedLoginGrantsNoAccess() throws Exception {
        Session session = new Session();
        session.login("alpha", "not-the-password");

        assertThat(session.get("/api/suppliers").statusCode()).isEqualTo(401);
    }

    @Test
    void signingInOpensTheApiAndLoggingOutClosesItAgain() throws Exception {
        Session session = new Session();

        assertThat(session.get("/api/suppliers").statusCode()).isEqualTo(401);

        HttpResponse<byte[]> login = session.login("bravo", "shared-test-password");
        assertThat(login.statusCode()).isEqualTo(200);
        assertThat(session.bodyOf(login)).contains("\"username\":\"bravo\"");
        // The response must never echo credential material back.
        assertThat(session.bodyOf(login)).doesNotContain("password").doesNotContain("$2");

        assertThat(session.get("/api/suppliers").statusCode()).isEqualTo(200);
        assertThat(session.bodyOf(session.get("/api/auth/me"))).contains("bravo");

        assertThat(session.post("/api/auth/logout", "").statusCode()).isEqualTo(204);
        assertThat(session.get("/api/suppliers").statusCode()).isEqualTo(401);
        assertThat(session.get("/api/auth/me").statusCode()).isEqualTo(401);
    }

    @Test
    void allThreeConfiguredUsersCanSignIn() throws Exception {
        for (String username : List.of("alpha", "bravo", "charlie")) {
            Session session = new Session();
            assertThat(session.login(username, "shared-test-password").statusCode())
                    .as("sign in as %s", username).isEqualTo(200);
            assertThat(session.get("/api/suppliers").statusCode()).isEqualTo(200);
        }
    }

    @Test
    void theFrontendShellLoadsWithoutSigningIn() throws Exception {
        Session session = new Session();

        // The login page is part of the packaged frontend, so the shell and its
        // assets must be reachable anonymously -- otherwise nobody can ever sign
        // in. Data endpoints stay locked (covered by the tests above).
        assertThat(session.get("/index.html").statusCode()).isIn(200, 404);
        assertThat(session.get("/assets/i18n/en.json").statusCode()).isIn(200, 404);

        // Whatever happens, an anonymous data request is never answered with the
        // HTML shell: that would turn a 401 into a misleading 200.
        HttpResponse<byte[]> locked = session.get("/api/suppliers");
        assertThat(locked.statusCode()).isEqualTo(401);
        assertThat(session.bodyOf(locked)).doesNotContain("<app-root>");

        HttpResponse<byte[]> missing = session.get("/api/definitely-not-a-route");
        assertThat(missing.statusCode()).isNotEqualTo(200);
        assertThat(session.bodyOf(missing)).doesNotContain("<app-root>");
    }

    @Test
    void aStateChangingRequestWithoutTheCsrfTokenIsRejected() throws Exception {
        Session session = new Session();
        session.login("alpha", "shared-test-password");

        // Signed in, but no X-XSRF-TOKEN header: a cross-site form post looks like this.
        HttpResponse<byte[]> withoutToken = session.send(HttpRequest
                .newBuilder(session.uri("/api/suppliers"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"name\":\"csrf probe\"}"))
                .build());
        assertThat(withoutToken.statusCode()).isEqualTo(403);

        assertThat(session.post("/api/suppliers", "{\"name\":\"with token\"}").statusCode()).isEqualTo(201);
    }

    /** A browser-like client: keeps cookies, echoes the CSRF token back. */
    private final class Session {
        private final CookieManager cookies = new CookieManager();
        private final HttpClient client = HttpClient.newBuilder().cookieHandler(cookies).build();

        HttpResponse<byte[]> login(String username, String password) throws Exception {
            get("/api/auth/me");
            return post("/api/auth/login",
                    "{\"username\":\"" + username + "\",\"password\":\"" + password + "\"}");
        }

        HttpResponse<byte[]> get(String path) throws Exception {
            return send(HttpRequest.newBuilder(uri(path)).GET().build());
        }

        HttpResponse<byte[]> post(String path, String json) throws Exception {
            return send(HttpRequest.newBuilder(uri(path))
                    .header("Content-Type", "application/json")
                    .header("X-XSRF-TOKEN", csrfToken())
                    .POST(HttpRequest.BodyPublishers.ofString(json, StandardCharsets.UTF_8))
                    .build());
        }

        HttpResponse<byte[]> send(HttpRequest request) throws Exception {
            return client.send(request, HttpResponse.BodyHandlers.ofByteArray());
        }

        String bodyOf(HttpResponse<byte[]> response) {
            return new String(response.body(), StandardCharsets.UTF_8);
        }

        String csrfToken() {
            return cookies.getCookieStore().getCookies().stream()
                    .filter(cookie -> "XSRF-TOKEN".equals(cookie.getName()))
                    .map(java.net.HttpCookie::getValue)
                    .findFirst()
                    .orElse("");
        }

        URI uri(String path) {
            return URI.create("http://localhost:" + port + path);
        }
    }
}
