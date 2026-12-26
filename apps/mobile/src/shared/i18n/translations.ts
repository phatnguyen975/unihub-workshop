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
  "workshops.title": "Assigned Workshops",
  "workshops.searchPlaceholder": "Search title, location...",
  "workshops.clearSearch": "Clear search",
  "workshops.filter.upcoming": "Upcoming",
  "workshops.filter.today": "Today",
  "workshops.filter.published": "Published",
  "workshops.filter.completed": "Completed",
  "workshops.filter.all": "All",
  "workshops.status.published": "Published",
  "workshops.status.completed": "Completed",
  "workshops.empty.noAssignments":
    "No workshops are assigned to your account yet.",
  "workshops.empty.noMatches":
    "No workshops match your current search or filter.",
  "workshops.empty.clearFilters": "Clear Filters",
  "workshops.cache.banner": "Showing cached data · Updated {{time}}",
  "workshops.cache.emptyOffline":
    "No cached workshops available while offline.",
  "workshops.error.unavailable":
    "This workshop is unavailable or no longer assigned to you.",
  "workshops.error.forbidden":
    "Only assigned Check-in Staff can access this list.",
  "workshops.error.rateLimited":
    "Too many requests. Please wait and try again.",
  "workshops.error.serviceUnavailable":
    "Workshop service is temporarily unavailable.",
  "workshops.error.invalidRequest":
    "Unable to load workshops with the current request.",
  "workshops.workspace.tabOverview": "Overview",
  "workshops.workspace.tabQueue": "Queue",
  "workshops.workspace.tabStatus": "Status",
  "workshops.workspace.capacity": "Capacity: {{count}}",
  "workshops.workspace.description": "Description",
  "workshops.workspace.speakers": "Speakers",
  "workshops.workspace.noSpeakers": "No speakers listed.",
  "workshops.workspace.prepPlaceholderTitle": "Offline Readiness",
  "workshops.workspace.prepPlaceholderBody":
    "Offline key download and readiness checks will be enabled in the next capability.",
  "workshops.workspace.queuePlaceholderBody":
    "Offline attendance queue and sync reconciliation will appear here.",
  "workshops.workspace.statusPlaceholderBody":
    "Confirmed and pending attendance totals will appear here.",
  "workshops.workspace.backToList": "Back to Workshops",
  "attendance.prep.readyTitle": "Ready for Offline",
  "attendance.prep.readyBody":
    "Verification key and workshop snapshot are cached on this device.",
  "attendance.prep.needsPrepTitle": "Preparation Required",
  "attendance.prep.needsPrepBody":
    "Download the verification key and latest workshop data before checking in offline.",
  "attendance.prep.staleTitle": "Offline Cache Stale",
  "attendance.prep.staleBody":
    "Saved data is older than 24 hours. Refresh when online for the latest details.",
  "attendance.prep.failedTitle": "Preparation Failed",
  "attendance.prep.completedTitle": "Workshop Completed",
  "attendance.prep.completedBody":
    "Offline check-in preparation is not required for completed workshops.",
  "attendance.prep.missingKey": "Verification key not downloaded yet.",
  "attendance.prep.missingWorkshop": "Workshop snapshot not cached yet.",
  "attendance.prep.keyFingerprint": "Key ID",
  "attendance.prep.keyFetchedAt": "Key updated",
  "attendance.prep.workshopSyncedAt": "Workshop synced",
  "attendance.prep.ctaPrepare": "Prepare for Offline",
  "attendance.prep.ctaRefresh": "Refresh Offline Data",
  "attendance.prep.ctaRetry": "Retry Preparation",
  "attendance.prep.ctaStartScan": "Start QR Check-in",
  "attendance.prep.scanComingSoon":
    "QR scanner will be enabled in the next capability.",
  "attendance.prep.retainedCacheNotice":
    "Previous valid offline cache is still retained on this device.",
  "attendance.prep.offlineDisabledNotice": "Reconnect to download or refresh.",
  "attendance.prep.failedStepKey": "Failed step: verification key.",
  "attendance.prep.failedStepWorkshop": "Failed step: workshop details.",
  "attendance.prep.failedStepBoth":
    "Failed steps: verification key and workshop details.",
  "attendance.prep.error.forbidden":
    "Only Check-in Staff can download offline verification keys.",
  "attendance.prep.error.rateLimited":
    "Too many preparation attempts. Please wait and try again.",
  "attendance.prep.error.serviceUnavailable":
    "Verification key service is temporarily unavailable.",
  "attendance.prep.error.invalidKey":
    "Received an invalid verification key from the server.",
  "attendance.capture.title": "QR Check-in",
  "attendance.capture.alignHint": "Align the student QR code inside the frame",
  "attendance.capture.torchOn": "Turn flashlight on",
  "attendance.capture.torchOff": "Turn flashlight off",
  "attendance.capture.close": "Close scanner",
  "attendance.capture.staleBanner":
    "Offline cache is older than 24h — refresh when online.",
  "attendance.capture.counterRecorded": "Locally Recorded",
  "attendance.capture.counterPending": "Pending Sync",
  "attendance.capture.result.recordedTitle": "Recorded locally — Pending sync",
  "attendance.capture.result.recordedMeta": "Ticket #{{shortId}}",
  "attendance.capture.result.duplicateTitle": "Already scanned on this device",
  "attendance.capture.result.duplicateMeta": "First scanned at {{time}}",
  "attendance.capture.result.wrongWorkshop": "Wrong workshop ticket",
  "attendance.capture.result.invalidSignature": "Invalid ticket signature",
  "attendance.capture.result.invalidFormat": "Unrecognized QR code",
  "attendance.capture.result.missingKey":
    "Verification key unavailable — Prepare workshop first",
  "attendance.capture.result.storageError":
    "Could not save scan — Please try again",
  "attendance.capture.permission.title": "Camera access required",
  "attendance.capture.permission.body":
    "Allow camera access to scan student workshop QR tickets offline.",
  "attendance.capture.permission.deniedBody":
    "Camera permission is blocked. Open device settings to enable it.",
  "attendance.capture.permission.grant": "Grant Permission",
  "attendance.capture.permission.openSettings": "Open Device Settings",
  "attendance.capture.permission.back": "Back to Workspace",
  "attendance.capture.offlineBanner":
    "Offline — {{count}} scans waiting to sync",
  "attendance.capture.offlineOnlyBanner": "Offline — Scans saved locally",
  "attendance.capture.pendingBanner": "{{count}} scans pending sync",
  "attendance.sync.summaryPending": "Pending",
  "attendance.sync.summarySynced": "Synced",
  "attendance.sync.summaryIssues": "Issues",
  "attendance.sync.ctaSyncNow": "Sync Now",
  "attendance.sync.ctaRetryFailed": "Retry Failed",
  "attendance.sync.syncingProgress": "Syncing {{done}}/{{total}}...",
  "attendance.sync.offlineHelper": "Connect to the internet to sync scans.",
  "attendance.sync.filter.all": "All",
  "attendance.sync.filter.pending": "Pending",
  "attendance.sync.filter.synced": "Synced",
  "attendance.sync.filter.issues": "Issues",
  "attendance.sync.status.PENDING": "Pending",
  "attendance.sync.status.SUCCESS": "Synced",
  "attendance.sync.status.ALREADY_USED": "Already Used",
  "attendance.sync.status.INVALID_TICKET": "Invalid Ticket",
  "attendance.sync.status.FAILED": "Failed",
  "attendance.sync.ticketLabel": "Ticket #{{shortId}}",
  "attendance.sync.emptyTitle": "No scans recorded yet",
  "attendance.sync.emptyBody":
    "Scan student QR codes to build your offline check-in queue.",
  "attendance.sync.emptyFilteredTitle": "No scans match this filter",
  "attendance.sync.emptyFilteredReset": "Show All",
  "attendance.sync.resultBanner": "{{synced}} synced, {{issues}} issues.",
  "attendance.sync.resultAllSynced": "{{synced}} scans synced to server.",
  "attendance.sync.error.network":
    "Connection lost during sync. Failed scans are kept on this device for retry.",
  "attendance.sync.error.badRequest":
    "Sync request could not be processed. Please retry.",
  "attendance.sync.error.forbidden":
    "You are not assigned to this workshop. Local scans are preserved.",
  "attendance.sync.error.notFound":
    "This workshop is no longer available. Local scans are preserved.",
  "attendance.sync.error.inFlight":
    "A sync batch is already being processed. Please wait and retry.",
  "attendance.sync.error.conflict":
    "Sync request conflicted with a previous attempt. Tap Retry to re-send safely.",
  "attendance.sync.error.workshopIneligible":
    "Attendance cannot be synced for a draft or canceled workshop. Local scans are preserved.",
  "attendance.sync.error.validation":
    "The sync batch could not be validated. Please try again.",
  "attendance.sync.error.rateLimited":
    "Too many sync requests. Please wait before retrying.",
  "attendance.sync.error.serverUnavailable":
    "Sync service is temporarily unavailable. Local scans are preserved.",
  "attendance.sync.error.invalidResponse":
    "Received an unexpected sync response from the server. Please retry.",
  "attendance.monitoring.serverConfirmed": "Server Confirmed",
  "attendance.monitoring.localPending": "Local Pending",
  "attendance.monitoring.localPendingDisclaimer":
    "Not yet included in server total",
  "attendance.monitoring.viewQueue": "View queue",
  "attendance.monitoring.confirmedRatio": "{{confirmed}} confirmed",
  "attendance.monitoring.capacityRatio": "Capacity {{capacity}}",
  "attendance.monitoring.percentage": "{{value}}% checked in",
  "attendance.monitoring.liveBadge": "Live",
  "attendance.monitoring.reconnectingBadge": "Reconnecting",
  "attendance.monitoring.offlineBadge": "Offline",
  "attendance.monitoring.updatedAt": "Updated {{time}}",
  "attendance.monitoring.offlineBanner": "Offline — Showing last synced data",
  "attendance.monitoring.offlineNoCache":
    "Offline — No synced server summary yet. Connect to refresh.",
  "attendance.monitoring.refresh": "Refresh",
  "attendance.monitoring.refreshing": "Refreshing...",
  "attendance.monitoring.recentTitle": "Recent Check-ins",
  "attendance.monitoring.recentEmpty": "No confirmed check-ins yet.",
  "attendance.monitoring.ticketFallback": "Ticket #{{shortId}}",
  "attendance.monitoring.liveOverrideHint":
    "Live count updated ahead of replica summary.",
  "attendance.monitoring.error.network":
    "Connection lost. Showing last known attendance data.",
  "attendance.monitoring.error.badRequest":
    "Unable to load attendance for this workshop identifier.",
  "attendance.monitoring.error.forbidden":
    "You are not assigned to view attendance for this workshop. Local scans are preserved.",
  "attendance.monitoring.error.notFound":
    "This workshop is no longer available. Local scans are preserved.",
  "attendance.monitoring.error.rateLimited":
    "Too many refresh requests. Please wait before retrying.",
  "attendance.monitoring.error.serverUnavailable":
    "Attendance summary is temporarily unavailable. Please retry.",
  "attendance.monitoring.error.invalidResponse":
    "Received an unexpected attendance summary from the server.",
  "notifications.title": "Notifications",
  "notifications.markAllRead": "Mark all read",
  "notifications.markingAllRead": "Updating...",
  "notifications.markAllReadSuccess": "All notifications marked as read.",
  "notifications.markAllReadNone": "All notifications are already read.",
  "notifications.filter.all": "All",
  "notifications.filter.unread": "Unread",
  "notifications.filter.unreadCount": "Unread ({{count}})",
  "notifications.loadMore": "Load more",
  "notifications.loadingMore": "Loading more...",
  "notifications.empty.all": "No notifications yet.",
  "notifications.empty.unread": "No unread notifications.",
  "notifications.empty.clearFilter": "Show all notifications",
  "notifications.offlineBanner": "Offline — Showing cached data",
  "notifications.offlineNoCache":
    "Offline — No cached notifications yet. Connect to load.",
  "notifications.updatedAt": "Updated {{time}}",
  "notifications.badge.unread": "Unread",
  "notifications.badge.read": "Read",
  "notifications.accessibility.markAllRead": "Mark all notifications as read",
  "notifications.accessibility.openWorkshop": "Open workshop workspace",
  "notifications.notice.workshopOffline":
    "This workshop is unavailable offline. Connect to load details.",
  "notifications.notice.workshopUnassigned":
    "This workshop is no longer assigned to you.",
  "notifications.event.staffAssignedTitle": "Assigned to workshop",
  "notifications.event.staffAssignedBody":
    "You have been assigned to {{workshopTitle}}.",
  "notifications.event.workshopRescheduledTitle": "Workshop rescheduled",
  "notifications.event.workshopRescheduledBody":
    "Schedule updated for {{workshopTitle}}.",
  "notifications.event.workshopCancelledTitle": "Workshop cancelled",
  "notifications.event.workshopCancelledBody":
    "{{workshopTitle}} has been cancelled.",
  "notifications.event.userStatusTitle": "Account update",
  "notifications.event.genericTitle": "Workshop notification",
  "notifications.event.genericBody":
    "Open notifications to view the latest update.",
  "notifications.error.network":
    "Connection lost. Showing cached notifications if available.",
  "notifications.error.badRequest":
    "Unable to load notifications. Refreshing from the latest page.",
  "notifications.error.forbidden":
    "You do not have permission to access this notification.",
  "notifications.error.notFound": "This notification is no longer available.",
  "notifications.error.validation":
    "Unable to load notifications with the current request parameters.",
  "notifications.error.rateLimited":
    "Too many requests. Please wait before retrying.",
  "notifications.error.serverUnavailable":
    "Notifications are temporarily unavailable. Please retry.",
  "notifications.error.invalidResponse":
    "Received an unexpected notifications response from the server.",
  "account.title": "Account",
  "account.subtitle": "Profile, preferences, and security",
  "account.notProvided": "Not provided",
  "account.editProfile": "Edit Profile",
  "account.changePhoto": "Change Photo",
  "account.uploadingPhoto": "Uploading photo...",
  "account.avatar.sheetTitle": "Update Profile Photo",
  "account.avatar.chooseGallery": "Choose from Gallery",
  "account.avatar.takePhoto": "Take Photo",
  "account.avatar.updated": "Profile photo updated.",
  "account.avatar.permissionTitle": "Permission required",
  "account.avatar.permissionLibraryBody":
    "Allow photo library access to choose a profile picture.",
  "account.avatar.permissionCameraBody":
    "Allow camera access to take a profile picture.",
  "account.avatar.openSettings": "Open Settings",
  "account.avatar.errorTooLarge": "Image must be 5 MB or smaller.",
  "account.avatar.errorInvalidType":
    "Only JPEG, PNG, or WebP images are supported.",
  "account.avatar.errorUpload":
    "Could not update profile photo. Please try again.",
  "account.preferences.title": "Preferences",
  "account.preferences.appearance": "Appearance",
  "account.preferences.themeSystem": "System",
  "account.preferences.themeLight": "Light",
  "account.preferences.themeDark": "Dark",
  "account.preferences.language": "Language",
  "account.preferences.langEn": "English",
  "account.preferences.langVi": "Tiếng Việt",
  "account.security.title": "Security",
  "account.security.changePassword": "Change Password",
  "account.security.changePasswordDesc": "Keep your account protected",
  "account.security.activeSessions": "Active Sessions",
  "account.security.activeSessionsDesc": "Manage signed-in devices",
  "account.offlineNotice":
    "Offline — Connect to edit profile or manage security.",
  "account.profile.title": "Edit Profile",
  "account.profile.emailLabel": "Email (read-only)",
  "account.profile.fullNameLabel": "Full Name",
  "account.profile.fullNamePlaceholder": "Enter your full name",
  "account.profile.phoneLabel": "Phone Number (optional)",
  "account.profile.phonePlaceholder": "+84912345678",
  "account.profile.phoneHint":
    "Optional. Clear this field to remove your phone number.",
  "account.profile.save": "Save Changes",
  "account.profile.updated": "Profile updated successfully.",
  "account.profile.validation.fullNameRequired": "Full name is required.",
  "account.profile.validation.fullNameTooLong":
    "Full name must be 200 characters or fewer.",
  "account.profile.validation.phoneInvalid":
    "Enter a valid phone number (8–15 digits, optional +).",
  "account.profile.validation.noChanges": "No changes to save.",
  "account.password.title": "Change Password",
  "account.password.currentLabel": "Current Password",
  "account.password.currentPlaceholder": "Enter current password",
  "account.password.newLabel": "New Password",
  "account.password.newPlaceholder": "Enter new password",
  "account.password.confirmLabel": "Confirm New Password",
  "account.password.confirmPlaceholder": "Re-enter new password",
  "account.password.submit": "Update Password",
  "account.password.updated":
    "Password changed successfully. Other devices were signed out.",
  "account.password.policyDifferent": "Different from current password",
  "account.password.validation.currentRequired": "Enter your current password.",
  "account.password.error.incorrectCurrent": "Current password is incorrect.",
  "account.password.error.sameAsCurrent":
    "New password must differ from current password.",
  "account.sessions.title": "Active Sessions",
  "account.sessions.subtitle": "Devices currently signed in to your account",
  "account.sessions.currentBadge": "Current device",
  "account.sessions.unknownDevice": "Unknown device",
  "account.sessions.revoke": "Revoke",
  "account.sessions.revokeAll": "Revoke All Other Sessions",
  "account.sessions.revokeTitle": "Revoke session?",
  "account.sessions.revokeBody": "This device will be signed out immediately.",
  "account.sessions.revokeAllTitle": "Revoke all other sessions?",
  "account.sessions.revokeAllBody":
    "All other devices will be signed out. This device stays signed in.",
  "account.sessions.revokedOne": "Session revoked.",
  "account.sessions.revokedAll": "All other sessions revoked.",
  "account.sessions.alreadyRevoked": "This session was already signed out.",
  "account.sessions.emptyOthers": "No other active sessions.",
  "account.sessions.loadMore": "Load more",
  "account.sessions.signedInAt": "Started {{time}}",
  "account.signOut.pendingTitle": "Unsent scans on this device",
  "account.signOut.pendingBody":
    "{{count}} attendance scan(s) have not synced yet. Signing out keeps them saved on this device for your account.",
  "account.signOut.goToWorkshops": "Go to Workshops",
  "account.signOut.confirmAnyway": "Sign Out Anyway",
  "account.signOut.confirmTitle": "Sign out?",
  "account.signOut.confirmBody":
    "You will need to sign in again to access assigned workshops.",
  "account.error.badRequest":
    "Invalid request. Please check your input and try again.",
  "account.error.rateLimited":
    "Too many requests. Please wait before trying again.",
  "account.error.serviceUnavailable":
    "Service is temporarily unavailable. Please try again later.",
  "account.error.retryAfter": "Try again in {{seconds}}s.",
  "account.accessibility.avatar": "Profile photo",
  "account.accessibility.editAvatar": "Change profile photo",
  "account.accessibility.revokeSession": "Revoke session for {{device}}",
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
  "workshops.title": "Workshop được phân công",
  "workshops.searchPlaceholder": "Tìm tên, địa điểm...",
  "workshops.clearSearch": "Xóa tìm kiếm",
  "workshops.filter.upcoming": "Sắp diễn ra",
  "workshops.filter.today": "Hôm nay",
  "workshops.filter.published": "Đã mở",
  "workshops.filter.completed": "Đã kết thúc",
  "workshops.filter.all": "Tất cả",
  "workshops.status.published": "Đã mở",
  "workshops.status.completed": "Đã kết thúc",
  "workshops.empty.noAssignments":
    "Chưa có workshop nào được phân công cho bạn.",
  "workshops.empty.noMatches":
    "Không có workshop phù hợp với tìm kiếm hoặc bộ lọc.",
  "workshops.empty.clearFilters": "Xóa bộ lọc",
  "workshops.cache.banner": "Dữ liệu lưu tạm · Cập nhật {{time}}",
  "workshops.cache.emptyOffline":
    "Chưa có dữ liệu workshop lưu sẵn khi ngoại tuyến.",
  "workshops.error.unavailable":
    "Workshop này không khả dụng hoặc không còn được phân công cho bạn.",
  "workshops.error.forbidden":
    "Chỉ Nhân viên check-in được phân công mới có quyền truy cập.",
  "workshops.error.rateLimited": "Quá nhiều yêu cầu. Vui lòng đợi rồi thử lại.",
  "workshops.error.serviceUnavailable": "Dịch vụ workshop tạm thời gián đoạn.",
  "workshops.error.invalidRequest":
    "Không thể tải danh sách với yêu cầu hiện tại.",
  "workshops.workspace.tabOverview": "Tổng quan",
  "workshops.workspace.tabQueue": "Hàng đợi",
  "workshops.workspace.tabStatus": "Trạng thái",
  "workshops.workspace.capacity": "Sức chứa: {{count}}",
  "workshops.workspace.description": "Mô tả",
  "workshops.workspace.speakers": "Diễn giả",
  "workshops.workspace.noSpeakers": "Chưa có thông tin diễn giả.",
  "workshops.workspace.prepPlaceholderTitle": "Chuẩn bị ngoại tuyến",
  "workshops.workspace.prepPlaceholderBody":
    "Tải khóa công khai và kiểm tra sẵn sàng ngoại tuyến sẽ có ở tính năng tiếp theo.",
  "workshops.workspace.queuePlaceholderBody":
    "Hàng đợi check-in ngoại tuyến và đồng bộ sẽ hiển thị tại đây.",
  "workshops.workspace.statusPlaceholderBody":
    "Số lượng đã xác nhận và chờ đồng bộ sẽ hiển thị tại đây.",
  "workshops.workspace.backToList": "Quay lại danh sách",
  "attendance.prep.readyTitle": "Sẵn sàng ngoại tuyến",
  "attendance.prep.readyBody":
    "Khóa xác thực và dữ liệu workshop đã được lưu trên thiết bị.",
  "attendance.prep.needsPrepTitle": "Cần chuẩn bị ngoại tuyến",
  "attendance.prep.needsPrepBody":
    "Tải khóa xác thực và dữ liệu workshop mới nhất trước khi check-in ngoại tuyến.",
  "attendance.prep.staleTitle": "Dữ liệu ngoại tuyến đã cũ",
  "attendance.prep.staleBody":
    "Dữ liệu lưu trên máy đã quá 24 giờ. Hãy làm mới khi có mạng để cập nhật.",
  "attendance.prep.failedTitle": "Chuẩn bị thất bại",
  "attendance.prep.completedTitle": "Workshop đã kết thúc",
  "attendance.prep.completedBody":
    "Không cần chuẩn bị check-in ngoại tuyến cho workshop đã kết thúc.",
  "attendance.prep.missingKey": "Chưa tải khóa xác thực.",
  "attendance.prep.missingWorkshop": "Chưa lưu dữ liệu workshop.",
  "attendance.prep.keyFingerprint": "Mã khóa",
  "attendance.prep.keyFetchedAt": "Cập nhật khóa",
  "attendance.prep.workshopSyncedAt": "Đồng bộ workshop",
  "attendance.prep.ctaPrepare": "Chuẩn bị ngoại tuyến",
  "attendance.prep.ctaRefresh": "Làm mới dữ liệu",
  "attendance.prep.ctaRetry": "Thử chuẩn bị lại",
  "attendance.prep.ctaStartScan": "Quét mã QR",
  "attendance.prep.scanComingSoon":
    "Tính năng quét mã QR sẽ được mở ở bước tiếp theo.",
  "attendance.prep.retainedCacheNotice":
    "Bản dữ liệu ngoại tuyến hợp lệ trước đó vẫn được giữ trên máy.",
  "attendance.prep.offlineDisabledNotice": "Kết nối mạng để tải hoặc làm mới.",
  "attendance.prep.failedStepKey": "Bước lỗi: khóa xác thực.",
  "attendance.prep.failedStepWorkshop": "Bước lỗi: chi tiết workshop.",
  "attendance.prep.failedStepBoth":
    "Bước lỗi: khóa xác thực và chi tiết workshop.",
  "attendance.prep.error.forbidden":
    "Chỉ Nhân viên check-in mới được tải khóa xác thực ngoại tuyến.",
  "attendance.prep.error.rateLimited":
    "Quá nhiều yêu cầu chuẩn bị. Vui lòng đợi rồi thử lại.",
  "attendance.prep.error.serviceUnavailable":
    "Dịch vụ khóa xác thực tạm thời gián đoạn.",
  "attendance.prep.error.invalidKey": "Khóa xác thực từ máy chủ không hợp lệ.",
  "attendance.capture.title": "Quét mã QR",
  "attendance.capture.alignHint": "Đưa mã QR vé của sinh viên vào khung",
  "attendance.capture.torchOn": "Bật đèn pin",
  "attendance.capture.torchOff": "Tắt đèn pin",
  "attendance.capture.close": "Đóng máy quét",
  "attendance.capture.staleBanner":
    "Dữ liệu ngoại tuyến đã quá 24 giờ — hãy làm mới khi có mạng.",
  "attendance.capture.counterRecorded": "Đã lưu trên máy",
  "attendance.capture.counterPending": "Chờ đồng bộ",
  "attendance.capture.result.recordedTitle": "Đã lưu trên máy — Chờ đồng bộ",
  "attendance.capture.result.recordedMeta": "Vé #{{shortId}}",
  "attendance.capture.result.duplicateTitle": "Đã quét trên thiết bị này",
  "attendance.capture.result.duplicateMeta": "Lần quét đầu lúc {{time}}",
  "attendance.capture.result.wrongWorkshop": "Vé thuộc workshop khác",
  "attendance.capture.result.invalidSignature": "Chữ ký vé không hợp lệ",
  "attendance.capture.result.invalidFormat": "Mã QR không hợp lệ",
  "attendance.capture.result.missingKey":
    "Chưa có khóa xác thực — Hãy chuẩn bị workshop trước",
  "attendance.capture.result.storageError":
    "Không thể lưu lượt quét — Vui lòng thử lại",
  "attendance.capture.permission.title": "Cần quyền truy cập camera",
  "attendance.capture.permission.body":
    "Cho phép truy cập camera để quét mã QR vé sinh viên khi ngoại tuyến.",
  "attendance.capture.permission.deniedBody":
    "Quyền camera đang bị chặn. Hãy mở cài đặt thiết bị để bật lại.",
  "attendance.capture.permission.grant": "Cấp quyền camera",
  "attendance.capture.permission.openSettings": "Mở cài đặt thiết bị",
  "attendance.capture.permission.back": "Quay lại workshop",
  "attendance.capture.offlineBanner":
    "Ngoại tuyến — {{count}} lượt quét chờ đồng bộ",
  "attendance.capture.offlineOnlyBanner": "Ngoại tuyến — Lưu tạm trên máy",
  "attendance.capture.pendingBanner": "{{count}} lượt quét chờ đồng bộ",
  "attendance.sync.summaryPending": "Chờ đồng bộ",
  "attendance.sync.summarySynced": "Đã đồng bộ",
  "attendance.sync.summaryIssues": "Vấn đề",
  "attendance.sync.ctaSyncNow": "Đồng bộ ngay",
  "attendance.sync.ctaRetryFailed": "Thử lại mục lỗi",
  "attendance.sync.syncingProgress": "Đang đồng bộ {{done}}/{{total}}...",
  "attendance.sync.offlineHelper": "Kết nối mạng để đồng bộ lượt quét.",
  "attendance.sync.filter.all": "Tất cả",
  "attendance.sync.filter.pending": "Chờ gửi",
  "attendance.sync.filter.synced": "Đã đồng bộ",
  "attendance.sync.filter.issues": "Vấn đề",
  "attendance.sync.status.PENDING": "Chờ đồng bộ",
  "attendance.sync.status.SUCCESS": "Đã đồng bộ",
  "attendance.sync.status.ALREADY_USED": "Đã sử dụng",
  "attendance.sync.status.INVALID_TICKET": "Vé không hợp lệ",
  "attendance.sync.status.FAILED": "Thất bại",
  "attendance.sync.ticketLabel": "Vé #{{shortId}}",
  "attendance.sync.emptyTitle": "Chưa có lượt quét nào",
  "attendance.sync.emptyBody":
    "Quét mã QR của sinh viên để ghi nhận vào hàng đợi ngoại tuyến.",
  "attendance.sync.emptyFilteredTitle": "Không có mục phù hợp bộ lọc",
  "attendance.sync.emptyFilteredReset": "Xem tất cả",
  "attendance.sync.resultBanner": "{{synced}} đã đồng bộ, {{issues}} vấn đề.",
  "attendance.sync.resultAllSynced":
    "Đã đồng bộ {{synced}} lượt quét lên máy chủ.",
  "attendance.sync.error.network":
    "Mất kết nối khi đồng bộ. Các lượt quét lỗi vẫn được lưu trên máy để thử lại.",
  "attendance.sync.error.badRequest":
    "Không thể xử lý yêu cầu đồng bộ. Vui lòng thử lại.",
  "attendance.sync.error.forbidden":
    "Bạn không được phân công workshop này. Dữ liệu trên máy vẫn được giữ nguyên.",
  "attendance.sync.error.notFound":
    "Workshop không còn khả dụng. Dữ liệu trên máy vẫn được giữ nguyên.",
  "attendance.sync.error.inFlight":
    "Lô đồng bộ đang được xử lý. Vui lòng đợi rồi thử lại.",
  "attendance.sync.error.conflict":
    "Yêu cầu đồng bộ bị xung đột. Bấm Thử lại để gửi lại an toàn.",
  "attendance.sync.error.workshopIneligible":
    "Không thể đồng bộ cho workshop nháp hoặc đã hủy. Dữ liệu trên máy vẫn được giữ nguyên.",
  "attendance.sync.error.validation":
    "Không thể kiểm tra hợp lệ lô đồng bộ. Vui lòng thử lại.",
  "attendance.sync.error.rateLimited":
    "Quá nhiều yêu cầu đồng bộ. Vui lòng đợi rồi thử lại.",
  "attendance.sync.error.serverUnavailable":
    "Dịch vụ đồng bộ tạm thời gián đoạn. Dữ liệu trên máy vẫn được giữ nguyên.",
  "attendance.sync.error.invalidResponse":
    "Phản hồi đồng bộ từ máy chủ không hợp lệ. Vui lòng thử lại.",
  "attendance.monitoring.serverConfirmed": "Đã xác nhận trên hệ thống",
  "attendance.monitoring.localPending": "Chờ đồng bộ trên máy",
  "attendance.monitoring.localPendingDisclaimer": "Chưa tính vào tổng hệ thống",
  "attendance.monitoring.viewQueue": "Xem hàng đợi",
  "attendance.monitoring.confirmedRatio": "{{confirmed}} đã đăng ký",
  "attendance.monitoring.capacityRatio": "Sức chứa {{capacity}}",
  "attendance.monitoring.percentage": "{{value}}% đã check-in",
  "attendance.monitoring.liveBadge": "Trực tiếp",
  "attendance.monitoring.reconnectingBadge": "Đang kết nối lại",
  "attendance.monitoring.offlineBadge": "Ngoại tuyến",
  "attendance.monitoring.updatedAt": "Cập nhật {{time}}",
  "attendance.monitoring.offlineBanner":
    "Ngoại tuyến — Đang hiển thị dữ liệu đồng bộ gần nhất",
  "attendance.monitoring.offlineNoCache":
    "Ngoại tuyến — Chưa có dữ liệu máy chủ. Hãy kết nối mạng để tải.",
  "attendance.monitoring.refresh": "Làm mới",
  "attendance.monitoring.refreshing": "Đang làm mới...",
  "attendance.monitoring.recentTitle": "Lượt check-in gần đây",
  "attendance.monitoring.recentEmpty":
    "Chưa có lượt check-in nào được xác nhận.",
  "attendance.monitoring.ticketFallback": "Vé #{{shortId}}",
  "attendance.monitoring.liveOverrideHint":
    "Số trực tiếp đang mới hơn dữ liệu tổng hợp từ máy chủ.",
  "attendance.monitoring.error.network":
    "Mất kết nối. Đang giữ dữ liệu điểm danh gần nhất.",
  "attendance.monitoring.error.badRequest":
    "Không thể tải dữ liệu điểm danh cho mã workshop này.",
  "attendance.monitoring.error.forbidden":
    "Bạn không được phân công xem điểm danh workshop này. Dữ liệu trên máy vẫn được giữ nguyên.",
  "attendance.monitoring.error.notFound":
    "Workshop không còn khả dụng. Dữ liệu trên máy vẫn được giữ nguyên.",
  "attendance.monitoring.error.rateLimited":
    "Quá nhiều yêu cầu làm mới. Vui lòng đợi trước khi thử lại.",
  "attendance.monitoring.error.serverUnavailable":
    "Dữ liệu điểm danh tạm thời gián đoạn. Vui lòng thử lại.",
  "attendance.monitoring.error.invalidResponse":
    "Phản hồi dữ liệu điểm danh từ máy chủ không hợp lệ.",
  "notifications.title": "Thông báo",
  "notifications.markAllRead": "Đánh dấu đã đọc tất cả",
  "notifications.markingAllRead": "Đang cập nhật...",
  "notifications.markAllReadSuccess": "Đã đánh dấu đọc tất cả thông báo.",
  "notifications.markAllReadNone": "Tất cả thông báo đã được đọc.",
  "notifications.filter.all": "Tất cả",
  "notifications.filter.unread": "Chưa đọc",
  "notifications.filter.unreadCount": "Chưa đọc ({{count}})",
  "notifications.loadMore": "Tải thêm",
  "notifications.loadingMore": "Đang tải thêm...",
  "notifications.empty.all": "Chưa có thông báo nào.",
  "notifications.empty.unread": "Không có thông báo chưa đọc.",
  "notifications.empty.clearFilter": "Xem tất cả thông báo",
  "notifications.offlineBanner": "Ngoại tuyến — Đang hiển thị dữ liệu đã lưu",
  "notifications.offlineNoCache":
    "Ngoại tuyến — Chưa có thông báo lưu sẵn. Hãy kết nối mạng để tải.",
  "notifications.updatedAt": "Cập nhật {{time}}",
  "notifications.badge.unread": "Chưa đọc",
  "notifications.badge.read": "Đã đọc",
  "notifications.accessibility.markAllRead": "Đánh dấu đã đọc tất cả thông báo",
  "notifications.accessibility.openWorkshop": "Mở không gian làm việc workshop",
  "notifications.notice.workshopOffline":
    "Workshop này chưa có sẵn khi ngoại tuyến. Hãy kết nối mạng để xem chi tiết.",
  "notifications.notice.workshopUnassigned":
    "Bạn không còn được phân công workshop này.",
  "notifications.event.staffAssignedTitle": "Được phân công workshop",
  "notifications.event.staffAssignedBody":
    "Bạn đã được phân công vào {{workshopTitle}}.",
  "notifications.event.workshopRescheduledTitle": "Workshop đổi lịch",
  "notifications.event.workshopRescheduledBody":
    "Lịch tổ chức của {{workshopTitle}} đã được cập nhật.",
  "notifications.event.workshopCancelledTitle": "Workshop đã hủy",
  "notifications.event.workshopCancelledBody": "{{workshopTitle}} đã bị hủy.",
  "notifications.event.userStatusTitle": "Cập nhật tài khoản",
  "notifications.event.genericTitle": "Thông báo workshop",
  "notifications.event.genericBody":
    "Mở danh sách thông báo để xem cập nhật mới nhất.",
  "notifications.error.network":
    "Mất kết nối. Đang hiển thị thông báo đã lưu nếu có.",
  "notifications.error.badRequest":
    "Không thể tải trang thông báo này. Đang làm mới từ trang đầu.",
  "notifications.error.forbidden": "Bạn không có quyền truy cập thông báo này.",
  "notifications.error.notFound": "Thông báo này không còn khả dụng.",
  "notifications.error.validation":
    "Không thể tải thông báo với tham số hiện tại.",
  "notifications.error.rateLimited":
    "Quá nhiều yêu cầu. Vui lòng đợi trước khi thử lại.",
  "notifications.error.serverUnavailable":
    "Dịch vụ thông báo tạm thời gián đoạn. Vui lòng thử lại.",
  "notifications.error.invalidResponse":
    "Phản hồi thông báo từ máy chủ không hợp lệ.",
  "account.title": "Tài khoản",
  "account.subtitle": "Hồ sơ, tùy chọn và bảo mật",
  "account.notProvided": "Chưa cập nhật",
  "account.editProfile": "Chỉnh sửa hồ sơ",
  "account.changePhoto": "Đổi ảnh đại diện",
  "account.uploadingPhoto": "Đang tải ảnh lên...",
  "account.avatar.sheetTitle": "Cập nhật ảnh đại diện",
  "account.avatar.chooseGallery": "Chọn từ thư viện",
  "account.avatar.takePhoto": "Chụp ảnh",
  "account.avatar.updated": "Đã cập nhật ảnh đại diện.",
  "account.avatar.permissionTitle": "Cần cấp quyền",
  "account.avatar.permissionLibraryBody":
    "Cho phép truy cập thư viện ảnh để chọn ảnh đại diện.",
  "account.avatar.permissionCameraBody":
    "Cho phép truy cập camera để chụp ảnh đại diện.",
  "account.avatar.openSettings": "Mở Cài đặt",
  "account.avatar.errorTooLarge": "Ảnh phải có dung lượng tối đa 5 MB.",
  "account.avatar.errorInvalidType":
    "Chỉ hỗ trợ định dạng JPEG, PNG hoặc WebP.",
  "account.avatar.errorUpload":
    "Không thể cập nhật ảnh đại diện. Vui lòng thử lại.",
  "account.preferences.title": "Tùy chọn",
  "account.preferences.appearance": "Giao diện",
  "account.preferences.themeSystem": "Hệ thống",
  "account.preferences.themeLight": "Sáng",
  "account.preferences.themeDark": "Tối",
  "account.preferences.language": "Ngôn ngữ",
  "account.preferences.langEn": "English",
  "account.preferences.langVi": "Tiếng Việt",
  "account.security.title": "Bảo mật",
  "account.security.changePassword": "Đổi mật khẩu",
  "account.security.changePasswordDesc": "Bảo vệ tài khoản của bạn",
  "account.security.activeSessions": "Phiên đăng nhập",
  "account.security.activeSessionsDesc": "Quản lý thiết bị đang đăng nhập",
  "account.offlineNotice":
    "Ngoại tuyến — Kết nối mạng để sửa hồ sơ hoặc quản lý bảo mật.",
  "account.profile.title": "Chỉnh sửa hồ sơ",
  "account.profile.emailLabel": "Email (chỉ xem)",
  "account.profile.fullNameLabel": "Họ và tên",
  "account.profile.fullNamePlaceholder": "Nhập họ và tên",
  "account.profile.phoneLabel": "Số điện thoại (không bắt buộc)",
  "account.profile.phonePlaceholder": "+84912345678",
  "account.profile.phoneHint": "Không bắt buộc. Xóa trắng để gỡ số điện thoại.",
  "account.profile.save": "Lưu thay đổi",
  "account.profile.updated": "Đã cập nhật hồ sơ thành công.",
  "account.profile.validation.fullNameRequired": "Vui lòng nhập họ và tên.",
  "account.profile.validation.fullNameTooLong": "Họ và tên tối đa 200 ký tự.",
  "account.profile.validation.phoneInvalid":
    "Số điện thoại không hợp lệ (8–15 chữ số, có thể có +).",
  "account.profile.validation.noChanges": "Chưa có thay đổi nào để lưu.",
  "account.password.title": "Đổi mật khẩu",
  "account.password.currentLabel": "Mật khẩu hiện tại",
  "account.password.currentPlaceholder": "Nhập mật khẩu hiện tại",
  "account.password.newLabel": "Mật khẩu mới",
  "account.password.newPlaceholder": "Nhập mật khẩu mới",
  "account.password.confirmLabel": "Xác nhận mật khẩu mới",
  "account.password.confirmPlaceholder": "Nhập lại mật khẩu mới",
  "account.password.submit": "Cập nhật mật khẩu",
  "account.password.updated":
    "Đổi mật khẩu thành công. Các thiết bị khác đã được đăng xuất.",
  "account.password.policyDifferent": "Khác mật khẩu hiện tại",
  "account.password.validation.currentRequired":
    "Vui lòng nhập mật khẩu hiện tại.",
  "account.password.error.incorrectCurrent":
    "Mật khẩu hiện tại không chính xác.",
  "account.password.error.sameAsCurrent":
    "Mật khẩu mới phải khác mật khẩu hiện tại.",
  "account.sessions.title": "Phiên đăng nhập",
  "account.sessions.subtitle": "Các thiết bị đang đăng nhập vào tài khoản",
  "account.sessions.currentBadge": "Thiết bị này",
  "account.sessions.unknownDevice": "Thiết bị không xác định",
  "account.sessions.revoke": "Thu hồi",
  "account.sessions.revokeAll": "Thu hồi tất cả phiên khác",
  "account.sessions.revokeTitle": "Thu hồi phiên đăng nhập?",
  "account.sessions.revokeBody": "Thiết bị này sẽ bị đăng xuất ngay lập tức.",
  "account.sessions.revokeAllTitle": "Thu hồi tất cả phiên khác?",
  "account.sessions.revokeAllBody":
    "Các thiết bị khác sẽ bị đăng xuất. Thiết bị này vẫn giữ đăng nhập.",
  "account.sessions.revokedOne": "Đã thu hồi phiên đăng nhập.",
  "account.sessions.revokedAll": "Đã thu hồi tất cả phiên khác.",
  "account.sessions.alreadyRevoked": "Phiên này đã được đăng xuất trước đó.",
  "account.sessions.emptyOthers": "Không có phiên đăng nhập nào khác.",
  "account.sessions.loadMore": "Tải thêm",
  "account.sessions.signedInAt": "Bắt đầu {{time}}",
  "account.signOut.pendingTitle": "Còn lượt quét chưa đồng bộ",
  "account.signOut.pendingBody":
    "Còn {{count}} lượt quét chưa đồng bộ lên máy chủ. Đăng xuất vẫn giữ nguyên dữ liệu trên máy cho tài khoản này.",
  "account.signOut.goToWorkshops": "Đi tới Workshop",
  "account.signOut.confirmAnyway": "Vẫn đăng xuất",
  "account.signOut.confirmTitle": "Đăng xuất?",
  "account.signOut.confirmBody":
    "Bạn cần đăng nhập lại để truy cập workshop được phân công.",
  "account.error.badRequest":
    "Yêu cầu không hợp lệ. Vui lòng kiểm tra và thử lại.",
  "account.error.rateLimited":
    "Quá nhiều yêu cầu. Vui lòng đợi trước khi thử lại.",
  "account.error.serviceUnavailable":
    "Dịch vụ tạm thời gián đoạn. Vui lòng thử lại sau.",
  "account.error.retryAfter": "Thử lại sau {{seconds}}s.",
  "account.accessibility.avatar": "Ảnh đại diện",
  "account.accessibility.editAvatar": "Đổi ảnh đại diện",
  "account.accessibility.revokeSession": "Thu hồi phiên của {{device}}",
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
