package com.wortweg.lesson;

import com.wortweg.common.UserTime;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

/** 06 §7: lesson unlocking. */
class UnlockPolicyTest {

    private static final LocalDate D = LocalDate.parse("2026-12-14");

    private static UnlockPolicy.ProgressInfo done(LocalDate on) {
        return new UnlockPolicy.ProgressInfo(LessonProgress.Status.COMPLETED, on);
    }

    @Test
    void freshUserHasOnlyDayOneAvailable() {
        List<UnlockPolicy.Station> s = UnlockPolicy.compute(100, Map.of(), D);
        assertThat(s).hasSize(100);
        assertThat(s.get(0).status()).isEqualTo(StationStatus.AVAILABLE);
        assertThat(s.subList(1, 100)).allMatch(x -> x.status() == StationStatus.LOCKED);
    }

    @Test
    void storedProgressWins() {
        Map<Integer, UnlockPolicy.ProgressInfo> p = Map.of(1, new UnlockPolicy.ProgressInfo(LessonProgress.Status.IN_PROGRESS, null));
        assertThat(UnlockPolicy.statusOf(1, p, D).status()).isEqualTo(StationStatus.IN_PROGRESS);
        assertThat(UnlockPolicy.statusOf(2, p, D).status()).isEqualTo(StationStatus.LOCKED);
    }

    @Test
    void completedTodayMeansNextUnlocksTomorrow() {
        Map<Integer, UnlockPolicy.ProgressInfo> p = Map.of(1, done(D));
        UnlockPolicy.Station s2 = UnlockPolicy.statusOf(2, p, D);
        assertThat(s2.status()).isEqualTo(StationStatus.UNLOCKS_TOMORROW);
        assertThat(s2.unlocksOn()).isEqualTo(D.plusDays(1));
        assertThat(UnlockPolicy.statusOf(1, p, D).status()).isEqualTo(StationStatus.COMPLETED);
        assertThat(UnlockPolicy.statusOf(3, p, D).status()).isEqualTo(StationStatus.LOCKED);
    }

    @Test
    void laterCalendarDayMakesNextAvailable() {
        Map<Integer, UnlockPolicy.ProgressInfo> p = Map.of(1, done(D));
        assertThat(UnlockPolicy.statusOf(2, p, D.plusDays(1)).status()).isEqualTo(StationStatus.AVAILABLE);
        assertThat(UnlockPolicy.statusOf(2, p, D.plusDays(5)).status()).isEqualTo(StationStatus.AVAILABLE);
    }

    @Test
    void onlyOneAvailableAndNotStartedAtATime() {
        Map<Integer, UnlockPolicy.ProgressInfo> p = new HashMap<>();
        for (int d = 1; d <= 5; d++) {
            p.put(d, done(D.minusDays(10 - d)));
        }
        List<UnlockPolicy.Station> s = UnlockPolicy.compute(100, p, D);
        assertThat(s.stream().filter(x -> x.status() == StationStatus.AVAILABLE).count()).isEqualTo(1);
        assertThat(s.get(5).status()).isEqualTo(StationStatus.AVAILABLE);
    }

    @Test
    void midnightBoundaryInKolkata() {
        // Day 1 completed at 23:50 IST on Dec 14 (18:20Z).
        Instant completed = Instant.parse("2026-12-14T18:20:00Z");
        LocalDate completedLocal = UserTime.localDate(completed, "Asia/Kolkata");
        assertThat(completedLocal).isEqualTo(D);
        Map<Integer, UnlockPolicy.ProgressInfo> p = Map.of(1, done(completedLocal));

        // 23:59 IST (18:29Z) → still the 14th → unlocks tomorrow
        LocalDate before = UserTime.today(Clock.fixed(Instant.parse("2026-12-14T18:29:00Z"), ZoneOffset.UTC), "Asia/Kolkata");
        assertThat(UnlockPolicy.statusOf(2, p, before).status()).isEqualTo(StationStatus.UNLOCKS_TOMORROW);

        // 00:01 IST (18:31Z) → the 15th → available, although in UTC it is still the 14th
        LocalDate after = UserTime.today(Clock.fixed(Instant.parse("2026-12-14T18:31:00Z"), ZoneOffset.UTC), "Asia/Kolkata");
        assertThat(after).isEqualTo(D.plusDays(1));
        assertThat(UnlockPolicy.statusOf(2, p, after).status()).isEqualTo(StationStatus.AVAILABLE);
        LocalDate utc = UserTime.today(Clock.fixed(Instant.parse("2026-12-14T18:31:00Z"), ZoneOffset.UTC), "UTC");
        assertThat(UnlockPolicy.statusOf(2, p, utc).status()).isEqualTo(StationStatus.UNLOCKS_TOMORROW);
    }
}
