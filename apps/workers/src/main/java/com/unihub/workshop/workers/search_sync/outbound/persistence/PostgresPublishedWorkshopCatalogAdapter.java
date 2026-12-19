package com.unihub.workshop.workers.search_sync.outbound.persistence;

import com.unihub.workshop.workers.search_sync.core.models.WorkshopDocument;
import com.unihub.workshop.workers.search_sync.core.ports.out.PublishedWorkshopCatalog;
import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * Reads the workshops that must be indexed from PostgreSQL. This is the
 * reconciliation source of truth; catalog reads never fall back to it.
 */
@Repository
@RequiredArgsConstructor
public class PostgresPublishedWorkshopCatalogAdapter
    implements PublishedWorkshopCatalog {

    private static final String FIND_PUBLISHED_SQL = """
        SELECT
            w.id, w.organization_id, w.title, w.slug, w.description,
            w.cover_image_url, w.location, w.timezone, w.starts_at, w.ends_at,
            w.capacity, w.price, w.currency, w.status, w.published_at,
            s.id AS speaker_id, s.name AS speaker_name, s.bio AS speaker_bio,
            s.avatar_url AS speaker_avatar_url, s.linkedin_url AS speaker_linkedin_url,
            s.email AS speaker_email, s.sort_order AS speaker_sort_order
        FROM workshops w
        LEFT JOIN workshop_speakers s ON s.workshop_id = w.id
        WHERE w.status = 'PUBLISHED'
        ORDER BY w.id, s.sort_order, s.id
        """;

    private static final String FIND_ACTIVE_REGISTRATION_COUNTS_SQL = """
        SELECT r.workshop_id, COUNT(r.id) AS active_count
        FROM registrations r
        JOIN workshops w ON w.id = r.workshop_id
        WHERE w.status = 'PUBLISHED' AND r.status IN ('PENDING', 'CONFIRMED')
        GROUP BY r.workshop_id
        """;

    private final JdbcTemplate jdbcTemplate;

    @Override
    public List<WorkshopDocument> findPublishedWorkshops() {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
            FIND_PUBLISHED_SQL
        );
        Map<UUID, WorkshopBuilder> workshops = new LinkedHashMap<>();
        for (Map<String, Object> row : rows) {
            UUID workshopId = (UUID) row.get("id");
            var builder = workshops.computeIfAbsent(
                workshopId,
                ignored -> WorkshopBuilder.from(row)
            );
            if (row.get("speaker_id") != null) {
                builder.speakers.add(speaker(row));
            }
        }
        return workshops.values().stream().map(WorkshopBuilder::build).toList();
    }

    @Override
    public Map<UUID, Integer> findActiveRegistrationCounts() {
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
            FIND_ACTIVE_REGISTRATION_COUNTS_SQL
        );
        Map<UUID, Integer> counts = new LinkedHashMap<>();
        for (Map<String, Object> row : rows) {
            UUID workshopId = (UUID) row.get("workshop_id");
            Integer count = asInteger(row.get("active_count"));
            if (workshopId != null && count != null) {
                counts.put(workshopId, count);
            }
        }
        return counts;
    }

    private static WorkshopDocument.SpeakerDocument speaker(
        Map<String, Object> row
    ) {
        return new WorkshopDocument.SpeakerDocument(
            (UUID) row.get("speaker_id"),
            asString(row.get("speaker_name")),
            asString(row.get("speaker_bio")),
            asString(row.get("speaker_avatar_url")),
            asString(row.get("speaker_linkedin_url")),
            asString(row.get("speaker_email")),
            asInteger(row.get("speaker_sort_order"))
        );
    }

    private static String asString(Object value) {
        return value == null ? null : value.toString();
    }

    private static Integer asInteger(Object value) {
        return value instanceof Number number ? number.intValue() : null;
    }

    private static Instant asInstant(Object value) {
        if (value instanceof Timestamp timestamp) {
            return timestamp.toInstant();
        }
        return value instanceof Instant instant ? instant : null;
    }

    private record WorkshopBuilder(
        UUID id,
        UUID organizationId,
        String title,
        String slug,
        String description,
        String coverImageUrl,
        String location,
        String timezone,
        Instant startsAt,
        Instant endsAt,
        Integer capacity,
        BigDecimal price,
        String currency,
        String status,
        Instant publishedAt,
        List<WorkshopDocument.SpeakerDocument> speakers
    ) {
        static WorkshopBuilder from(Map<String, Object> row) {
            Object price = row.get("price");
            return new WorkshopBuilder(
                (UUID) row.get("id"),
                (UUID) row.get("organization_id"),
                asString(row.get("title")),
                asString(row.get("slug")),
                asString(row.get("description")),
                asString(row.get("cover_image_url")),
                asString(row.get("location")),
                asString(row.get("timezone")),
                asInstant(row.get("starts_at")),
                asInstant(row.get("ends_at")),
                asInteger(row.get("capacity")),
                price instanceof BigDecimal decimal ? decimal : null,
                asString(row.get("currency")),
                asString(row.get("status")),
                asInstant(row.get("published_at")),
                new ArrayList<>()
            );
        }

        WorkshopDocument build() {
            return new WorkshopDocument(
                id,
                organizationId,
                title,
                slug,
                description,
                coverImageUrl,
                location,
                timezone,
                startsAt,
                endsAt,
                capacity,
                price,
                currency,
                status,
                publishedAt,
                List.copyOf(speakers)
            );
        }
    }
}
