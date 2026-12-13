package com.wortweg.content.dto;

import com.wortweg.content.Level;
import com.wortweg.content.Word;
import io.swagger.v3.oas.annotations.media.Schema;

import java.util.List;

/** API {@code Word} (04-api-contract.md). Same as the document minus {@code forms}. */
@Schema(name = "Word")
public record WordView(
        String id,
        Level level,
        String theme,
        String lemma,
        @Schema(allowableValues = {"der", "die", "das"}, nullable = true) String article,
        String partOfSpeech,
        @Schema(nullable = true) String plural,
        String translation,
        List<String> altTranslations,
        String ipa,
        String pronunciationHint,
        String exampleDe,
        String exampleEn,
        int introducedOnDay) {

    public static WordView of(Word w) {
        return new WordView(w.id(), w.level(), w.theme(), w.lemma(), w.article(), w.partOfSpeech(), w.plural(),
                w.translation(), w.altTranslationsOrEmpty(), w.ipa(), w.pronunciationHint(), w.exampleDe(),
                w.exampleEn(), w.introducedOnDay());
    }
}
