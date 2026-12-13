package com.wortweg.common;

import com.wortweg.content.ContentControllerAccess;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class GermanTextTest {

    @Test
    void normalize() {
        assertThat(GermanText.normalize("  Guten   Morgen!  ")).isEqualTo("guten morgen");
        assertThat(GermanText.normalize("„Wie geht's?“")).isEqualTo("wie gehts");
        assertThat(GermanText.normalize("Straße; Größe: \"Ö\"")).isEqualTo("straße größe ö");
    }

    @Test
    void foldUmlauts() {
        assertThat(GermanText.foldUmlauts("schön straße müde ärger")).isEqualTo("schoen strasse muede aerger");
    }

    @Test
    void levenshtein() {
        assertThat(GermanText.levenshtein("gehen", "gehn")).isEqualTo(1);
        assertThat(GermanText.levenshtein("", "abc")).isEqualTo(3);
        assertThat(GermanText.levenshtein(List.of("a", "b", "c"), List.of("a", "c"))).isEqualTo(1);
    }

    @Test
    void etagMatching() {
        assertThat(ContentControllerAccess.matches("\"1.0.0\"", "\"1.0.0\"")).isTrue();
        assertThat(ContentControllerAccess.matches("W/\"1.0.0\", \"x\"", "\"1.0.0\"")).isTrue();
        assertThat(ContentControllerAccess.matches("*", "\"1.0.0\"")).isTrue();
        assertThat(ContentControllerAccess.matches("\"0.9.0\"", "\"1.0.0\"")).isFalse();
        assertThat(ContentControllerAccess.matches(null, "\"1.0.0\"")).isFalse();
    }
}
