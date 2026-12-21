package com.unihub.workshop.iam.presentation.mapper;

import com.unihub.workshop.iam.application.ports.in.OrganizationMemberDetail;
import com.unihub.workshop.iam.domain.model.User;
import com.unihub.workshop.iam.presentation.dto.MemberDetailResponse;
import com.unihub.workshop.iam.presentation.dto.MemberSummaryResponse;
import com.unihub.workshop.iam.presentation.dto.ProvisionUserResponse;
import com.unihub.workshop.iam.presentation.dto.UpdateMemberStatusResponse;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface OrganizationPresentationMapper {
    @Mapping(target = "userId", source = "id")
    ProvisionUserResponse toProvisionResponse(User user);

    @Mapping(target = "userId", source = "id")
    UpdateMemberStatusResponse toStatusResponse(User user);

    @Mapping(target = "id", source = "user.id")
    @Mapping(target = "organizationId", source = "user.organizationId")
    @Mapping(target = "email", source = "user.email")
    @Mapping(target = "fullName", source = "user.fullName")
    @Mapping(target = "role", source = "user.role")
    @Mapping(target = "phoneNumber", source = "user.phoneNumber")
    @Mapping(target = "avatarUrl", source = "user.avatarUrl")
    @Mapping(target = "isActive", source = "user.isActive")
    @Mapping(target = "isTemporaryPassword", source = "user.isTemporaryPassword")
    @Mapping(target = "studentRecordId", source = "user.studentRecordId")
    @Mapping(target = "lastLoginAt", source = "user.lastLoginAt")
    @Mapping(target = "createdAt", source = "user.createdAt")
    @Mapping(target = "updatedAt", source = "user.updatedAt")
    @Mapping(target = "organizationName", source = "organizationName")
    @Mapping(target = "studentNumber", source = "studentNumber")
    @Mapping(target = "studentFaculty", source = "studentFaculty")
    MemberDetailResponse toDetailResponse(OrganizationMemberDetail detail);

    MemberSummaryResponse toSummaryResponse(User user);

    List<MemberSummaryResponse> toSummaryResponseList(List<User> users);
}
