package com.wortweg.config;

import com.github.benmanes.caffeine.cache.Caffeine;
import com.wortweg.content.ContentLoader;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableCaching
public class CacheConfig {

    /** Content is small and changes only on re-seed (which clears the cache), so no expiry. */
    @Bean
    public CacheManager cacheManager() {
        CaffeineCacheManager manager = new CaffeineCacheManager(ContentLoader.CACHE);
        manager.setCaffeine(Caffeine.newBuilder().maximumSize(100).recordStats());
        manager.setAllowNullValues(false);
        return manager;
    }
}
