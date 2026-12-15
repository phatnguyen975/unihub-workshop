package com.unihub.workshop.workers.search_sync.core.ports.out;

/**
 * Outbound port for the single-instance reconciliation lock, so only one
 * worker instance repairs the index at a time.
 */
public interface WorkshopReconciliationLock {
    boolean tryAcquire();

    void release();
}
