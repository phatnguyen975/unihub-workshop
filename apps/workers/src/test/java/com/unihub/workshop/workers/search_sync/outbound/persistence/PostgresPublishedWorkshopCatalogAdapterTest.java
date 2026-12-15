package com.unihub.workshop.workers.search_sync.outbound.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

class PostgresPublishedWorkshopCatalogAdapterTest {

    private static final UUID WORKSHOP_ID = UUID.randomUUID();
    private static final UUID ORG_ID = UUID.randomUUID();
    private static final UUID SPEAKER_ID = UUID.randomUUID();

    @Test
    void shouldMapPublishedWorkshopsWithSpeakersFromRows() {
        Instant startsAt = Instant.parse("2026-12-20T08:00:00Z");
        Map<String, Object> row = new HashMap<>();
        row.put("id", WORKSHOP_ID);
        row.put("organization_id", ORG_ID);
        row.put("title", "Design Sprint");
        row.put("slug", "design-sprint");
        row.put("description", "Hands-on sprint");
        row.put("cover_image_url", null);
        row.put("location", "Room A101");
        row.put("timezone", "Asia/Ho_Chi_Minh");
        row.put("starts_at", Timestamp.from(startsAt));
        row.put("ends_at", Timestamp.from(startsAt.plusSeconds(3600)));
        row.put("capacity", 40);
        row.put("price", new BigDecimal("100.00"));
        row.put("currency", "VND");
        row.put("status", "PUBLISHED");
        row.put("published_at", Timestamp.from(startsAt.minusSeconds(86400)));
        row.put("speaker_id", SPEAKER_ID);
        row.put("speaker_name", "Jane Doe");
        row.put("speaker_bio", null);
        row.put("speaker_avatar_url", null);
        row.put("speaker_linkedin_url", null);
        row.put("speaker_email", "jane@example.com");
        row.put("speaker_sort_order", 0);

        JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
        when(jdbcTemplate.queryForList(anyString())).thenReturn(List.of(row));
        var adapter = new PostgresPublishedWorkshopCatalogAdapter(jdbcTemplate);

        var workshops = adapter.findPublishedWorkshops();

        assertThat(workshops).hasSize(1);
        var workshop = workshops.get(0);
        assertThat(workshop.id()).isEqualTo(WORKSHOP_ID);
        assertThat(workshop.organizationId()).isEqualTo(ORG_ID);
        assertThat(workshop.title()).isEqualTo("Design Sprint");
        assertThat(workshop.startsAt()).isEqualTo(startsAt);
        assertThat(workshop.capacity()).isEqualTo(40);
        assertThat(workshop.price()).isEqualByComparingTo(new BigDecimal("100.00"));
        assertThat(workshop.speakers()).hasSize(1);
        assertThat(workshop.speakers().get(0).id()).isEqualTo(SPEAKER_ID);
        assertThat(workshop.speakers().get(0).name()).isEqualTo("Jane Doe");
        assertThat(workshop.speakers().get(0).email()).isEqualTo("jane@example.com");
    }

    @Test
    void shouldReturnEmptyWhenNoPublishedWorkshops() {
        JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
        when(jdbcTemplate.queryForList(anyString())).thenReturn(List.of());
        var adapter = new PostgresPublishedWorkshopCatalogAdapter(jdbcTemplate);

        assertThat(adapter.findPublishedWorkshops()).isEmpty();
    }

    @Test
    void shouldMapSpeakerEmailReturnedAsNonStringObject() {
        // CITEXT columns arrive as PGobject at runtime; any non-String
        // value whose toString() is the text must map the same way.
        Object email = new StringBuilder("jane@example.com");
        Map<String, Object> row = new HashMap<>();
        row.put("id", WORKSHOP_ID);
        row.put("organization_id", ORG_ID);
        row.put("title", "Design Sprint");
        row.put("slug", "design-sprint");
        row.put("location", "Room A101");
        row.put("timezone", "Asia/Ho_Chi_Minh");
        row.put("status", "PUBLISHED");
        row.put("speaker_id", SPEAKER_ID);
        row.put("speaker_name", "Jane Doe");
        row.put("speaker_email", email);
        row.put("speaker_sort_order", 0);

        JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
        when(jdbcTemplate.queryForList(anyString())).thenReturn(List.of(row));
        var adapter = new PostgresPublishedWorkshopCatalogAdapter(jdbcTemplate);

        assertThat(adapter.findPublishedWorkshops().get(0).speakers().get(0).email())
            .isEqualTo("jane@example.com");
    }
}
