package com.wortweg.common;

import java.time.Clock;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

/** Helpers for the "calendar day in the user's timezone" logic (02-architecture.md, "Time"). */
public final class UserTime {

    public static final String DEFAULT_TIMEZONE = "Asia/Kolkata";

    private UserTime() {
    }

    public static boolean isValidZone(String zone) {
        if (zone == null || zone.isBlank()) {
            return false;
        }
        try {
            ZoneId.of(zone);
            return true;
        } catch (DateTimeException e) {
            return false;
        }
    }

    public static ZoneId zoneOf(String zone) {
        return isValidZone(zone) ? ZoneId.of(zone) : ZoneId.of(DEFAULT_TIMEZONE);
    }

    public static LocalDate today(Clock clock, String zone) {
        return LocalDate.ofInstant(clock.instant(), zoneOf(zone));
    }

    public static LocalDate localDate(Instant instant, String zone) {
        return LocalDate.ofInstant(instant, zoneOf(zone));
    }
}
