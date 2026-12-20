package com.unihub.workshop.workers.search_sync.core.usecases;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.unihub.workshop.workers.search_sync.core.models.WorkshopDocument;
import com.unihub.workshop.workers.search_sync.core.ports.out.PublishedWorkshopCatalog;
import com.unihub.workshop.workers.search_sync.core.ports.out.SearchCacheInvalidator;
import com.unihub.workshop.workers.search_sync.core.ports.out.WorkshopCapacityStore;
import com.unihub.workshop.workers.search_sync.core.ports.out.WorkshopIndexStore;
import com.unihub.workshop.workers.search_sync.core.ports.out.WorkshopReconciliationLock;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class ReconcileWorkshopIndexImplTest {

    private PublishedWorkshopCatalog catalog;
    private WorkshopIndexStore indexStore;
    private WorkshopCapacityStore capacityStore;
    private SearchCacheInvalidator cacheInvalidator;
    private WorkshopReconciliationLock lock;
    private ReconcileWorkshopIndexImpl useCase;

    private static final UUID WORKSHOP_ID = UUID.randomUUID();
    private static final UUID STALE_ID = UUID.randomUUID();
    private static final UUID ORG_ID = UUID.randomUUID();
    private static final Instant NOW = Instant.parse("2026-12-16T10:00:00Z");

    @BeforeEach
    void setUp() {
        catalog = mock(PublishedWorkshopCatalog.class);
        indexStore = mock(WorkshopIndexStore.class);
        capacityStore = mock(WorkshopCapacityStore.class);
        cacheInvalidator = mock(SearchCacheInvalidator.class);
        lock = mock(WorkshopReconciliationLock.class);
        when(lock.tryAcquire()).thenReturn(true);
        useCase = new ReconcileWorkshopIndexImpl(
            catalog,
            indexStore,
            capacityStore,
            cacheInvalidator,
            lock
        );
    }

    private WorkshopDocument document(UUID id, String title) {
        return new WorkshopDocument(
            id,
            ORG_ID,
            title,
            "slug-" + id,
            "Description",
            null,
            "Room A101",
            "Asia/Ho_Chi_Minh",
            NOW.plusSeconds(3600),
            NOW.plusSeconds(7200),
            40,
            new BigDecimal("100.00"),
            "VND",
            "PUBLISHED",
            NOW,
            List.of(
                new WorkshopDocument.SpeakerDocument(
                    UUID.randomUUID(),
                    "Jane Doe",
                    null,
                    null,
                    null,
                    "jane@example.com",
                    0
                )
            )
        );
    }

    @Test
    @DisplayName("reconcile: upserts missing documents, seeds capacity and invalidates cache")
    void shouldUpsertMissingDocumentAndInvalidateCache() {
        WorkshopDocument desired = document(WORKSHOP_ID, "Design Sprint");
        when(catalog.findPublishedWorkshops()).thenReturn(List.of(desired));
        when(indexStore.findById(WORKSHOP_ID)).thenReturn(Optional.empty());
        when(indexStore.findAllIds()).thenReturn(Set.of());

        var result = useCase.reconcile();

        verify(indexStore).upsert(desired);
        verify(capacityStore).set(WORKSHOP_ID, 40);
        verify(cacheInvalidator).invalidateAll();
        verify(lock).release();
        assertThat(result.indexed()).isEqualTo(1);
        assertThat(result.deleted()).isZero();
    }

    @Test
    @DisplayName("reconcile: re-upserts documents whose indexed fields drifted from the database")
    void shouldUpsertDriftedDocument() {
        WorkshopDocument desired = document(WORKSHOP_ID, "New Title");
        WorkshopDocument indexed = document(WORKSHOP_ID, "Old Title");
        when(catalog.findPublishedWorkshops()).thenReturn(List.of(desired));
        when(indexStore.findById(WORKSHOP_ID)).thenReturn(Optional.of(indexed));
        when(indexStore.findAllIds()).thenReturn(Set.of(WORKSHOP_ID));

        var result = useCase.reconcile();

        verify(indexStore).upsert(desired);
        assertThat(result.indexed()).isEqualTo(1);
    }

    @Test
    @DisplayName("reconcile: treats price scale differences as matching")
    void shouldTreatPriceScaleAsEqual() {
        WorkshopDocument desired = document(WORKSHOP_ID, "Design Sprint");
        WorkshopDocument indexed = new WorkshopDocument(
            desired.id(),
            desired.organizationId(),
            desired.title(),
            desired.slug(),
            desired.description(),
            desired.coverImageUrl(),
            desired.location(),
            desired.timezone(),
            desired.startsAt(),
            desired.endsAt(),
            desired.capacity(),
            new BigDecimal("100.0"),
            desired.currency(),
            desired.status(),
            desired.publishedAt(),
            desired.speakers()
        );
        when(catalog.findPublishedWorkshops()).thenReturn(List.of(desired));
        when(indexStore.findById(WORKSHOP_ID)).thenReturn(Optional.of(indexed));
        when(indexStore.findAllIds()).thenReturn(Set.of(WORKSHOP_ID));

        var result = useCase.reconcile();

        verify(indexStore, never()).upsert(desired);
        verifyNoInteractions(cacheInvalidator);
        assertThat(result.indexed()).isZero();
    }

    @Test
    @DisplayName("reconcile: deletes indexed documents that are no longer published")
    void shouldDeleteStaleDocument() {
        when(catalog.findPublishedWorkshops()).thenReturn(List.of());
        when(indexStore.findAllIds()).thenReturn(Set.of(STALE_ID));

        var result = useCase.reconcile();

        verify(indexStore).delete(STALE_ID);
        verify(cacheInvalidator).invalidateAll();
        assertThat(result.deleted()).isEqualTo(1);
    }

    @Test
    @DisplayName("reconcile: skips work when another instance holds the lock")
    void shouldSkipWhenLockHeld() {
        when(lock.tryAcquire()).thenReturn(false);

        var result = useCase.reconcile();

        verifyNoInteractions(catalog, indexStore, cacheInvalidator);
        assertThat(result.indexed()).isZero();
        assertThat(result.deleted()).isZero();
    }

    @Test
    @DisplayName("reconcile: subtracts active registrations when seeding remaining capacity")
    void shouldSubtractActiveRegistrationsWhenSeedingCapacity() {
        WorkshopDocument desired = document(WORKSHOP_ID, "Design Sprint");
        when(catalog.findPublishedWorkshops()).thenReturn(List.of(desired));
        when(catalog.findActiveRegistrationCounts()).thenReturn(
            java.util.Map.of(WORKSHOP_ID, 2)
        );
        when(indexStore.findById(WORKSHOP_ID)).thenReturn(Optional.empty());
        when(indexStore.findAllIds()).thenReturn(Set.of());

        useCase.reconcile();

        verify(capacityStore).set(WORKSHOP_ID, 38);
    }
}
