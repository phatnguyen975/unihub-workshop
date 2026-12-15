package com.unihub.workshop.workers.search_sync.outbound.elasticsearch;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.unihub.workshop.workers.search_sync.core.models.WorkshopDocument;
import com.unihub.workshop.workers.search_sync.outbound.elasticsearch.mapper.WorkshopDocumentMapper;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;
import org.mockito.ArgumentCaptor;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.SearchHit;
import org.springframework.data.elasticsearch.core.SearchHits;
import org.springframework.data.elasticsearch.core.mapping.IndexCoordinates;

class ElasticsearchWorkshopIndexAdapterTest {

    private ElasticsearchOperations elasticsearchOperations;
    private WorkshopDocumentMapper mapper;
    private ElasticsearchWorkshopIndexAdapter adapter;

    private static final UUID WORKSHOP_ID = UUID.randomUUID();
    private static final UUID ORG_ID = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        elasticsearchOperations = mock(ElasticsearchOperations.class);
        mapper = Mappers.getMapper(WorkshopDocumentMapper.class);
        adapter = new ElasticsearchWorkshopIndexAdapter(
            elasticsearchOperations,
            mapper
        );
    }

    @Test
    @DisplayName(
        "upsert: maps domain document to ES document and saves to Elasticsearch"
    )
    void shouldMapAndSaveEsDocumentOnUpsert() {
        Instant now = Instant.now();
        WorkshopDocument doc = new WorkshopDocument(
            WORKSHOP_ID,
            ORG_ID,
            "Kubernetes Deep Dive",
            "kubernetes-deep-dive",
            "Advanced K8s orchestration",
            "https://cdn.unihub.com/cover.jpg",
            "Room 204",
            "Asia/Ho_Chi_Minh",
            now.plusSeconds(3600),
            now.plusSeconds(7200),
            75,
            BigDecimal.valueOf(15.00),
            "USD",
            "PUBLISHED",
            now,
            List.of(
                new WorkshopDocument.SpeakerDocument(
                    UUID.randomUUID(),
                    "Linus Torvalds",
                    "OS architect",
                    "https://cdn.unihub.com/linus.jpg",
                    null,
                    "linus@kernel.org",
                    0
                )
            )
        );

        adapter.upsert(doc);

        ArgumentCaptor<WorkshopEsDocument> captor = ArgumentCaptor.forClass(
            WorkshopEsDocument.class
        );
        verify(elasticsearchOperations).save(captor.capture());

        WorkshopEsDocument saved = captor.getValue();
        assertThat(saved.getId()).isEqualTo(WORKSHOP_ID.toString());
        assertThat(saved.getTitle()).isEqualTo("Kubernetes Deep Dive");
        assertThat(saved.getCapacity()).isEqualTo(75);
        assertThat(saved.getSpeakers()).hasSize(1);
        assertThat(saved.getSpeakers().get(0).getName()).isEqualTo(
            "Linus Torvalds"
        );
    }

    @Test
    @DisplayName(
        "updateSchedule: updates startsAt, endsAt, and timezone of existing ES document"
    )
    void shouldUpdateScheduleOfExistingDocument() {
        Instant oldStartsAt = Instant.now().plusSeconds(3600);
        Instant oldEndsAt = oldStartsAt.plusSeconds(3600);
        WorkshopEsDocument existing = new WorkshopEsDocument();
        existing.setId(WORKSHOP_ID.toString());
        existing.setTitle("Existing Workshop");
        existing.setStartsAt(oldStartsAt);
        existing.setEndsAt(oldEndsAt);
        existing.setTimezone("UTC");

        when(
            elasticsearchOperations.get(
                WORKSHOP_ID.toString(),
                WorkshopEsDocument.class
            )
        ).thenReturn(existing);

        Instant newStartsAt = Instant.now().plusSeconds(86400);
        Instant newEndsAt = newStartsAt.plusSeconds(7200);
        String newTimezone = "Asia/Ho_Chi_Minh";

        adapter.updateSchedule(
            WORKSHOP_ID,
            newStartsAt,
            newEndsAt,
            newTimezone
        );

        ArgumentCaptor<WorkshopEsDocument> captor = ArgumentCaptor.forClass(
            WorkshopEsDocument.class
        );
        verify(elasticsearchOperations).save(captor.capture());

        WorkshopEsDocument updated = captor.getValue();
        assertThat(updated.getStartsAt()).isEqualTo(newStartsAt);
        assertThat(updated.getEndsAt()).isEqualTo(newEndsAt);
        assertThat(updated.getTimezone()).isEqualTo(newTimezone);
    }

    @Test
    @DisplayName("delete: deletes workshop by ID from Elasticsearch")
    void shouldDeleteFromElasticsearch() {
        adapter.delete(WORKSHOP_ID);

        verify(elasticsearchOperations).delete(
            WORKSHOP_ID.toString(),
            WorkshopEsDocument.class
        );
    }

    @Test
    @DisplayName("findById: maps the ES document back to the domain model")
    void shouldReturnDocumentById() {
        WorkshopEsDocument esDoc = new WorkshopEsDocument();
        esDoc.setId(WORKSHOP_ID.toString());
        esDoc.setOrganizationId(ORG_ID.toString());
        esDoc.setTitle("Design Sprint");
        esDoc.setSlug("design-sprint");
        esDoc.setLocation("Room A101");
        esDoc.setTimezone("Asia/Ho_Chi_Minh");
        esDoc.setStatus("PUBLISHED");
        when(
            elasticsearchOperations.get(
                WORKSHOP_ID.toString(),
                WorkshopEsDocument.class
            )
        ).thenReturn(esDoc);

        var found = adapter.findById(WORKSHOP_ID);

        assertThat(found).isPresent();
        assertThat(found.get().id()).isEqualTo(WORKSHOP_ID);
        assertThat(found.get().organizationId()).isEqualTo(ORG_ID);
        assertThat(found.get().title()).isEqualTo("Design Sprint");
    }

    @Test
    @DisplayName("findById: empty when the document is missing")
    void shouldReturnEmptyWhenDocumentMissing() {
        when(
            elasticsearchOperations.get(
                WORKSHOP_ID.toString(),
                WorkshopEsDocument.class
            )
        ).thenReturn(null);

        assertThat(adapter.findById(WORKSHOP_ID)).isEmpty();
    }

    @Test
    @DisplayName("findAllIds: collects ids from indexed documents")
    void shouldCollectAllIds() {
        WorkshopEsDocument esDoc = new WorkshopEsDocument();
        esDoc.setId(WORKSHOP_ID.toString());
        SearchHit<WorkshopEsDocument> hit = mock(SearchHit.class);
        when(hit.getId()).thenReturn(WORKSHOP_ID.toString());
        SearchHits<WorkshopEsDocument> hits = mock(SearchHits.class);
        when(hits.getSearchHits()).thenReturn(List.of(hit));
        when(
            elasticsearchOperations.search(
                org.mockito.ArgumentMatchers.any(
                    org.springframework.data.elasticsearch.core.query.Query.class
                ),
                eq(WorkshopEsDocument.class),
                org.mockito.ArgumentMatchers.any(IndexCoordinates.class)
            )
        ).thenReturn(hits);

        assertThat(adapter.findAllIds()).containsExactly(WORKSHOP_ID);
    }
}
