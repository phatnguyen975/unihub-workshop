package com.unihub.workshop.workers.search_sync.core.ports.out;

import com.unihub.workshop.workers.search_sync.core.models.WorkshopDocument;
import java.util.List;

/**
 * Outbound port for reading the workshops that must be present in the
 * search index (status {@code PUBLISHED} in PostgreSQL).
 */
public interface PublishedWorkshopCatalog {
    List<WorkshopDocument> findPublishedWorkshops();
}
