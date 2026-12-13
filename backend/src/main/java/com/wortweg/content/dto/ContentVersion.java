package com.wortweg.content.dto;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(name = "ContentVersion")
public record ContentVersion(String version, Counts counts) {

    public record Counts(int words, int exercises, int lessons) {
    }
}
