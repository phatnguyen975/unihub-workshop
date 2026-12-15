package com.unihub.workshop.workers.search_sync.outbound.elasticsearch;

import com.unihub.workshop.workers.search_sync.core.models.WorkshopDocument;
import com.unihub.workshop.workers.search_sync.core.ports.out.WorkshopIndexStore;
import com.unihub.workshop.workers.search_sync.outbound.elasticsearch.mapper.WorkshopDocumentMapper;
import jakarta.annotation.PostConstruct;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.elasticsearch.client.elc.NativeQueryBuilder;
import org.springframework.data.elasticsearch.core.ElasticsearchOperations;
import org.springframework.data.elasticsearch.core.IndexOperations;
import org.springframework.data.elasticsearch.core.SearchHit;
import org.springframework.data.elasticsearch.core.mapping.IndexCoordinates;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class ElasticsearchWorkshopIndexAdapter implements WorkshopIndexStore {

    private static final int ID_PAGE_SIZE = 1000;

    private final ElasticsearchOperations elasticsearchOperations;
    private final WorkshopDocumentMapper mapper;

    @PostConstruct
    public void initIndex() {
        try {
            IndexOperations indexOps = elasticsearchOperations.indexOps(
                WorkshopEsDocument.class
            );
            if (!indexOps.exists()) {
                indexOps.createWithMapping();
                log.info(
                    "Initialized Elasticsearch index with schema mapping for WorkshopEsDocument"
                );
            }
        } catch (Exception e) {
            log.warn(
                "Could not check or initialize Elasticsearch index on startup: {}",
                e.getMessage()
            );
        }
    }

    @Override
    public Optional<WorkshopDocument> findById(UUID workshopId) {
        WorkshopEsDocument esDoc = elasticsearchOperations.get(
            workshopId.toString(),
            WorkshopEsDocument.class
        );
        return Optional.ofNullable(esDoc).map(mapper::toDocument);
    }

    @Override
    public Set<UUID> findAllIds() {
        Set<UUID> ids = new LinkedHashSet<>();
        String lastId = null;
        while (true) {
            var builder = new NativeQueryBuilder()
                .withQuery(q -> q.matchAll(m -> m))
                .withSort(Sort.by(Sort.Direction.ASC, "id"))
                .withPageable(PageRequest.of(0, ID_PAGE_SIZE));
            if (lastId != null) {
                builder.withSearchAfter(List.of(lastId));
            }
            var hits = elasticsearchOperations.search(
                builder.build(),
                WorkshopEsDocument.class,
                IndexCoordinates.of("workshops")
            );
            List<SearchHit<WorkshopEsDocument>> page = hits.getSearchHits();
            if (page.isEmpty()) {
                break;
            }
            for (SearchHit<WorkshopEsDocument> hit : page) {
                ids.add(UUID.fromString(hit.getId()));
                lastId = hit.getId();
            }
            if (page.size() < ID_PAGE_SIZE) {
                break;
            }
        }
        return ids;
    }

    @Override
    public void upsert(WorkshopDocument document) {
        if (document == null || document.id() == null) {
            return;
        }
        WorkshopEsDocument esDoc = mapper.toEsDocument(document);
        elasticsearchOperations.save(esDoc);
        log.info(
            "Successfully upserted workshop document in Elasticsearch: id={}",
            document.id()
        );
    }

    @Override
    public void updateSchedule(
        UUID workshopId,
        Instant startsAt,
        Instant endsAt,
        String timezone
    ) {
        if (workshopId == null) {
            return;
        }
        WorkshopEsDocument existing = elasticsearchOperations.get(
            workshopId.toString(),
            WorkshopEsDocument.class
        );
        if (existing != null) {
            existing.setStartsAt(startsAt);
            existing.setEndsAt(endsAt);
            existing.setTimezone(timezone);
            elasticsearchOperations.save(existing);
            log.info(
                "Successfully updated schedule for workshop in Elasticsearch: id={}",
                workshopId
            );
        } else {
            log.warn(
                "Workshop document not found in Elasticsearch for reschedule: id={}",
                workshopId
            );
        }
    }

    @Override
    public void delete(UUID workshopId) {
        if (workshopId == null) {
            return;
        }
        elasticsearchOperations.delete(
            workshopId.toString(),
            WorkshopEsDocument.class
        );
        log.info(
            "Successfully deleted workshop document from Elasticsearch: id={}",
            workshopId
        );
    }
}
