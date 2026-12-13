package com.wortweg.support;

import de.flapdoodle.embed.mongo.commands.ServerAddress;
import de.flapdoodle.embed.mongo.distribution.Version;
import de.flapdoodle.embed.mongo.transitions.Mongod;
import de.flapdoodle.embed.mongo.transitions.RunningMongodProcess;
import de.flapdoodle.reverse.TransitionWalker;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.testcontainers.DockerClientFactory;
import org.testcontainers.containers.MongoDBContainer;

/**
 * Picks a MongoDB for integration tests, once per JVM:
 * <ol>
 *   <li>{@code TEST_MONGODB_URI} env/system property, if set (e.g. a local MongoDB; use a throwaway database name);</li>
 *   <li>Testcontainers {@code mongo:7} if Docker is available;</li>
 *   <li>otherwise Flapdoodle embedded MongoDB 7 (downloads the binary on first use).</li>
 * </ol>
 */
public final class MongoTestSupport {

    private static final Logger log = LoggerFactory.getLogger(MongoTestSupport.class);
    public static final String DB = "wortweg_test";

    private static String uri;
    private static String mode;

    private MongoTestSupport() {
    }

    public static synchronized String uri() {
        if (uri != null) {
            return uri;
        }
        String explicit = System.getProperty("TEST_MONGODB_URI", System.getenv("TEST_MONGODB_URI"));
        if (explicit != null && !explicit.isBlank()) {
            uri = explicit;
            mode = "TEST_MONGODB_URI";
        } else if (dockerAvailable()) {
            MongoDBContainer container = new MongoDBContainer("mongo:7");
            container.start();
            Runtime.getRuntime().addShutdownHook(new Thread(container::stop));
            uri = container.getReplicaSetUrl(DB);
            mode = "Testcontainers (Docker)";
        } else {
            TransitionWalker.ReachedState<RunningMongodProcess> running = Mongod.instance().start(Version.Main.V7_0);
            Runtime.getRuntime().addShutdownHook(new Thread(running::close));
            ServerAddress address = running.current().getServerAddress();
            uri = "mongodb://" + address.getHost() + ":" + address.getPort() + "/" + DB;
            mode = "Flapdoodle embedded MongoDB (Docker not available)";
        }
        log.info("Integration tests use MongoDB via {}", mode);
        System.out.println("[wortweg-tests] MongoDB via " + mode);
        return uri;
    }

    private static boolean dockerAvailable() {
        try {
            return DockerClientFactory.instance().isDockerAvailable();
        } catch (Throwable t) {
            return false;
        }
    }
}
