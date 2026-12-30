package com.wortweg.explain;

import org.bson.Document;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

/**
 * Shared explanation cache ({@code ai_explanations}, 09 §4). Keyed by a hash of prompt version, content item,
 * content fingerprint and the normalized answer. Holds no user id: one explanation serves every learner who
 * gave the same wrong answer.
 */
@Component
public class ExplanationCache {

    public static final String COLLECTION = "ai_explanations";

    private final MongoTemplate mongo;
    private final Clock clock;

    public ExplanationCache(MongoTemplate mongo, Clock clock) {
        this.mongo = mongo;
        this.clock = clock;
    }

    public boolean contains(String key) {
        return mongo.exists(Query.query(Criteria.where("_id").is(key)), COLLECTION);
    }

    public Optional<ExplainDtos.Explanation> find(String key) {
        Document d = mongo.findAndModify(Query.query(Criteria.where("_id").is(key)), new Update().inc("hits", 1),
                Document.class, COLLECTION);
        if (d == null || !(d.get("explanation") instanceof Document e)) {
            return Optional.empty();
        }
        List<ExplainDtos.Example> examples = e.getList("examples", Document.class, List.of()).stream()
                .map(x -> new ExplainDtos.Example(x.getString("de"), x.getString("en")))
                .toList();
        return Optional.of(new ExplainDtos.Explanation(e.getString("summary"), e.getString("rule"), examples,
                e.getString("tip")));
    }

    public void save(String key, ExplainService.Subject s, ExplainDtos.Explanation e, String model) {
        Document explanation = new Document("summary", e.summary())
                .append("rule", e.rule())
                .append("examples", e.examples().stream()
                        .map(x -> new Document("de", x.de()).append("en", x.en())).toList())
                .append("tip", e.tip());
        Document doc = new Document("_id", key)
                .append("kind", s.kind().name())
                .append("ref", s.ref())
                .append("answer", s.answerNorm())
                .append("promptVersion", ExplainService.PROMPT_VERSION)
                .append("model", model)
                .append("explanation", explanation)
                .append("hits", 0)
                .append("createdAt", Instant.now(clock));
        try {
            mongo.insert(doc, COLLECTION);
        } catch (DuplicateKeyException ignored) {
            // A concurrent request stored the same explanation first.
        }
    }
}
