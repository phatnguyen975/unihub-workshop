package com.unihub.workshop.workshops.presentation.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record StaffAssignedWorkshopDetailResponse(
    UUID id,
    String title,
    String slug,
    String description,
    String coverImageUrl,
    String location,
    Instant startsAt,
    Instant endsAt,
    String timezone,
    String status,
    Integer capacity,
    String organizationName,
    Instant assignedAt,
    List<PublicSpeakerResponse> speakers
) {}
