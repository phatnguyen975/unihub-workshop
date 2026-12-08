package com.unihub.workshop.iam.presentation.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ResendOtpRequest(
    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email format")
    @Size(max = 254, message = "Email must not exceed 254 characters")
    String email,

    @Pattern(
        regexp = "ACTIVATION|PASSWORD_RESET",
        message = "Purpose must be ACTIVATION or PASSWORD_RESET"
    )
    String purpose
) {
    public ResendOtpRequest {
        email = email != null ? email.trim() : null;
    }
}
