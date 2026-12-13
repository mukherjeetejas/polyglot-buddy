package com.wortweg.security;

import com.wortweg.config.AppProperties;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Optional;

/** Issues and verifies HS256 JWTs with {@code sub = userId}. */
@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);

    private final SecretKey key;
    private final Duration ttl;
    private final Clock clock;

    public JwtService(AppProperties props, Clock clock) {
        AppProperties.Jwt jwt = props.jwt();
        if (jwt.usingDefaultSecret()) {
            log.warn("JWT_SECRET is not set: using the built-in development secret. "
                    + "Set JWT_SECRET to a long random string before deploying.");
        }
        this.key = deriveKey(jwt.effectiveSecret());
        this.ttl = Duration.ofDays(jwt.ttlDays());
        this.clock = clock;
    }

    /** HS256 needs at least 256 bits; shorter secrets are stretched with SHA-256. */
    private static SecretKey deriveKey(String secret) {
        byte[] bytes = secret.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) {
            log.warn("JWT_SECRET is shorter than 32 bytes; deriving a key with SHA-256. Use a longer secret.");
            try {
                bytes = MessageDigest.getInstance("SHA-256").digest(bytes);
            } catch (NoSuchAlgorithmException e) {
                throw new IllegalStateException(e);
            }
        }
        return Keys.hmacShaKeyFor(bytes);
    }

    public String issue(String userId) {
        Instant now = clock.instant();
        return Jwts.builder()
                .subject(userId)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(ttl)))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    /** @return the userId if the token is valid and not expired. */
    public Optional<String> verify(String token) {
        try {
            String sub = Jwts.parser()
                    .verifyWith(key)
                    .clock(() -> Date.from(clock.instant()))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload()
                    .getSubject();
            return Optional.ofNullable(sub).filter(s -> !s.isBlank());
        } catch (JwtException | IllegalArgumentException e) {
            log.debug("Rejected JWT: {}", e.getClass().getSimpleName());
            return Optional.empty();
        }
    }
}
