package com.unihub.workshop.workshops.application.usecases;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.unihub.workshop.shared.exception.NotFoundException;
import com.unihub.workshop.workshops.application.ports.in.GetStaffAssignedWorkshopDetailQuery;
import com.unihub.workshop.workshops.application.ports.out.WorkshopAssignmentRepository;
import com.unihub.workshop.workshops.application.ports.out.WorkshopRepository;
import com.unihub.workshop.workshops.domain.model.StaffAssignedWorkshop;
import com.unihub.workshop.workshops.domain.model.StaffAssignedWorkshopDetail;
import com.unihub.workshop.workshops.domain.model.Workshop;
import com.unihub.workshop.workshops.domain.model.WorkshopStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class GetStaffAssignedWorkshopDetailUseCaseImplTest {

    private WorkshopAssignmentRepository assignmentRepository;
    private WorkshopRepository workshopRepository;
    private GetStaffAssignedWorkshopDetailUseCaseImpl useCase;

    private static final UUID STAFF_ID = UUID.randomUUID();
    private static final UUID WORKSHOP_ID = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        assignmentRepository = mock(WorkshopAssignmentRepository.class);
        workshopRepository = mock(WorkshopRepository.class);
        useCase = new GetStaffAssignedWorkshopDetailUseCaseImpl(
            assignmentRepository,
            workshopRepository
        );
    }

    @Test
    void returnsDetailForCompletedAssignedWorkshop() {
        Instant startsAt = Instant.parse("2026-10-10T09:00:00Z");
        Instant endsAt = Instant.parse("2026-10-10T11:00:00Z");
        Instant assignedAt = Instant.parse("2026-10-01T08:00:00Z");

        StaffAssignedWorkshop assigned = new StaffAssignedWorkshop(
            WORKSHOP_ID,
            "AI Intro",
            "ai-intro",
            "Hands-on session",
            null,
            "Room 101",
            startsAt,
            endsAt,
            "Asia/Ho_Chi_Minh",
            WorkshopStatus.COMPLETED,
            "CS Faculty",
            assignedAt
        );
        Workshop workshop = Workshop.builder()
            .id(WORKSHOP_ID)
            .status(WorkshopStatus.COMPLETED)
            .timezone("Asia/Ho_Chi_Minh")
            .capacity(120)
            .speakers(List.of())
            .build();

        when(
            assignmentRepository.findAssignedWorkshopByStaffUserId(
                STAFF_ID,
                WORKSHOP_ID
            )
        ).thenReturn(Optional.of(assigned));
        when(workshopRepository.findById(WORKSHOP_ID)).thenReturn(
            Optional.of(workshop)
        );

        StaffAssignedWorkshopDetail detail = useCase.execute(
            new GetStaffAssignedWorkshopDetailQuery(STAFF_ID, WORKSHOP_ID)
        );

        assertThat(detail.id()).isEqualTo(WORKSHOP_ID);
        assertThat(detail.status()).isEqualTo(WorkshopStatus.COMPLETED);
        assertThat(detail.timezone()).isEqualTo("Asia/Ho_Chi_Minh");
        assertThat(detail.capacity()).isEqualTo(120);
        assertThat(detail.organizationName()).isEqualTo("CS Faculty");
    }

    @Test
    void throwsNotFoundWhenUnassigned() {
        when(
            assignmentRepository.findAssignedWorkshopByStaffUserId(
                STAFF_ID,
                WORKSHOP_ID
            )
        ).thenReturn(Optional.empty());

        assertThatThrownBy(() ->
            useCase.execute(
                new GetStaffAssignedWorkshopDetailQuery(STAFF_ID, WORKSHOP_ID)
            )
        ).isInstanceOf(NotFoundException.class);
    }

    @Test
    void throwsNotFoundWhenWorkshopCanceled() {
        StaffAssignedWorkshop assigned = new StaffAssignedWorkshop(
            WORKSHOP_ID,
            "AI Intro",
            "ai-intro",
            null,
            null,
            "Room 101",
            Instant.parse("2026-10-10T09:00:00Z"),
            Instant.parse("2026-10-10T11:00:00Z"),
            "Asia/Ho_Chi_Minh",
            WorkshopStatus.PUBLISHED,
            "CS Faculty",
            Instant.parse("2026-10-01T08:00:00Z")
        );
        Workshop canceled = Workshop.builder()
            .id(WORKSHOP_ID)
            .status(WorkshopStatus.CANCELED)
            .build();

        when(
            assignmentRepository.findAssignedWorkshopByStaffUserId(
                STAFF_ID,
                WORKSHOP_ID
            )
        ).thenReturn(Optional.of(assigned));
        when(workshopRepository.findById(WORKSHOP_ID)).thenReturn(
            Optional.of(canceled)
        );

        assertThatThrownBy(() ->
            useCase.execute(
                new GetStaffAssignedWorkshopDetailQuery(STAFF_ID, WORKSHOP_ID)
            )
        ).isInstanceOf(NotFoundException.class);
    }
}
