package com.unihub.workshop.iam.domain;

/**
 * The single password-strength policy shared by registration, password reset,
 * temporary-password replacement and authenticated password change.
 *
 * <p>Keeping one constant prevents the flows from drifting apart (server
 * {@code user-profile-management} BR-08). The special-character set matches the
 * approved client capability specs.
 */
public final class PasswordPolicy {

    /** At least one uppercase, lowercase, digit and documented special character. */
    public static final String PATTERN =
        "^(?=.*[0-9])(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*(),.?\":{}|<>]).+$";

    public static final String MESSAGE =
        "Password must contain at least one uppercase letter, one lowercase letter, one digit, and one special character";

    private PasswordPolicy() {}
}
