package com.wortweg.stats;

import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

/** 06 §6: streaks, computed on the user's local date. */
class StreakServiceTest {

    private static final LocalDate D = LocalDate.parse("2026-12-14");

    @Test
    void sameDayNoChange() {
        var s = new StreakService.StreakState(4, 7, D);
        assertThat(StreakService.onXpAction(s, D)).isEqualTo(s);
    }

    @Test
    void consecutiveDayIncrements() {
        var s = StreakService.onXpAction(new StreakService.StreakState(4, 4, D.minusDays(1)), D);
        assertThat(s.current()).isEqualTo(5);
        assertThat(s.longest()).isEqualTo(5);
        assertThat(s.lastActive()).isEqualTo(D);
    }

    @Test
    void gapResetsToOneKeepsLongest() {
        var s = StreakService.onXpAction(new StreakService.StreakState(4, 9, D.minusDays(2)), D);
        assertThat(s.current()).isEqualTo(1);
        assertThat(s.longest()).isEqualTo(9);
        assertThat(StreakService.onXpAction(StreakService.StreakState.empty(), D).current()).isEqualTo(1);
    }

    @Test
    void sameInstantIsDifferentDayInDifferentTimezones() {
        // 2026-12-14T20:00Z is the 15th in Kolkata (01:30) but still the 14th in New York (15:00).
        Instant at = Instant.parse("2026-12-14T20:00:00Z");
        var state = new StreakService.StreakState(3, 3, LocalDate.parse("2026-12-14"));
        assertThat(StreakService.onXpAction(state, at, "Asia/Kolkata").current()).isEqualTo(4);
        assertThat(StreakService.onXpAction(state, at, "America/New_York").current()).isEqualTo(3);
        // Auckland is already on the 15th, 09:00
        assertThat(StreakService.onXpAction(state, at, "Pacific/Auckland").lastActive())
                .isEqualTo(LocalDate.parse("2026-12-15"));
    }

    @Test
    void displayStreakIsZeroOnceBroken() {
        var s = new StreakService.StreakState(5, 5, D.minusDays(1));
        assertThat(StreakService.displayStreak(s, D)).isEqualTo(5);
        assertThat(StreakService.displayStreak(s, D.plusDays(1))).isZero();
        assertThat(StreakService.displayStreak(StreakService.StreakState.empty(), D)).isZero();
    }
}
