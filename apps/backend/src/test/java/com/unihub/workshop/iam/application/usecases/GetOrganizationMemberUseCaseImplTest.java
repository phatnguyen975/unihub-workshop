package com.unihub.workshop.iam.application.usecases;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

import com.unihub.workshop.iam.application.ports.in.OrganizationMemberDetail;
import com.unihub.workshop.iam.application.ports.out.StudentDirectoryRepository;
import com.unihub.workshop.iam.application.ports.out.UserRepository;
import com.unihub.workshop.iam.domain.model.StudentDirectory;
import com.unihub.workshop.iam.domain.model.User;
import com.unihub.workshop.iam.domain.model.UserRole;
import com.unihub.workshop.shared.exception.BadRequestException;
import com.unihub.workshop.shared.exception.NotFoundException;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class GetOrganizationMemberUseCaseImplTest {

    private UserRepository userRepository;
    private StudentDirectoryRepository studentDirectoryRepository;
    private GetOrganizationMemberUseCaseImpl useCase;

    private static final UUID ORG_ID = UUID.randomUUID();
    private static final UUID USER_ID = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        userRepository = mock(UserRepository.class);
        studentDirectoryRepository = mock(StudentDirectoryRepository.class);
        useCase = new GetOrganizationMemberUseCaseImpl(
            userRepository,
            studentDirectoryRepository
        );
    }

    @Test
    void shouldThrowBadRequest_whenOrganizationIdIsNull() {
        assertThatThrownBy(() -> useCase.execute(null, USER_ID))
            .isInstanceOf(BadRequestException.class)
            .hasMessage("organizationId must not be null");

        verifyNoInteractions(userRepository);
    }

    @Test
    void shouldThrowBadRequest_whenMemberUserIdIsNull() {
        assertThatThrownBy(() -> useCase.execute(ORG_ID, null))
            .isInstanceOf(BadRequestException.class)
            .hasMessage("memberUserId must not be null");

        verifyNoInteractions(userRepository);
    }

    @Test
    void shouldThrowNotFound_whenMemberNotFoundInOrganization() {
        when(
            userRepository.findByIdAndOrganizationId(USER_ID, ORG_ID)
        ).thenReturn(Optional.empty());

        assertThatThrownBy(() -> useCase.execute(ORG_ID, USER_ID))
            .isInstanceOf(NotFoundException.class)
            .hasMessage("Member not found in your organization.");

        verify(userRepository).findByIdAndOrganizationId(USER_ID, ORG_ID);
        verifyNoMoreInteractions(userRepository);
    }

    @Test
    void shouldThrowNotFound_whenMemberBelongsToDifferentOrganization() {
        // Even if user exists globally, query by (userId, callerOrgId) returns empty
        when(
            userRepository.findByIdAndOrganizationId(USER_ID, ORG_ID)
        ).thenReturn(Optional.empty());

        assertThatThrownBy(() -> useCase.execute(ORG_ID, USER_ID))
            .isInstanceOf(NotFoundException.class)
            .hasMessage("Member not found in your organization.");

        verify(userRepository).findByIdAndOrganizationId(USER_ID, ORG_ID);
        verifyNoMoreInteractions(userRepository);
    }

    @Test
    void shouldReturnUser_whenMemberExistsInOrganization() {
        Instant now = Instant.now();
        User member = new User(
            USER_ID,
            ORG_ID,
            UserRole.STAFF,
            "alice@techclub.org",
            "+84901234567",
            "hash",
            "Alice Nguyen",
            null,
            true,
            false,
            now,
            null,
            now,
            now,
            null,
            null
        );

        when(
            userRepository.findByIdAndOrganizationId(USER_ID, ORG_ID)
        ).thenReturn(Optional.of(member));
        when(userRepository.findOrganizationNameById(ORG_ID)).thenReturn(
            Optional.of("Tech Club")
        );

        OrganizationMemberDetail result = useCase.execute(ORG_ID, USER_ID);

        assertThat(result).isNotNull();
        assertThat(result.user().id()).isEqualTo(USER_ID);
        assertThat(result.user().organizationId()).isEqualTo(ORG_ID);
        assertThat(result.user().email()).isEqualTo("alice@techclub.org");
        assertThat(result.user().role()).isEqualTo(UserRole.STAFF);
        assertThat(result.organizationName()).isEqualTo("Tech Club");
        assertThat(result.studentNumber()).isNull();
        assertThat(result.studentFaculty()).isNull();

        verify(userRepository).findByIdAndOrganizationId(USER_ID, ORG_ID);
        verify(userRepository).findOrganizationNameById(ORG_ID);
        verifyNoMoreInteractions(userRepository);
        verifyNoInteractions(studentDirectoryRepository);
    }

    @Test
    void shouldReturnStudentMetadata_whenStudentRecordIsLinked() {
        Instant now = Instant.now();
        UUID studentRecordId = UUID.randomUUID();
        User student = new User(
            USER_ID,
            ORG_ID,
            UserRole.STUDENT,
            "student@techclub.org",
            null,
            "hash",
            "Student One",
            null,
            true,
            false,
            now,
            studentRecordId,
            now,
            now,
            null,
            null
        );
        StudentDirectory directory = StudentDirectory.builder()
            .id(studentRecordId)
            .organizationId(ORG_ID)
            .studentNumber("SE123456")
            .email("student@techclub.org")
            .fullName("Student One")
            .faculty("Software Engineering")
            .status("ACTIVE")
            .build();

        when(
            userRepository.findByIdAndOrganizationId(USER_ID, ORG_ID)
        ).thenReturn(Optional.of(student));
        when(userRepository.findOrganizationNameById(ORG_ID)).thenReturn(
            Optional.of("Tech Club")
        );
        when(
            studentDirectoryRepository.findAllByIds(List.of(studentRecordId))
        ).thenReturn(List.of(directory));

        OrganizationMemberDetail result = useCase.execute(ORG_ID, USER_ID);

        assertThat(result.organizationName()).isEqualTo("Tech Club");
        assertThat(result.studentNumber()).isEqualTo("SE123456");
        assertThat(result.studentFaculty()).isEqualTo("Software Engineering");
    }

    @Test
    void shouldReturnUser_whenMemberHasNullableFieldsAsNull() {
        Instant now = Instant.now();
        User member = new User(
            USER_ID,
            ORG_ID,
            UserRole.ORGANIZER,
            "bob@techclub.org",
            null,
            "hash",
            "Bob Organizer",
            null,
            true,
            false,
            null,
            null,
            now,
            now,
            null,
            null
        );

        when(
            userRepository.findByIdAndOrganizationId(USER_ID, ORG_ID)
        ).thenReturn(Optional.of(member));
        when(userRepository.findOrganizationNameById(ORG_ID)).thenReturn(
            Optional.empty()
        );

        OrganizationMemberDetail result = useCase.execute(ORG_ID, USER_ID);

        assertThat(result).isNotNull();
        assertThat(result.user().id()).isEqualTo(USER_ID);
        assertThat(result.user().phoneNumber()).isNull();
        assertThat(result.user().avatarUrl()).isNull();
        assertThat(result.user().lastLoginAt()).isNull();
        assertThat(result.user().studentRecordId()).isNull();
        assertThat(result.organizationName()).isNull();
        assertThat(result.studentNumber()).isNull();
        assertThat(result.studentFaculty()).isNull();

        verify(userRepository).findByIdAndOrganizationId(USER_ID, ORG_ID);
        verify(userRepository).findOrganizationNameById(ORG_ID);
        verifyNoMoreInteractions(userRepository);
        verifyNoInteractions(studentDirectoryRepository);
    }

    @Test
    void shouldPropagateException_whenRepositoryThrowsException() {
        when(
            userRepository.findByIdAndOrganizationId(USER_ID, ORG_ID)
        ).thenThrow(new RuntimeException("Database connection failure"));

        assertThatThrownBy(() -> useCase.execute(ORG_ID, USER_ID))
            .isInstanceOf(RuntimeException.class)
            .hasMessage("Database connection failure");

        verify(userRepository).findByIdAndOrganizationId(USER_ID, ORG_ID);
        verifyNoMoreInteractions(userRepository);
    }
}
