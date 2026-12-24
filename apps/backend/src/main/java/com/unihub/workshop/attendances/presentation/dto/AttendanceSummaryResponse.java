package com.unihub.workshop.attendances.presentation.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record AttendanceSummaryResponse(
    UUID workshopId,
    int capacity,
    long confirmedCount,
    long checkedInCount,
    BigDecimal checkInPercentage,
    List<RecentScan> recentScans
) {
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record RecentScan(
        UUID id,
        UUID registrationId,
        Instant checkedInAt,
        Instant createdAt,
        StudentSummary student
    ) {}

    public record StudentSummary(
        UUID id,
        String fullName,
        String studentNumber,
        String email
    ) {}
}
