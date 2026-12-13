package com.wortweg.user;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/** Access to {@code users}. Lookups are by the authenticated userId, or by email for login/registration only. */
@Repository
public class UserRepository {

    private final MongoTemplate mongo;

    public UserRepository(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    public Optional<User> findById(String userId) {
        return Optional.ofNullable(mongo.findById(userId, User.class));
    }

    /** Login and registration only. */
    public Optional<User> findByEmail(String normalizedEmail) {
        return Optional.ofNullable(mongo.findOne(Query.query(Criteria.where("email").is(normalizedEmail)), User.class));
    }

    public User insert(User user) {
        return mongo.insert(user);
    }

    public void updateSettings(String userId, Settings settings) {
        mongo.updateFirst(Query.query(Criteria.where("_id").is(userId)), Update.update("settings", settings), User.class);
    }
}
