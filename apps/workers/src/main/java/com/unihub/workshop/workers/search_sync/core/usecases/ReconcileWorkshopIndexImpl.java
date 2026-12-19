package com.unihub.workshop.workers.search_sync.core.usecases;

import com.unihub.workshop.workers.search_sync.core.models.ReconciliationResult;
import com.unihub.workshop.workers.search_sync.core.models.WorkshopDocument;
import com.unihub.workshop.workers.search_sync.core.ports.in.ReconcileWorkshopIndex;
import com.unihub.workshop.workers.search_sync.core.ports.out.PublishedWorkshopCatalog;
import com.unihub.workshop.workers.search_sync.core.ports.out.SearchCacheInvalidator;
import com.unihub.workshop.workers.search_sync.core.ports.out.WorkshopCapacityStore;
import com.unihub.workshop.workers.search_sync.core.ports.out.WorkshopIndexStore;
import com.unihub.workshop.workers.search_sync.core.ports.out.WorkshopReconciliationLock;
import java.util.LinkedHashSet;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * Repairs drift between PostgreSQL (write model) and Elasticsearch (read
 * model) that direct database edits, restores or migrations can cause,
 * because those paths bypass the domain events the index normally
 * follows. Event-driven handlers remain the primary synchronization path.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ReconcileWorkshopIndexImpl implements ReconcileWorkshopIndex {

    private final PublishedWorkshopCatalog catalog;
    private final WorkshopIndexStore workshopIndexStore;
    private final WorkshopCapacityStore workshopCapacityStore;
    private final SearchCacheInvalidator searchCacheInvalidator;
    private final WorkshopReconciliationLock lock;

    @Override
    public ReconciliationResult reconcile() {
        if (!lock.tryAcquire()) {
            log.debug("Workshop index reconciliation skipped: lock held by another instance");
            return new ReconciliationResult(0, 0);
        }
        try {
            var desired = catalog.findPublishedWorkshops();
            var activeCounts = desired.isEmpty()
                ? java.util.Map.<UUID, Integer>of()
                : catalog.findActiveRegistrationCounts();
            Set<UUID> desiredIds = new LinkedHashSet<>();
            int indexed = 0;
            for (WorkshopDocument document : desired) {
                desiredIds.add(document.id());
                var existing = workshopIndexStore.findById(document.id());
                if (existing.isEmpty() || !matches(existing.get(), document)) {
                    workshopIndexStore.upsert(document);
                    int capacity =
                        document.capacity() != null ? document.capacity() : 0;
                    int active = activeCounts.getOrDefault(document.id(), 0);
                    workshopCapacityStore.set(
                        document.id(),
                        Math.max(0, capacity - active)
                    );
                    indexed++;
                }
            }

            int deleted = 0;
            for (UUID indexedId : workshopIndexStore.findAllIds()) {
                if (!desiredIds.contains(indexedId)) {
                    workshopIndexStore.delete(indexedId);
                    deleted++;
                }
            }

            if (indexed > 0 || deleted > 0) {
                searchCacheInvalidator.invalidateAll();
            }
            log.info(
                "Workshop index reconciliation completed: {} indexed, {} deleted, {} desired",
                indexed,
                deleted,
                desired.size()
            );
            return new ReconciliationResult(indexed, deleted);
        } finally {
            lock.release();
        }
    }

    /**
     * Field-by-field comparison tolerant of numeric scale differences from
     * the ES double mapping of {@code price} (100.00 vs 100.0).
     */
    static boolean matches(WorkshopDocument indexed, WorkshopDocument desired) {
        return Objects.equals(indexed.id(), desired.id())
            && Objects.equals(indexed.organizationId(), desired.organizationId())
            && Objects.equals(indexed.title(), desired.title())
            && Objects.equals(indexed.slug(), desired.slug())
            && Objects.equals(indexed.description(), desired.description())
            && Objects.equals(indexed.coverImageUrl(), desired.coverImageUrl())
            && Objects.equals(indexed.location(), desired.location())
            && Objects.equals(indexed.timezone(), desired.timezone())
            && Objects.equals(indexed.startsAt(), desired.startsAt())
            && Objects.equals(indexed.endsAt(), desired.endsAt())
            && Objects.equals(indexed.capacity(), desired.capacity())
            && priceEquals(indexed.price(), desired.price())
            && Objects.equals(indexed.currency(), desired.currency())
            && Objects.equals(indexed.status(), desired.status())
            && Objects.equals(indexed.publishedAt(), desired.publishedAt())
            && Objects.equals(indexed.speakers(), desired.speakers());
    }

    private static boolean priceEquals(
        java.math.BigDecimal a,
        java.math.BigDecimal b
    ) {
        if (a == b) {
            return true;
        }
        if (a == null || b == null) {
            return false;
        }
        return a.compareTo(b) == 0;
    }
}
