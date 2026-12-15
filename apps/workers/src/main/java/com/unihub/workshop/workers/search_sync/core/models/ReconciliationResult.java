package com.unihub.workshop.workers.search_sync.core.models;

/**
 * Outcome of one index reconciliation run. {@code indexed} counts documents
 * upserted because they were missing or drifted; {@code deleted} counts
 * indexed documents that are no longer published.
 */
public record ReconciliationResult(int indexed, int deleted) {}
