package com.wortweg.lesson;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Lesson unlocking (06 §7). Pure: "today" is the user's local date.
 * <ul>
 *   <li>Stored progress → IN_PROGRESS / COMPLETED.</li>
 *   <li>Day 1 → AVAILABLE.</li>
 *   <li>Previous day COMPLETED: today &gt; its completedLocalDate → AVAILABLE, else UNLOCKS_TOMORROW
 *       ({@code unlocksOn = completedLocalDate + 1}).</li>
 *   <li>Else LOCKED.</li>
 * </ul>
 */
public final class UnlockPolicy {

    public record ProgressInfo(LessonProgress.Status status, LocalDate completedLocalDate) {
    }

    public record Station(int day, StationStatus status, LocalDate unlocksOn) {
        public boolean startable() {
            return status == StationStatus.AVAILABLE || status == StationStatus.IN_PROGRESS
                    || status == StationStatus.COMPLETED;
        }
    }

    private UnlockPolicy() {
    }

    public static List<Station> compute(int totalDays, Map<Integer, ProgressInfo> progress, LocalDate today) {
        List<Station> out = new ArrayList<>(totalDays);
        for (int d = 1; d <= totalDays; d++) {
            out.add(statusOf(d, progress, today));
        }
        return out;
    }

    public static Station statusOf(int day, Map<Integer, ProgressInfo> progress, LocalDate today) {
        ProgressInfo own = progress.get(day);
        if (own != null && own.status() != null) {
            return new Station(day, own.status() == LessonProgress.Status.COMPLETED
                    ? StationStatus.COMPLETED : StationStatus.IN_PROGRESS, null);
        }
        if (day == 1) {
            return new Station(day, StationStatus.AVAILABLE, null);
        }
        ProgressInfo prev = progress.get(day - 1);
        if (prev != null && prev.status() == LessonProgress.Status.COMPLETED && prev.completedLocalDate() != null) {
            if (today.isAfter(prev.completedLocalDate())) {
                return new Station(day, StationStatus.AVAILABLE, null);
            }
            return new Station(day, StationStatus.UNLOCKS_TOMORROW, prev.completedLocalDate().plusDays(1));
        }
        return new Station(day, StationStatus.LOCKED, null);
    }
}
