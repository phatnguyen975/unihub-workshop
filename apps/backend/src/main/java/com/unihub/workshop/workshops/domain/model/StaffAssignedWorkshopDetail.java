package com.unihub.workshop.workshops.domain.model;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record StaffAssignedWorkshopDetail(
    UUID id,
    String title,
    String slug,
    String description,
    String coverImageUrl,
    String location,
    Instant startsAt,
    Instant endsAt,
    String timezone,
    WorkshopStatus status,
    Integer capacity,
    String organizationName,
    Instant assignedAt,
    List<Speaker> speakers
) {
    public StaffAssignedWorkshopDetail {
        if (speakers == null) {
            speakers = List.of();
        }
    }
}
