package com.unihub.workshop.iam.presentation.controllers;

import com.unihub.workshop.iam.application.ports.in.ActivateAccountUseCase;
import com.unihub.workshop.iam.application.ports.in.ChangeTemporaryPasswordUseCase;
import com.unihub.workshop.iam.application.ports.in.GetActiveSessionsUseCase;
import com.unihub.workshop.iam.application.ports.in.LoginUseCase;
import com.unihub.workshop.iam.application.ports.in.LogoutUseCase;
import com.unihub.workshop.iam.application.ports.in.RefreshTokenUseCase;
import com.unihub.workshop.iam.application.ports.in.RegisterUserUseCase;
import com.unihub.workshop.iam.application.ports.in.ResendOtpUseCase;
import com.unihub.workshop.iam.application.ports.in.ResetPasswordUseCase;
import com.unihub.workshop.iam.application.ports.in.RevokeAllOtherSessionsUseCase;
import com.unihub.workshop.iam.application.ports.in.RevokeSessionUseCase;
import com.unihub.workshop.iam.application.ports.out.UserRepository;
import com.unihub.workshop.iam.domain.model.ActiveSession;
import com.unihub.workshop.iam.presentation.dto.ActivateAccountRequest;
import com.unihub.workshop.iam.presentation.dto.ChangeTemporaryPasswordRequest;
import com.unihub.workshop.iam.presentation.dto.LoginRequest;
import com.unihub.workshop.iam.presentation.dto.LoginResponse;
import com.unihub.workshop.iam.presentation.dto.LogoutRequest;
import com.unihub.workshop.iam.presentation.dto.PublicKeyResponse;
import com.unihub.workshop.iam.presentation.dto.RefreshTokenRequest;
import com.unihub.workshop.iam.presentation.dto.RefreshTokenResponse;
import com.unihub.workshop.iam.presentation.dto.RegisterRequest;
import com.unihub.workshop.iam.presentation.dto.RegisterResponse;
import com.unihub.workshop.iam.presentation.dto.ResendOtpRequest;
import com.unihub.workshop.iam.presentation.dto.ResetPasswordRequest;
import com.unihub.workshop.iam.presentation.dto.SessionItemResponse;
import com.unihub.workshop.iam.presentation.mapper.AuthPresentationMapper;
import com.unihub.workshop.shared.pagination.CursorPage;
import com.unihub.workshop.shared.pagination.PageResponse;
import com.unihub.workshop.shared.security.PublicKeyService;
import com.unihub.workshop.shared.security.SecurityContextUtils;
import com.unihub.workshop.shared.web.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final LoginUseCase loginUseCase;
    private final RefreshTokenUseCase refreshTokenUseCase;
    private final LogoutUseCase logoutUseCase;
    private final PublicKeyService publicKeyService;
    private final RegisterUserUseCase registerUserUseCase;
    private final ActivateAccountUseCase activateAccountUseCase;
    private final ResendOtpUseCase resendOtpUseCase;
    private final ResetPasswordUseCase resetPasswordUseCase;
    private final ChangeTemporaryPasswordUseCase changeTemporaryPasswordUseCase;
    private final GetActiveSessionsUseCase getActiveSessionsUseCase;
    private final RevokeSessionUseCase revokeSessionUseCase;
    private final RevokeAllOtherSessionsUseCase revokeAllOtherSessionsUseCase;
    private final AuthPresentationMapper authMapper;
    private final UserRepository userRepository;

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<RegisterResponse> register(
        @Valid @RequestBody RegisterRequest request
    ) {
        UUID userId = registerUserUseCase.register(
            request.email(),
            request.password(),
            request.fullName()
        );
        return ApiResponse.success(
            new RegisterResponse(userId),
            "Registration successful. Please check your email for the activation code."
        );
    }

    @PostMapping("/activate")
    public ApiResponse<Void> activate(
        @Valid @RequestBody ActivateAccountRequest request
    ) {
        activateAccountUseCase.activate(request.email(), request.otp());
        return ApiResponse.success(
            null,
            "Account activated successfully. You may now log in."
        );
    }

    @PostMapping("/otp/resend")
    public ApiResponse<Void> resendOtp(
        @Valid @RequestBody ResendOtpRequest request
    ) {
        resendOtpUseCase.resendOtp(request.email(), request.purpose());
        return ApiResponse.success(
            null,
            "A verification code has been sent to your email."
        );
    }

    @PostMapping("/password/reset")
    public ApiResponse<Void> resetPassword(
        @Valid @RequestBody ResetPasswordRequest request
    ) {
        resetPasswordUseCase.resetPassword(
            request.email(),
            request.otp(),
            request.newPassword()
        );
        return ApiResponse.success(
            null,
            "Password reset successfully. Please sign in with your new password."
        );
    }

    @PostMapping("/password/temporary")
    public ApiResponse<LoginResponse> changeTemporaryPassword(
        @Valid @RequestBody ChangeTemporaryPasswordRequest request,
        HttpServletRequest httpRequest
    ) {
        ChangeTemporaryPasswordUseCase.ChangeTemporaryPasswordResult result =
            changeTemporaryPasswordUseCase.changeTemporaryPassword(
                request.email(),
                request.currentPassword(),
                request.newPassword(),
                httpRequest.getHeader("User-Agent"),
                httpRequest.getRemoteAddr()
            );

        return ApiResponse.success(
            enrichOrganizationName(authMapper.toLoginResponse(result)),
            "Password updated successfully. Welcome to UniHub!"
        );
    }

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(
        @Valid @RequestBody LoginRequest request,
        HttpServletRequest httpRequest
    ) {
        LoginUseCase.LoginResult result = loginUseCase.login(
            request.email(),
            request.password(),
            httpRequest.getHeader("User-Agent"),
            httpRequest.getRemoteAddr()
        );

        return ApiResponse.success(
            enrichOrganizationName(authMapper.toLoginResponse(result)),
            "Login successful"
        );
    }

    @PostMapping("/refresh")
    public ApiResponse<RefreshTokenResponse> refresh(
        @Valid @RequestBody RefreshTokenRequest request,
        HttpServletRequest httpRequest
    ) {
        RefreshTokenUseCase.RefreshResult result = refreshTokenUseCase.refresh(
            request.refreshToken(),
            httpRequest.getHeader("User-Agent"),
            httpRequest.getRemoteAddr()
        );

        return ApiResponse.success(
            authMapper.toRefreshTokenResponse(result),
            "Token refreshed"
        );
    }

    @GetMapping("/public-key")
    @PreAuthorize("hasRole('STAFF')")
    public ApiResponse<PublicKeyResponse> getPublicKey() {
        return ApiResponse.success(
            new PublicKeyResponse(
                publicKeyService.getKeyId(),
                publicKeyService.getPublicKeyPem(),
                publicKeyService.getIssuedAt()
            ),
            "Public key retrieved successfully"
        );
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
        @RequestBody(required = false) @Valid LogoutRequest request,
        Authentication authentication
    ) {
        String refreshToken = request != null ? request.refreshToken() : null;
        UUID userId = SecurityContextUtils.extractUserId(authentication);
        String jti = SecurityContextUtils.extractJti(authentication);
        Instant exp = SecurityContextUtils.extractExpiration(authentication);

        logoutUseCase.logout(jti, exp, userId, refreshToken);

        return ResponseEntity.noContent().build();
    }

    @GetMapping("/sessions")
    public ApiResponse<PageResponse<SessionItemResponse>> getActiveSessions(
        @RequestParam(required = false) String cursor,
        @RequestParam(required = false, defaultValue = "20") Integer size,
        Authentication authentication
    ) {
        UUID userId = SecurityContextUtils.extractUserId(authentication);
        UUID currentSessionId = SecurityContextUtils.extractSessionId(
            authentication
        );

        CursorPage<ActiveSession> page =
            getActiveSessionsUseCase.getActiveSessions(
                userId,
                currentSessionId,
                cursor,
                size
            );
        List<SessionItemResponse> items = authMapper.toSessionItemList(
            page.items()
        );

        PageResponse<SessionItemResponse> response = PageResponse.of(
            items,
            page.nextCursor(),
            page.hasMore()
        );

        return ApiResponse.success(response, "Active sessions retrieved");
    }

    @DeleteMapping("/sessions/{id}")
    public ResponseEntity<Void> revokeSession(
        @PathVariable UUID id,
        Authentication authentication
    ) {
        UUID userId = SecurityContextUtils.extractUserId(authentication);
        UUID currentSessionId = SecurityContextUtils.extractSessionId(
            authentication
        );
        String currentJti = SecurityContextUtils.extractJti(authentication);
        Instant exp = SecurityContextUtils.extractExpiration(authentication);

        revokeSessionUseCase.revokeSession(
            userId,
            id,
            currentSessionId,
            currentJti,
            exp
        );

        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/sessions")
    public ResponseEntity<Void> revokeAllOtherSessions(
        Authentication authentication
    ) {
        UUID userId = SecurityContextUtils.extractUserId(authentication);
        UUID currentSessionId = SecurityContextUtils.extractSessionId(
            authentication
        );

        revokeAllOtherSessionsUseCase.revokeAllOtherSessions(
            userId,
            currentSessionId
        );

        return ResponseEntity.noContent().build();
    }

    private LoginResponse enrichOrganizationName(LoginResponse response) {
        if (
            response == null ||
            response.user() == null ||
            response.user().organizationId() == null
        ) {
            return response;
        }
        String orgName = userRepository
            .findOrganizationNameById(response.user().organizationId())
            .orElse(null);
        if (orgName == null || orgName.isBlank()) {
            return response;
        }
        return new LoginResponse(
            response.accessToken(),
            response.refreshToken(),
            response.tokenType(),
            response.expiresIn(),
            response.user().withOrganizationName(orgName)
        );
    }
}
