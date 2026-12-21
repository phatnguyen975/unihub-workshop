package com.unihub.workshop.iam.application.ports.in;

import com.unihub.workshop.iam.domain.model.User;

public record OrganizationMemberDetail(
    User user,
    String organizationName,
    String studentNumber,
    String studentFaculty
) {}
