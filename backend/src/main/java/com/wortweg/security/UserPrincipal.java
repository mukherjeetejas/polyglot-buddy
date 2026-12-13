package com.wortweg.security;

/**
 * The authenticated user, built from the JWT only. Every user-data query takes {@link #userId()}
 * from here, never from a request body.
 */
public record UserPrincipal(String userId) {
}
