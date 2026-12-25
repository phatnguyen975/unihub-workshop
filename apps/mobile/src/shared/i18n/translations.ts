export type Locale = "en" | "vi";

const en = {
  "app.name": "UniHub Mobile",
  "app.staffBadge": "STAFF",
  "app.foundationSubtitle":
    "Offline-first check-in foundation is ready for feature implementation.",
  "common.loading": "Loading...",
  "common.retry": "Retry",
  "common.cancel": "Cancel",
  "common.confirm": "Confirm",
  "common.close": "Close",
  "common.offline": "Offline",
  "common.online": "Online",
  "tabs.workshops": "Workshops",
  "tabs.notifications": "Notifications",
  "tabs.account": "Account",
  "errors.network": "Network connection failed. Please check and try again.",
  "errors.unexpected": "Something went wrong. Please try again.",
  "auth.login.title": "Sign In",
  "auth.login.subtitle":
    "Sign in with your provisioned check-in staff account.",
  "auth.login.emailLabel": "Email",
  "auth.login.emailPlaceholder": "staff@university.edu",
  "auth.login.passwordLabel": "Password",
  "auth.login.passwordPlaceholder": "Enter your password",
  "auth.login.submit": "Sign In",
  "auth.login.forgotPassword": "Forgot password?",
  "auth.forgot.title": "Reset Password",
  "auth.forgot.subtitle":
    "Enter your email to receive a 6-digit verification code.",
  "auth.forgot.resetSubtitle":
    "Enter the 6-digit code from your email and choose a new password.",
  "auth.forgot.sendOtp": "Send Verification Code",
  "auth.forgot.resendOtp": "Resend Code",
  "auth.forgot.resendCooldown": "Resend Code ({{seconds}}s)",
  "auth.forgot.changeEmail": "Change Email",
  "auth.forgot.otpLabel": "Verification Code (OTP)",
  "auth.forgot.otpPlaceholder": "6-digit code",
  "auth.forgot.otpSent":
    "A verification code has been sent if the account exists.",
  "auth.forgot.submit": "Reset Password",
  "auth.forgot.otpInvalid": "Please enter the 6-digit verification code.",
  "auth.notice.passwordResetSuccess":
    "Password reset successfully. Please sign in with your new password.",
  "auth.login.showPassword": "Show password",
  "auth.login.hidePassword": "Hide password",
  "auth.tempPassword.title": "Set Your Password",
  "auth.tempPassword.subtitle":
    "Your account requires a new permanent password before continuing.",
  "auth.tempPassword.newPasswordLabel": "New Password",
  "auth.tempPassword.confirmPasswordLabel": "Confirm New Password",
  "auth.tempPassword.submit": "Update Password & Sign In",
  "auth.tempPassword.backToLogin": "Back to Sign In",
  "auth.policy.minLength": "8 to 255 characters",
  "auth.policy.upper": "At least 1 uppercase letter",
  "auth.policy.lower": "At least 1 lowercase letter",
  "auth.policy.digit": "At least 1 number",
  "auth.policy.special": "At least 1 special character (!@#$%^&*...)",
  "auth.policy.different": "Different from temporary password",
  "auth.validation.emailInvalid": "Please enter a valid email address.",
  "auth.validation.passwordRequired": "Please enter your password.",
  "auth.validation.passwordPolicy":
    "Password does not meet all security requirements.",
  "auth.validation.passwordMismatch": "Passwords do not match.",
  "auth.notice.sessionExpired":
    "Your session has expired. Please sign in again. Any unsent scans remain saved on this device.",
  "auth.notice.unsupportedRole":
    "This mobile app is for Check-in Staff only. Please use UniHub Web for student or organizer accounts.",
  "auth.notice.logoutServerFailed":
    "Signed out on this device. Server session revocation could not be confirmed and will expire automatically.",
  "auth.error.invalidCredentials": "Invalid email or password.",
  "auth.error.invalidTemporaryCredentials":
    "Invalid email or temporary password.",
  "auth.error.accountDisabled":
    "This account is disabled. Please contact your organization administrator.",
  "auth.error.temporaryPasswordRequired":
    "Mandatory password change required before signing in.",
  "auth.error.notTemporaryPassword":
    "This account no longer uses a temporary password. Please sign in normally.",
  "auth.error.accountNotFound": "No account found for this email.",
  "auth.error.retryAfterSeconds": "Try again in {{seconds}}s.",
  "auth.error.validationFailed": "Please check your input and try again.",
  "auth.error.rateLimited": "Too many attempts. Please wait and try again.",
  "auth.error.serviceUnavailable":
    "Authentication service is temporarily unavailable. Please try again.",
  "auth.offlineRestored": "Offline",
  "shell.workshopsPlaceholderTitle": "Assigned Workshops",
  "shell.workshopsPlaceholderBody":
    "Assigned workshop selection will be available in the next capability.",
  "shell.notificationsPlaceholderTitle": "Staff Notifications",
  "shell.notificationsPlaceholderBody":
    "Staff notifications will appear here once enabled.",
  "shell.account.title": "Account",
  "shell.account.signOut": "Sign Out",
  "shell.account.signedInAs": "Signed in as",
} as const;

