package com.wortweg;

import com.fasterxml.jackson.databind.JsonNode;
import com.wortweg.content.ContentService;
import com.wortweg.content.Lesson;
import com.wortweg.content.Word;
import com.wortweg.support.Answers;
import com.wortweg.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** AC6: day 1 → complete → day 2 "unlocks tomorrow" → available after local midnight (Asia/Kolkata), fixed Clock. */
class LessonUnlockIT extends IntegrationTestBase {

    @Autowired
    ContentService content;

    private JsonNode station(String token, int day) throws Exception {
        return getOk("/lessons/track", token).get(day - 1);
    }

    /** Runs a lesson's steps with correct answers. */
    private void playLesson(String token, int day) throws Exception {
        Lesson lesson = content.lesson(day);
        for (String wordId : lesson.newWordIdsOrEmpty()) {
            Word w = content.word(wordId);
            JsonNode r = postOk("/vocab/answers", token, Map.of("wordId", wordId, "mode", "EN_TO_DE_TYPE",
                    "answer", w.germanTarget(), "responseMs", 1500, "lessonDay", day));
            assertThat(r.get("correct").asBoolean()).isTrue();
        }
        for (String exId : lesson.exerciseIdsOrEmpty()) {
            call(post("/exercises/" + exId + "/attempts"), token, Answers.correct(content.exercise(exId), day),
                    status().isCreated());
        }
        postOk("/lessons/" + day + "/steps/warmup", token, null);
        postOk("/lessons/" + day + "/steps/newWords", token, null);
        postOk("/lessons/" + day + "/steps/grammar", token, null);
        postOk("/lessons/" + day + "/steps/exercises", token, null);
    }

    @Test
    void dayOneToDayTwoAcrossKolkataMidnight() throws Exception {
        String token = register("track@example.com", "Asia/Kolkata"); // T0 = 11:30 IST, 14 Dec

        JsonNode track = getOk("/lessons/track", token);
        assertThat(track).hasSize(100);
        assertThat(track.get(0).get("status").asText()).isEqualTo("AVAILABLE");
        assertThat(track.get(1).get("status").asText()).isEqualTo("LOCKED");
        assertThat(getOk("/lessons/today", token).at("/station/day").asInt()).isEqualTo(1);
        assertThat(getOk("/lessons/today", token).at("/lesson/newWords")).hasSize(4);

        JsonNode locked = call(post("/lessons/2/start"), token, null, status().isConflict());
        assertThat(locked.get("error").asText()).isEqualTo("LESSON_LOCKED");
        JsonNode notStarted = call(post("/lessons/1/complete"), token, null, status().isConflict());
        assertThat(notStarted.get("error").asText()).isEqualTo("VALIDATION_FAILED");

        JsonNode run = postOk("/lessons/1/start", token, null);
        assertThat(run.get("status").asText()).isEqualTo("IN_PROGRESS");
        assertThat(run.at("/steps/warmup").asBoolean()).as("no words to warm up yet").isTrue();
        assertThat(run.at("/steps/newWords").asBoolean()).isFalse();
        assertThat(run.get("exerciseIds").toString()).isEqualTo("[\"rd-easy-01\",\"ls-easy-01\"]");
        assertThat(getOk("/vocab/progress?status=LEARNING", token)).as("start introduces new words").hasSize(4);
        assertThat(postOk("/lessons/1/start", token, null).get("status").asText()).as("idempotent").isEqualTo("IN_PROGRESS");

        JsonNode incomplete = call(post("/lessons/1/complete"), token, null, status().isConflict());
        assertThat(incomplete.get("error").asText()).isEqualTo("VALIDATION_FAILED");
        call(post("/lessons/1/steps/exercises"), token, Map.of(), status().isConflict());
        call(post("/lessons/1/steps/dance"), token, Map.of(), status().isBadRequest());

        playLesson(token, 1);
        JsonNode runAfter = getOk("/lessons/1/run", token);
        assertThat(runAfter.at("/exerciseScores/rd-easy-01").asInt()).isEqualTo(100);

        JsonNode done = postOk("/lessons/1/complete", token, null);
        assertThat(done.get("score").asInt()).isEqualTo(100);
        assertThat(done.get("xpEarned").asInt()).isEqualTo(50); // 30 + 100/5
        assertThat(done.get("streak").asInt()).isEqualTo(1);
        assertThat(done.get("nextDay").asInt()).isEqualTo(2);
        assertThat(done.get("nextUnlocksOn").asText()).isEqualTo("2026-12-15");
        assertThat(done.get("certificate").asBoolean()).isFalse();

        JsonNode s1 = station(token, 1);
        assertThat(s1.get("status").asText()).isEqualTo("COMPLETED");
        assertThat(s1.get("score").asInt()).isEqualTo(100);
        assertThat(s1.get("completedAt").asText()).isEqualTo("2026-12-14T06:00:00Z");
        JsonNode s2 = station(token, 2);
        assertThat(s2.get("status").asText()).isEqualTo("UNLOCKS_TOMORROW");
        assertThat(s2.get("unlocksOn").asText()).isEqualTo("2026-12-15");
        assertThat(getOk("/lessons/today", token).at("/station/day").asInt()).isEqualTo(2);
        assertThat(call(post("/lessons/2/start"), token, null, status().isConflict()).get("error").asText())
                .isEqualTo("LESSON_LOCKED");

        // replaying a completed lesson doesn't change its completion date or award XP again
        JsonNode replay = postOk("/lessons/1/complete", token, null);
        assertThat(replay.get("xpEarned").asInt()).isZero();
        assertThat(station(token, 2).get("unlocksOn").asText()).isEqualTo("2026-12-15");

        // 23:59 IST on the 14th: still locked
        clock.set(Instant.parse("2026-12-14T18:29:00Z"));
        assertThat(station(token, 2).get("status").asText()).isEqualTo("UNLOCKS_TOMORROW");
        // 00:01 IST on the 15th (still the 14th in UTC): available
        clock.set(Instant.parse("2026-12-14T18:31:00Z"));
        assertThat(station(token, 2).get("status").asText()).isEqualTo("AVAILABLE");
        assertThat(station(token, 3).get("status").asText()).isEqualTo("LOCKED");

        JsonNode run2 = postOk("/lessons/2/start", token, null);
        assertThat(run2.get("status").asText()).isEqualTo("IN_PROGRESS");
        assertThat(run2.get("warmupWordIds")).as("the four day-1 words are due again").hasSize(4);
        assertThat(run2.at("/steps/warmup").asBoolean()).isFalse();
        assertThat(getOk("/vocab/progress?level=EASY&status=LEARNING", token)).hasSize(8);

        playLesson(token, 2);
        JsonNode done2 = postOk("/lessons/2/complete", token, null);
        assertThat(done2.get("streak").asInt()).as("consecutive local days").isEqualTo(2);

        JsonNode overview = getOk("/stats/overview", token);
        assertThat(overview.get("lessonsCompleted").asInt()).isEqualTo(2);
        assertThat(overview.get("trackPercent").asInt()).isEqualTo(2);
        assertThat(overview.get("currentStreak").asInt()).isEqualTo(2);
    }

