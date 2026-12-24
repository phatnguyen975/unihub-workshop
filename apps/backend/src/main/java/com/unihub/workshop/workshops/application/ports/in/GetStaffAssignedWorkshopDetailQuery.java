package com.unihub.workshop.workshops.application.ports.in;

import java.util.UUID;

public record GetStaffAssignedWorkshopDetailQuery(
    UUID staffUserId,
    UUID workshopId
) {
    public GetStaffAssignedWorkshopDetailQuery {
        if (staffUserId == null) {
            throw new IllegalArgumentException("staffUserId must not be null");
        }
        if (workshopId == null) {
            throw new IllegalArgumentException("workshopId must not be null");
        }
    }
}
