package com.unihub.workshop.workers.search_sync.core.ports.in;

import com.unihub.workshop.workers.search_sync.core.models.ReconciliationResult;

/**
 * Inbound port for repairing drift between the PostgreSQL write model and
 * the Elasticsearch read model (see workshop-catalog-browsing spec FR-26A).
 */
public interface ReconcileWorkshopIndex {
    ReconciliationResult reconcile();
}