    @Test
    void reviewLessonResolvesAndFreezesWordsAndExercises() throws Exception {
        String token = register("review@example.com", "Asia/Kolkata");
        // Fake a finished track up to day 90 directly in lesson_progress (user data only).
        String userId = getOk("/me", token).get("id").asText();
        for (int d = 1; d <= 90; d++) {
            com.wortweg.lesson.LessonProgress p = new com.wortweg.lesson.LessonProgress();
            p.setUserId(userId);
            p.setDay(d);
            p.setStatus(com.wortweg.lesson.LessonProgress.Status.COMPLETED);
            p.setCompletedLocalDate("2026-12-01");
            p.setScore(80);
            mongo.save(p);
        }
        postOk("/vocab/introduce", token, Map.of("wordIds", java.util.List.of("w-easy-001", "w-easy-002", "w-easy-003")));
        for (int i = 0; i < 2; i++) {
            postOk("/vocab/answers", token, Map.of("wordId", "w-easy-002", "mode", "EN_TO_DE_TYPE", "answer", "x",
                    "responseMs", 1000));
        }
        call(post("/exercises/rd-easy-05/attempts"), token, Answers.wrongReading(content.exercise("rd-easy-05")),
                status().isCreated());

        assertThat(station(token, 91).get("status").asText()).isEqualTo("AVAILABLE");
        JsonNode run = postOk("/lessons/91/start", token, null);
        assertThat(run.get("reviewWordIds").get(0).asText()).as("weakest first").isEqualTo("w-easy-002");
        assertThat(run.get("reviewWordIds")).hasSize(3);
        assertThat(run.get("warmupWordIds")).isEqualTo(run.get("reviewWordIds"));
        assertThat(run.get("exerciseIds").toString()).isEqualTo("[\"rd-easy-05\",\"ls-hard-01\"]");
        assertThat(run.at("/steps/newWords").asBoolean()).isTrue();

        // frozen: later activity doesn't change the run
        call(post("/exercises/rd-easy-06/attempts"), token, Answers.wrongReading(content.exercise("rd-easy-06")),
                status().isCreated());
        assertThat(getOk("/lessons/91/run", token).get("exerciseIds")).isEqualTo(run.get("exerciseIds"));
        assertThat(postOk("/lessons/91/start", token, null).get("exerciseIds")).isEqualTo(run.get("exerciseIds"));
    }
}
