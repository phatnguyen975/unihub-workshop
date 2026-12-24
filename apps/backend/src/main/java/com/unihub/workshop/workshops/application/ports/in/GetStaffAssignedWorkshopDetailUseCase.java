package com.unihub.workshop.workshops.application.ports.in;

import com.unihub.workshop.workshops.domain.model.StaffAssignedWorkshopDetail;

public interface GetStaffAssignedWorkshopDetailUseCase {
    StaffAssignedWorkshopDetail execute(
        GetStaffAssignedWorkshopDetailQuery query
    );
}
