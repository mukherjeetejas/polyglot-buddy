package com.wortweg.content;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.List;

/** Content document {@code words}. Seed {@code id} is stored as {@code _id}. Read-only at runtime. */
@Document(collection = "words")
public record Word(
        @Id String id,
        Level level,
        String theme,
        String lemma,
        String article,
        String partOfSpeech,
        String plural,
        List<String> forms,
        String translation,
        List<String> altTranslations,
        String ipa,
        String pronunciationHint,
        String exampleDe,
        String exampleEn,
        int introducedOnDay) {

    public boolean isNoun() {
        return "NOUN".equals(partOfSpeech) && article != null && !article.isBlank();
    }

    /** The German target for typing modes: "article lemma" for nouns, else the lemma. */
    public String germanTarget() {
        return isNoun() ? article + " " + lemma : lemma;
    }

    public List<String> formsOrEmpty() {
        return forms == null ? List.of() : forms;
    }

    public List<String> altTranslationsOrEmpty() {
        return altTranslations == null ? List.of() : altTranslations;
    }
}
