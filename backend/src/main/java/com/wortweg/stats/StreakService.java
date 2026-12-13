package com.wortweg.stats;

import com.wortweg.common.UserTime;

import java.time.Instant;
import java.time.LocalDate;

/** Daily streak rules (06 §6). Pure: "today" is the user's local date. */
public final class StreakService {

    public record StreakState(int current, int longest, LocalDate lastActive) {
        public static StreakState empty() {
            return new StreakState(0, 0, null);
        }
    }

    private StreakService() {
    }

    /**
     * On any XP-earning action: lastActive == today → no change; lastActive == today−1 → +1; otherwise 1.
     */
    public static StreakState onXpAction(StreakState s, LocalDate today) {
        LocalDate last = s.lastActive();
        int current;
        if (last != null && last.equals(today)) {
            return s;
        } else if (last != null && last.equals(today.minusDays(1))) {
            current = s.current() + 1;
        } else if (last != null && last.isAfter(today)) {
            // Timezone moved backwards (e.g. user changed tz): keep the streak, don't double count.
            return s;
        } else {
            current = 1;
        }
        return new StreakState(current, Math.max(s.longest(), current), today);
    }

    public static StreakState onXpAction(StreakState s, Instant at, String timezone) {
        return onXpAction(s, UserTime.localDate(at, timezone));
    }

    /** The streak to show: it is broken (0) if the last active day is before yesterday. */
    public static int displayStreak(StreakState s, LocalDate today) {
        if (s.lastActive() == null) {
            return 0;
        }
        return s.lastActive().isBefore(today.minusDays(1)) ? 0 : s.current();
    }
}
