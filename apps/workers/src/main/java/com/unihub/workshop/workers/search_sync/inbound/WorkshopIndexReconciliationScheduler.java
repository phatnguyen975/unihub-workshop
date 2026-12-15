package com.unihub.workshop.workers.search_sync.inbound;

import com.unihub.workshop.workers.search_sync.core.ports.in.ReconcileWorkshopIndex;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Periodically repairs drift between PostgreSQL and the Elasticsearch
 * read model (direct database edits, restores, migrations) that the
 * event-driven synchronization cannot observe.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WorkshopIndexReconciliationScheduler {

    private final ReconcileWorkshopIndex reconcileWorkshopIndex;

    @Scheduled(cron = "${app.search.reconciliation.cron:0 */15 * * * *}")
    public void reconcile() {
        var result = reconcileWorkshopIndex.reconcile();
        log.info(
            "Workshop index reconciliation run: {} indexed, {} deleted",
            result.indexed(),
            result.deleted()
        );
    }
}
