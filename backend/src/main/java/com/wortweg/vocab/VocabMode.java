package com.wortweg.vocab;

public enum VocabMode {
    DE_TO_EN_CHOICE, EN_TO_DE_TYPE, LISTEN_TYPE, ARTICLE;

    public boolean isTyping() {
        return this == EN_TO_DE_TYPE || this == LISTEN_TYPE;
    }
}
