package com.unihub.workshop.attendances.domain.model;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public record AttendanceSummary(
    UUID workshopId,
    int capacity,
    long confirmedCount,
    long checkedInCount,
    BigDecimal checkInPercentage,
    List<Attendance> recentScans,
    Map<UUID, StudentSummary> studentSummaries
) {
    public record StudentSummary(
        UUID id,
        String fullName,
        String studentNumber,
        String email
    ) {}

    public AttendanceSummary {
        recentScans = List.copyOf(recentScans);
        studentSummaries =
            studentSummaries == null ? Map.of() : Map.copyOf(studentSummaries);
    }

    public static AttendanceSummary of(
        UUID workshopId,
        int capacity,
        long confirmedCount,
        long checkedInCount,
        List<Attendance> recentScans
    ) {
        return of(
            workshopId,
            capacity,
            confirmedCount,
            checkedInCount,
            recentScans,
            Map.of()
        );
    }

    public static AttendanceSummary of(
        UUID workshopId,
        int capacity,
        long confirmedCount,
        long checkedInCount,
        List<Attendance> recentScans,
        Map<UUID, StudentSummary> studentSummaries
    ) {
        BigDecimal percentage =
            confirmedCount == 0
                ? new BigDecimal("0.00")
                : BigDecimal.valueOf(checkedInCount)
                      .multiply(BigDecimal.valueOf(100))
                      .divide(
                          BigDecimal.valueOf(confirmedCount),
                          2,
                          RoundingMode.HALF_UP
                      );
        return new AttendanceSummary(
            workshopId,
            capacity,
            confirmedCount,
            checkedInCount,
            percentage,
            recentScans,
            studentSummaries
        );
    }
}
