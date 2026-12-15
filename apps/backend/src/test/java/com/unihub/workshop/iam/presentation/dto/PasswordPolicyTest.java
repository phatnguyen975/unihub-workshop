package com.unihub.workshop.iam.presentation.dto;

import static org.assertj.core.api.Assertions.assertThat;

import com.unihub.workshop.iam.domain.PasswordPolicy;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import java.util.Set;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * Guards the shared password policy on every request DTO that carries a new
 * password, so registration, reset and temporary-password replacement cannot
 * drift apart (server user-profile-management BR-08).
 */
class PasswordPolicyTest {

    private final Validator validator =
        Validation.buildDefaultValidatorFactory().getValidator();

    private long violationsFor(String password) {
        return Stream.of(
            validator.validate(
                new RegisterRequest("policy@example.test", password, "Policy Student")
            ),
            validator.validate(
                new ResetPasswordRequest("policy@example.test", "012345", password)
            ),
            validator.validate(
                new ChangeTemporaryPasswordRequest(
                    "policy@example.test",
                    "CurrentPass1!",
                    password
                )
            )
        )
            .mapToLong(Set::size)
            .sum();
    }

    @ParameterizedTest
    @ValueSource(strings = { "Str0ng!Pass", "Str0ng@Pass", "Str0ng\"Pass" })
    void acceptsDocumentedSpecialCharacters(String password) {
        assertThat(violationsFor(password)).isZero();
    }

    @ParameterizedTest
    @ValueSource(
        strings = {
            "Str0ng_Pass1",
            "Str0ng-Pass1",
            "Str0ng Password1",
            "Str0ngPassword1",
            "StrongPassword!",
            "str0ng!pass",
            "STR0NG!PASS",
        }
    )
    void rejectsPasswordsOutsideThePolicy(String password) {
        assertThat(violationsFor(password)).isEqualTo(3);
    }

    @Test
    void exposesOnePatternForEveryFlow() {
        assertThat(PasswordPolicy.PATTERN).contains("[!@#$%^&*(),.?");
        assertThat(PasswordPolicy.MESSAGE).contains("special character");
    }
}
