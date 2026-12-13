package com.wortweg.content;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

/** Content document {@code content_meta} (single row with id "seed"). */
@Document(collection = "content_meta")
public record ContentMeta(@Id String id, String version, String checksum, Instant seededAt, Counts counts) {

    public static final String ID = "seed";

    public record Counts(int words, int exercises, int lessons) {
    }
}
