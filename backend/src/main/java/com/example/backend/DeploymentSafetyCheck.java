package com.example.backend;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationEnvironmentPreparedEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.core.env.ConfigurableEnvironment;

/**
 * Refuses to start with development defaults against a real database.
 *
 * <p>The development defaults are convenient but dangerous: Hibernate rewriting
 * the schema on startup, and an open SQL console. They are corrected by the prod
 * profile, but relying on that fails open -- run the jar without
 * {@code SPRING_PROFILES_ACTIVE}, or lose the variable on a hosting platform,
 * and the app would quietly come up in the dangerous configuration.
 *
 * <p>This runs on {@link ApplicationEnvironmentPreparedEvent}: after all property
 * sources are resolved, but before the context refreshes -- so before Hibernate
 * could alter a single table.
 *
 * <p>An embedded H2 datasource is left alone entirely; that is development.
 */
public class DeploymentSafetyCheck implements ApplicationListener<ApplicationEnvironmentPreparedEvent> {

    private static final Logger log = LoggerFactory.getLogger(DeploymentSafetyCheck.class);
    private static final Set<String> SCHEMA_MUTATING = Set.of("update", "create", "create-drop");

    @Override
    public void onApplicationEvent(ApplicationEnvironmentPreparedEvent event) {
        ConfigurableEnvironment environment = event.getEnvironment();
        String url = environment.getProperty("spring.datasource.url", "");

        // No URL yet, or embedded H2: this is local development or a test.
        if (url.isBlank() || url.startsWith("jdbc:h2:")) {
            return;
        }

        List<String> problems = new ArrayList<>();

        String ddlAuto = environment.getProperty("spring.jpa.hibernate.ddl-auto", "none");
        if (SCHEMA_MUTATING.contains(ddlAuto)) {
            problems.add("spring.jpa.hibernate.ddl-auto=" + ddlAuto
                    + " would let Hibernate alter this database's schema on startup. "
                    + "Use 'validate' and manage the schema with migrations.");
        }

        if (Boolean.TRUE.equals(environment.getProperty("spring.h2.console.enabled", Boolean.class, false))) {
            problems.add("spring.h2.console.enabled=true exposes a SQL console. Set it to false.");
        }

        if (!problems.isEmpty()) {
            throw new IllegalStateException(String.format(
                    "Refusing to start against a non-embedded database (%s) with development settings:%n  - %s%n"
                            + "Set SPRING_PROFILES_ACTIVE=prod, or correct these properties individually.",
                    describe(url), String.join(System.lineSeparator() + "  - ", problems)));
        }

        // Not fatal: a LAN deployment behind no TLS is a legitimate choice, but it
        // should never be an accident.
        boolean secureCookie = Boolean.TRUE.equals(
                environment.getProperty("server.servlet.session.cookie.secure", Boolean.class, false));
        if (!secureCookie) {
            log.warn("Session cookie is not marked Secure while running against {}. "
                    + "Credentials and the session will travel in the clear unless this is a trusted "
                    + "network. Set COOKIE_SECURE=true once HTTPS is in front of the app.", describe(url));
        }
    }

    /** Strips anything after the host portion so credentials never reach the log. */
    private static String describe(String url) {
        int query = url.indexOf('?');
        return query > 0 ? url.substring(0, query) : url;
    }
}
