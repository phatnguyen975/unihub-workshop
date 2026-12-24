package com.unihub.workshop.workshops.application.usecases;

import com.unihub.workshop.shared.exception.NotFoundException;
import com.unihub.workshop.workshops.application.ports.in.GetStaffAssignedWorkshopDetailQuery;
import com.unihub.workshop.workshops.application.ports.in.GetStaffAssignedWorkshopDetailUseCase;
import com.unihub.workshop.workshops.application.ports.out.WorkshopAssignmentRepository;
import com.unihub.workshop.workshops.application.ports.out.WorkshopRepository;
import com.unihub.workshop.workshops.domain.model.StaffAssignedWorkshop;
import com.unihub.workshop.workshops.domain.model.StaffAssignedWorkshopDetail;
import com.unihub.workshop.workshops.domain.model.Workshop;
import com.unihub.workshop.workshops.domain.model.WorkshopStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class GetStaffAssignedWorkshopDetailUseCaseImpl
    implements GetStaffAssignedWorkshopDetailUseCase
{

    private final WorkshopAssignmentRepository assignmentRepository;
    private final WorkshopRepository workshopRepository;

    @Override
    @Transactional(readOnly = true)
    public StaffAssignedWorkshopDetail execute(
        GetStaffAssignedWorkshopDetailQuery query
    ) {
        StaffAssignedWorkshop assigned = assignmentRepository
            .findAssignedWorkshopByStaffUserId(
                query.staffUserId(),
                query.workshopId()
            )
            .orElseThrow(() ->
                new NotFoundException("Assigned workshop not found.")
            );

        Workshop workshop = workshopRepository
            .findById(query.workshopId())
            .orElseThrow(() ->
                new NotFoundException("Assigned workshop not found.")
            );

        if (
            workshop.status() != WorkshopStatus.PUBLISHED &&
            workshop.status() != WorkshopStatus.COMPLETED
        ) {
            throw new NotFoundException("Assigned workshop not found.");
        }

        return new StaffAssignedWorkshopDetail(
            assigned.id(),
            assigned.title(),
            assigned.slug(),
            assigned.description(),
            assigned.coverImageUrl(),
            assigned.location(),
            assigned.startsAt(),
            assigned.endsAt(),
            assigned.timezone() != null
                ? assigned.timezone()
                : workshop.timezone(),
            workshop.status(),
            workshop.capacity(),
            assigned.organizationName(),
            assigned.assignedAt(),
            workshop.speakers()
        );
    }
}
