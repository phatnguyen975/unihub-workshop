package com.unihub.workshop.registrations.api.dto;

import java.util.UUID;

/**
 * Lightweight student identity summary exposed by {@code registrations::api}
 * for peer modules (e.g. {@code attendances}) enriching check-in previews.
 *
 * @param id student user account identifier
 * @param fullName student full name
 * @param studentNumber student institutional number
 * @param email student email address
 */
public record RegistrationStudentSummaryDto(
    UUID id,
    String fullName,
    String studentNumber,
    String email
) {}
