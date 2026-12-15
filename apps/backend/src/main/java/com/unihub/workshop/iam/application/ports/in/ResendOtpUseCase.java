package com.unihub.workshop.iam.application.ports.in;

public interface ResendOtpUseCase {
    void resendOtp(String email, String purpose);
}
