package com.wortweg.security;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import com.wortweg.config.AppProperties;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;

/** Simple in-memory sliding-window limiter for {@code POST /auth/login}: N requests per minute per IP. */
@Component
public class LoginRateLimiter {

    private static final Duration WINDOW = Duration.ofMinutes(1);

    private final int limit;
    private final Clock clock;
    private final Cache<String, Deque<Instant>> hits = Caffeine.newBuilder()
            .expireAfterAccess(Duration.ofMinutes(5))
            .maximumSize(100_000)
            .build();

    public LoginRateLimiter(AppProperties props, Clock clock) {
        this.limit = props.rateLimit().loginPerMinute();
        this.clock = clock;
    }

    /** @return true if the request is allowed (and records it). */
    public boolean tryAcquire(String ip) {
        Instant now = clock.instant();
        Deque<Instant> q = hits.get(ip == null ? "unknown" : ip, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && !q.peekFirst().isAfter(now.minus(WINDOW))) {
                q.pollFirst();
            }
            if (q.size() >= limit) {
                return false;
            }
            q.addLast(now);
            return true;
        }
    }

    /** For tests. */
    public void reset() {
        hits.invalidateAll();
    }
}
