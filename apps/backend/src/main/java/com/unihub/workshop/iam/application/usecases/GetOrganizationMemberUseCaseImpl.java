package com.unihub.workshop.iam.application.usecases;

import com.unihub.workshop.iam.application.ports.in.GetOrganizationMemberUseCase;
import com.unihub.workshop.iam.application.ports.in.OrganizationMemberDetail;
import com.unihub.workshop.iam.application.ports.out.StudentDirectoryRepository;
import com.unihub.workshop.iam.application.ports.out.UserRepository;
import com.unihub.workshop.iam.domain.model.StudentDirectory;
import com.unihub.workshop.iam.domain.model.User;
import com.unihub.workshop.shared.exception.BadRequestException;
import com.unihub.workshop.shared.exception.NotFoundException;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class GetOrganizationMemberUseCaseImpl
    implements GetOrganizationMemberUseCase
{

    private final UserRepository userRepository;
    private final StudentDirectoryRepository studentDirectoryRepository;

    @Override
    @Transactional(readOnly = true)
    public OrganizationMemberDetail execute(
        UUID organizationId,
        UUID memberUserId
    ) {
        if (organizationId == null) {
            throw new BadRequestException("organizationId must not be null");
        }
        if (memberUserId == null) {
            throw new BadRequestException("memberUserId must not be null");
        }

        User user = userRepository
            .findByIdAndOrganizationId(memberUserId, organizationId)
            .orElseThrow(() ->
                new NotFoundException("Member not found in your organization.")
            );

        String organizationName = userRepository
            .findOrganizationNameById(organizationId)
            .orElse(null);

        String studentNumber = null;
        String studentFaculty = null;
        if (user.studentRecordId() != null) {
            StudentDirectory directory = studentDirectoryRepository
                .findAllByIds(List.of(user.studentRecordId()))
                .stream()
                .filter(sd -> organizationId.equals(sd.organizationId()))
                .findFirst()
                .orElse(null);
            if (directory != null) {
                studentNumber = directory.studentNumber();
                studentFaculty = directory.faculty();
            }
        }

        return new OrganizationMemberDetail(
            user,
            organizationName,
            studentNumber,
            studentFaculty
        );
    }
}
