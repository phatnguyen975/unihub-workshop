package com.unihub.workshop.workers.search_sync.outbound.cache;

import com.unihub.workshop.workers.search_sync.core.ports.out.WorkshopReconciliationLock;
import java.time.Duration;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class RedisWorkshopReconciliationLockAdapter
    implements WorkshopReconciliationLock {

    private static final String LOCK_KEY = "lock:search-sync:reconciliation";

    private final StringRedisTemplate redisTemplate;

    @Value("${app.search.reconciliation.lock-timeout-seconds:600}")
    private long lockTimeoutSeconds;

    @Override
    public boolean tryAcquire() {
        try {
            Boolean acquired = redisTemplate
                .opsForValue()
                .setIfAbsent(
                    LOCK_KEY,
                    "1",
                    Duration.ofSeconds(lockTimeoutSeconds)
                );
            return Boolean.TRUE.equals(acquired);
        } catch (Exception e) {
            log.warn(
                "Failed to acquire workshop reconciliation lock: {}",
                e.getMessage()
            );
            return false;
        }
    }

    @Override
    public void release() {
        try {
            redisTemplate.delete(LOCK_KEY);
        } catch (Exception e) {
            log.warn(
                "Failed to release workshop reconciliation lock: {}",
                e.getMessage()
            );
        }
    }
}
