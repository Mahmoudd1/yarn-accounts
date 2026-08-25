package com.example.backend.auth;

/** Who is signed in. Carries no credential material. */
public record AuthenticatedUser(String username, String displayName) {
}
