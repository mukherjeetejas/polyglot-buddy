package com.wortweg.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Clock;
import java.util.Random;

@Configuration
public class TimeConfig {

    /** All time-dependent code uses this bean, so tests can replace it with a fixed/mutable clock. */
    @Bean
    public Clock clock() {
        return Clock.systemUTC();
    }

    /** Randomness for session building (shuffles, mode choice). Replaceable in tests. */
    @Bean
    public Random sessionRandom() {
        return new Random();
    }
}
