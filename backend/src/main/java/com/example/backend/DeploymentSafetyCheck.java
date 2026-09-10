package com.example.backend;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationEnvironmentPreparedEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.core.env.ConfigurableEnvironment;

/**
 * Startup guard for the settings that data loss depends on.
 *
 * <p>Runs on {@link ApplicationEnvironmentPreparedEvent}: after all property
 * sources resolve, but before the context refreshes, so a misconfiguration stops
 * the app rather than surfacing as odd behaviour later.
 *
 * <p>An earlier version of this application fell back to a local file database
 * when {@code DATABASE_URL} was absent. A deployment missing that variable then
 * started up looking perfectly healthy while writing to container storage that
 * is destroyed on every redeploy. There is no fallback any more, and this check
 * turns the resulting failure into an explanation.
 */
public class DeploymentSafetyCheck implements ApplicationListener<ApplicationEnvironmentPreparedEvent> {

    private static final Logger log = LoggerFactory.getLogger(DeploymentSafetyCheck.class);

    @Override
    public void onApplicationEvent(ApplicationEnvironmentPreparedEvent event) {
        ConfigurableEnvironment environment = event.getEnvironment();
        String url = resolveDatasourceUrl(environment);

        if (url.isBlank()) {
            throw new IllegalStateException("""
                    No database configured. Set DATABASE_URL to a PostgreSQL JDBC URL, for example:
                      DATABASE_URL=jdbc:postgresql://localhost:5432/yarn
                      DATABASE_USERNAME=yarn
                      DATABASE_PASSWORD=...
                    Managed providers usually publish postgresql://user:pass@host/db, which is not a
                    JDBC URL: it needs the jdbc: prefix, with the credentials given separately.""");
        }

        if (!url.startsWith("jdbc:postgresql:")) {
            // H2 is test-only now, so anything else here is a configuration mistake
            // rather than a deliberate choice.
            throw new IllegalStateException(
                    "DATABASE_URL must be a PostgreSQL JDBC URL (jdbc:postgresql://...), but was: "
                            + describe(url));
        }

        boolean secureCookie = Boolean.TRUE.equals(
                environment.getProperty("server.servlet.session.cookie.secure", Boolean.class, false));
        if (!secureCookie) {
            // Not fatal: a trusted LAN without TLS is a legitimate choice, but it
            // should never be an accident.
            log.warn("Session cookie is not marked Secure. Credentials and the session will travel "
                    + "in the clear unless this is a trusted network. Set COOKIE_SECURE=true once "
                    + "HTTPS is in front of the app.");
        }
    }

    /**
     * Reads the datasource URL without letting an unresolved ${DATABASE_URL}
     * placeholder throw first: that raw exception is exactly the confusing
     * failure this check exists to replace.
     */
    private static String resolveDatasourceUrl(ConfigurableEnvironment environment) {
        try {
            return environment.getProperty("spring.datasource.url", "");
        } catch (RuntimeException unresolved) {
            return "";
        }
    }

    /** Trims anything after the host so credentials never reach the log. */
    private static String describe(String url) {
        int query = url.indexOf('?');
        return query > 0 ? url.substring(0, query) : url;
    }
}
