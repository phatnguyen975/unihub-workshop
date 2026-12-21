package com.unihub.workshop.iam.application.ports.in;

import java.util.UUID;

public interface GetOrganizationMemberUseCase {
    OrganizationMemberDetail execute(UUID organizationId, UUID memberUserId);
}