export type TranslationKey = keyof typeof en;

const vi: Record<TranslationKey, string> = {
  "app.name": "UniHub Mobile",
  "app.staffBadge": "NHÂN VIÊN",
  "app.foundationSubtitle":
    "Nền tảng check-in ngoại tuyến đã sẵn sàng để triển khai tính năng.",
  "common.loading": "Đang tải...",
  "common.retry": "Thử lại",
  "common.cancel": "Hủy",
  "common.confirm": "Xác nhận",
  "common.close": "Đóng",
  "common.offline": "Ngoại tuyến",
  "common.online": "Trực tuyến",
  "tabs.workshops": "Workshop",
  "tabs.notifications": "Thông báo",
  "tabs.account": "Tài khoản",
  "errors.network": "Kết nối mạng thất bại. Vui lòng kiểm tra và thử lại.",
  "errors.unexpected": "Đã có lỗi xảy ra. Vui lòng thử lại.",
  "auth.login.title": "Đăng nhập",
  "auth.login.subtitle":
    "Đăng nhập bằng tài khoản nhân viên check-in được cấp.",
  "auth.login.emailLabel": "Email",
  "auth.login.emailPlaceholder": "nhanvien@university.edu",
  "auth.login.passwordLabel": "Mật khẩu",
  "auth.login.passwordPlaceholder": "Nhập mật khẩu",
  "auth.login.submit": "Đăng nhập",
  "auth.login.forgotPassword": "Quên mật khẩu?",
  "auth.forgot.title": "Đặt lại mật khẩu",
  "auth.forgot.subtitle": "Nhập email để nhận mã xác thực 6 chữ số.",
  "auth.forgot.resetSubtitle": "Nhập mã 6 chữ số từ email và đặt mật khẩu mới.",
  "auth.forgot.sendOtp": "Gửi mã xác thực",
  "auth.forgot.resendOtp": "Gửi lại mã",
  "auth.forgot.resendCooldown": "Gửi lại mã ({{seconds}}s)",
  "auth.forgot.changeEmail": "Đổi email",
  "auth.forgot.otpLabel": "Mã xác thực (OTP)",
  "auth.forgot.otpPlaceholder": "Mã 6 chữ số",
  "auth.forgot.otpSent": "Mã xác thực đã được gửi nếu tài khoản tồn tại.",
  "auth.forgot.submit": "Đặt lại mật khẩu",
  "auth.forgot.otpInvalid": "Vui lòng nhập mã xác thực gồm 6 chữ số.",
  "auth.notice.passwordResetSuccess":
    "Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.",
  "auth.login.showPassword": "Hiện mật khẩu",
  "auth.login.hidePassword": "Ẩn mật khẩu",
  "auth.tempPassword.title": "Đặt mật khẩu mới",
  "auth.tempPassword.subtitle":
    "Tài khoản cần đổi mật khẩu tạm trước khi tiếp tục sử dụng.",
  "auth.tempPassword.newPasswordLabel": "Mật khẩu mới",
  "auth.tempPassword.confirmPasswordLabel": "Xác nhận mật khẩu mới",
  "auth.tempPassword.submit": "Cập nhật & Đăng nhập",
  "auth.tempPassword.backToLogin": "Quay lại đăng nhập",
  "auth.policy.minLength": "Từ 8 đến 255 ký tự",
  "auth.policy.upper": "Ít nhất 1 chữ in hoa",
  "auth.policy.lower": "Ít nhất 1 chữ thường",
  "auth.policy.digit": "Ít nhất 1 chữ số",
  "auth.policy.special": "Ít nhất 1 ký tự đặc biệt (!@#$%^&*...)",
  "auth.policy.different": "Khác mật khẩu tạm thời",
  "auth.validation.emailInvalid": "Vui lòng nhập địa chỉ email hợp lệ.",
  "auth.validation.passwordRequired": "Vui lòng nhập mật khẩu.",
  "auth.validation.passwordPolicy": "Mật khẩu chưa đáp ứng đủ yêu cầu bảo mật.",
  "auth.validation.passwordMismatch": "Mật khẩu xác nhận không khớp.",
  "auth.notice.sessionExpired":
    "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại. Các lượt quét chưa đồng bộ vẫn được lưu trên thiết bị.",
  "auth.notice.unsupportedRole":
    "Ứng dụng di động chỉ dành cho Nhân viên check-in. Vui lòng dùng UniHub Web cho tài khoản sinh viên hoặc ban tổ chức.",
  "auth.notice.logoutServerFailed":
    "Đã đăng xuất trên thiết bị này. Không thể xác nhận thu hồi phiên trên máy chủ; phiên sẽ tự hết hạn.",
  "auth.error.invalidCredentials": "Email hoặc mật khẩu không chính xác.",
  "auth.error.invalidTemporaryCredentials":
    "Email hoặc mật khẩu tạm không chính xác.",
  "auth.error.accountDisabled":
    "Tài khoản đã bị vô hiệu hóa. Vui lòng liên hệ quản trị viên tổ chức.",
  "auth.error.temporaryPasswordRequired":
    "Cần đổi mật khẩu tạm bắt buộc trước khi đăng nhập.",
  "auth.error.notTemporaryPassword":
    "Tài khoản không còn dùng mật khẩu tạm. Vui lòng đăng nhập bình thường.",
  "auth.error.accountNotFound": "Không tìm thấy tài khoản cho email này.",
  "auth.error.retryAfterSeconds": "Vui lòng thử lại sau {{seconds}}s.",
  "auth.error.validationFailed": "Vui lòng kiểm tra lại thông tin đã nhập.",
  "auth.error.rateLimited": "Quá nhiều lần thử. Vui lòng đợi rồi thử lại.",
  "auth.error.serviceUnavailable":
    "Dịch vụ xác thực tạm thời gián đoạn. Vui lòng thử lại.",
  "auth.offlineRestored": "Ngoại tuyến",
  "shell.workshopsPlaceholderTitle": "Workshop được phân công",
  "shell.workshopsPlaceholderBody":
    "Danh sách workshop được phân công sẽ có ở tính năng tiếp theo.",
  "shell.notificationsPlaceholderTitle": "Thông báo nhân viên",
  "shell.notificationsPlaceholderBody":
    "Thông báo dành cho nhân viên sẽ hiển thị tại đây.",
  "shell.account.title": "Tài khoản",
  "shell.account.signOut": "Đăng xuất",
  "shell.account.signedInAs": "Đang đăng nhập",
};

const dictionaries: Record<Locale, Record<TranslationKey, string>> = {
  en,
  vi,
};

export function getTranslations(
  locale: Locale,
): Record<TranslationKey, string> {
  return dictionaries[locale];
}

export function translate(locale: Locale, key: TranslationKey): string {
  return dictionaries[locale][key];
}
