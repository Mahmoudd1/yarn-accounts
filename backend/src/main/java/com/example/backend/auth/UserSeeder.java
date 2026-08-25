package com.example.backend.auth;

import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Creates the configured logins on startup if they are missing.
 *
 * <p>Existing accounts are left alone, so a password changed later in the
 * database is not reset on the next restart. Passwords are hashed here and the
 * plaintext is never stored or logged.
 */
@Component
public class UserSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(UserSeeder.class);

    private final AppSecurityProperties properties;
    private final AppUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public UserSeeder(AppSecurityProperties properties,
            AppUserRepository userRepository,
            PasswordEncoder passwordEncoder) {
        this.properties = properties;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        for (AppSecurityProperties.SeedUser seed : properties.getUsers()) {
            if (seed.getUsername() == null || seed.getUsername().isBlank()) {
                continue;
            }
            String username = seed.getUsername().trim();

            if (userRepository.findByUsernameIgnoreCase(username).isEmpty()) {
                AppUser user = new AppUser();
                user.setUsername(username);
                user.setPasswordHash(passwordEncoder.encode(seed.getPassword()));
                user.setDisplayName(seed.getDisplayName() != null && !seed.getDisplayName().isBlank()
                        ? seed.getDisplayName().trim()
                        : username);
                user.setEnabled(true);
                userRepository.save(user);
                log.info("Created login '{}'", username);
            }

            warnIfPasswordEqualsUsername(username, seed.getPassword());
        }
    }

    /**
     * A password identical to the username is guessable by anyone who knows who
     * works here, so say so loudly on every boot rather than failing quietly.
     */
    private void warnIfPasswordEqualsUsername(String username, String password) {
        if (password != null && password.equalsIgnoreCase(username.toLowerCase(Locale.ROOT))) {
            log.warn("Login '{}' uses its username as its password. Set the {}_PASSWORD environment "
                    + "variable (or app.security.users[].password) to something private.",
                    username, username.toUpperCase(Locale.ROOT));
        }
    }
}
