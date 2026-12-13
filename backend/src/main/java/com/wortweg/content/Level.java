package com.wortweg.content;

/** Content level; maps to CEFR A1/A2/B1. */
public enum Level {
    EASY("A1"), MEDIUM("A2"), HARD("B1");

    private final String cefr;

    Level(String cefr) {
        this.cefr = cefr;
    }

    public String cefr() {
        return cefr;
    }
}
