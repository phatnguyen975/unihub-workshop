package com.unihub.workshop.workers.search_sync.core.ports.out;

import com.unihub.workshop.workers.search_sync.core.models.WorkshopDocument;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Outbound port for reading the workshops that must be present in the
 * search index (status {@code PUBLISHED} in PostgreSQL).
 */
public interface PublishedWorkshopCatalog {
    List<WorkshopDocument> findPublishedWorkshops();

    /**
     * Counts active registrations ({@code PENDING} and {@code CONFIRMED}) per
     * published workshop so reconciliation can seed remaining seats accurately.
     */
    default Map<UUID, Integer> findActiveRegistrationCounts() {
        return Map.of();
    }
}
