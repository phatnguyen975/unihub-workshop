const i18n = {
  en: {
    navDiscover: "Discover", navTickets: "My tickets", navSettings: "Account settings", signOut: "Sign out",
    tabProfile: "Profile & Avatar", tabSecurity: "Password & Security", tabSessions: "Active Sessions",
    relatedWorkspace: "Workspace",
    profileHeading: "Profile & Avatar", profileSubtitle: "Update your personal details and profile photo.",
    chooseAvatar: "Choose Avatar", avatarHint: "PNG, JPEG, or WebP up to 5 MB.",
    emailLabel: "Email", roleLabel: "Role", fullNameLabel: "Full Name", phoneLabel: "Phone Number (optional)",
    saveProfile: "Save Profile",
    passwordHeading: "Password & Security", passwordSubtitle: "Changing your password signs out all other active sessions.",
    currentPwLabel: "Current Password", newPwLabel: "New Password",
    pwHint: "8–255 chars, upper, lower, digit, and special character.",
    confirmPwLabel: "Confirm New Password", changePwBtn: "Update Password",
    sessionsHeading: "Active Sessions", sessionsSubtitle: "Inspect devices signed in to your account and revoke access.",
    revokeAllBtn: "Revoke All Other Sessions", sessionsEmpty: "Only your current session is active.",
    loadMore: "Load More Sessions", signedOutTitle: "Signed Out / Session Expired",
    reloginBtn: "Sign In Again (Reset)", currentBadge: "Current session", revokeBtn: "Revoke",
    footerTagline: "Learn something new. Meet your kind of people.",
    about: "About", gettingStarted: "Getting started", accessibility: "Accessibility",
    profileSaved: "Profile updated successfully.", avatarSaved: "Avatar updated successfully.",
    pwSaved: "Password updated. Other active sessions were signed out.",
    sessionRevoked: "Session revoked.", allOtherRevoked: "All other active sessions were revoked.",
    serviceUnavailable: "Service temporarily unavailable (503). Please try again.",
    wrongCurrentPw: "Current password is incorrect.", expiredMsg: "Your session expired. Please sign in again.",
    currentRevokedMsg: "You revoked your current session."
  },
  vi: {
    navDiscover: "Khám phá", navTickets: "Vé của tôi", navSettings: "Cài đặt tài khoản", signOut: "Đăng xuất",
    tabProfile: "Hồ sơ & Ảnh đại diện", tabSecurity: "Mật khẩu & Bảo mật", tabSessions: "Phiên đăng nhập",
    relatedWorkspace: "Không gian làm việc",
    profileHeading: "Hồ sơ & Ảnh đại diện", profileSubtitle: "Cập nhật thông tin cá nhân và ảnh đại diện.",
    chooseAvatar: "Chọn ảnh đại diện", avatarHint: "PNG, JPEG hoặc WebP tối đa 5 MB.",
    emailLabel: "Email", roleLabel: "Vai trò", fullNameLabel: "Họ và tên", phoneLabel: "Số điện thoại (tùy chọn)",
    saveProfile: "Lưu hồ sơ",
    passwordHeading: "Mật khẩu & Bảo mật", passwordSubtitle: "Đổi mật khẩu sẽ đăng xuất tất cả các phiên khác.",
    currentPwLabel: "Mật khẩu hiện tại", newPwLabel: "Mật khẩu mới",
    pwHint: "8–255 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.",
    confirmPwLabel: "Xác nhận mật khẩu mới", changePwBtn: "Cập nhật mật khẩu",
    sessionsHeading: "Phiên đăng nhập", sessionsSubtitle: "Kiểm tra các thiết bị đang đăng nhập và thu hồi quyền truy cập.",
    revokeAllBtn: "Thu hồi tất cả phiên khác", sessionsEmpty: "Chỉ còn phiên hiện tại đang hoạt động.",
    loadMore: "Tải thêm phiên", signedOutTitle: "Đã đăng xuất / Phiên hết hạn",
    reloginBtn: "Đăng nhập lại (Đặt lại)", currentBadge: "Phiên hiện tại", revokeBtn: "Thu hồi",
    footerTagline: "Học điều mới. Gặp gỡ những người cùng chí hướng.",
    about: "Giới thiệu", gettingStarted: "Bắt đầu", accessibility: "Trợ năng",
    profileSaved: "Đã cập nhật hồ sơ thành công.", avatarSaved: "Đã cập nhật ảnh đại diện.",
    pwSaved: "Đã đổi mật khẩu. Các phiên khác đã được đăng xuất.",
    sessionRevoked: "Đã thu hồi phiên đăng nhập.", allOtherRevoked: "Đã thu hồi tất cả các phiên đăng nhập khác.",
    serviceUnavailable: "Dịch vụ tạm thời gián đoạn (503). Vui lòng thử lại.",
    wrongCurrentPw: "Mật khẩu hiện tại không đúng.", expiredMsg: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    currentRevokedMsg: "Bạn đã thu hồi phiên hiện tại."
  }
};

const roleLinksMap = {
  STUDENT: [
    { label: "My Tickets", href: "#tickets" },
    { label: "Payment History", href: "#payments" }
  ],
  ORGANIZER: [
    { label: "Organizer Workshops", href: "#organizer-workshops" },
    { label: "Member Administration", href: "#members" }
  ],
  STAFF: [
    { label: "Assigned Workshops", href: "#staff-workshops" }
  ]
};

let lang = "en";
let state = { profile: null, sessions: [], visibleCount: 2, pageSize: 2, pendingAction: null };
const $ = (id) => document.getElementById(id);
const t = (key) => i18n[lang][key] || key;

async function loadFixtures() {
  const res = await fetch("./fixtures/account-settings.json");
  const data = await res.json();
  state.profile = { ...data.profile, role: $("role-select").value };
  state.sessions = data.sessions.map((s) => ({ ...s }));
  state.pageSize = data.pageSize || 2;
  state.visibleCount = state.pageSize;
  $("main-view").classList.remove("hidden");
  $("login-redirect-view").classList.add("hidden");
  clearBanner();
  renderAll();
}

function showBanner(msg, type = "success") {
  const el = $("global-status");
  el.textContent = msg;
  el.className = `banner banner-${type}`;
}

function clearBanner() {
  $("global-status").className = "banner hidden";
  $("global-status").textContent = "";
}

function getInitials(name) {
  return (name || "U").split(" ").filter(Boolean).slice(-2).map((w) => w[0].toUpperCase()).join("") || "U";
}

function renderAvatar(el) {
  if (state.profile.avatarUrl) {
    el.innerHTML = `<img src="${state.profile.avatarUrl}" alt="Avatar" />`;
  } else {
    el.textContent = getInitials(state.profile.fullName);
  }
}

function renderAll() {
  const p = state.profile;
  $("dropdown-name").textContent = p.fullName;
  $("dropdown-email").textContent = p.email;
  $("sidebar-name").textContent = p.fullName;
  $("sidebar-role").textContent = p.role;
  $("email-input").value = p.email;
  $("role-input").value = p.role;
  $("fullname-input").value = p.fullName;
  $("phone-input").value = p.phoneNumber || "";
  renderAvatar($("header-avatar"));
  renderAvatar($("sidebar-avatar"));
  renderAvatar($("avatar-preview"));
  renderRoleLinks();
  renderSessions();
}

function renderRoleLinks() {
  const nav = $("role-links");
  nav.innerHTML = "";
  (roleLinksMap[state.profile.role] || []).forEach((item) => {
    const a = document.createElement("a");
    a.className = "sidebar-link";
    a.href = item.href;
    a.textContent = item.label;
    nav.appendChild(a);
  });
}

function renderSessions() {
  const list = $("session-list");
  list.innerHTML = "";
  state.sessions.slice(0, state.visibleCount).forEach((s) => {
    const li = document.createElement("li");
    li.className = "session-item";
    const badge = s.isCurrentSession ? `<span class="badge">${t("currentBadge")}</span>` : "";
    li.innerHTML = `
      <div>
        <div><strong>${s.deviceInfo}</strong>${badge}</div>
        <div class="session-meta">IP: ${s.ipAddress} · ${new Date(s.createdAt).toLocaleString()}</div>
      </div>
      <button type="button" class="btn-danger" data-revoke="${s.id}">${t("revokeBtn")}</button>
    `;
    list.appendChild(li);
  });
  $("sessions-empty").classList.toggle("hidden", state.sessions.length > 1);
  $("load-more-btn").classList.toggle("hidden", state.visibleCount >= state.sessions.length);
  $("revoke-all-btn").disabled = state.sessions.filter((s) => !s.isCurrentSession).length === 0;
}

document.querySelectorAll(".sidebar-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".sidebar-tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
    $(`panel-${btn.dataset.tab}`).classList.remove("hidden");
  });
});

$("account-menu-btn").addEventListener("click", () => {
  const open = $("account-dropdown").classList.toggle("hidden");
  $("account-menu-btn").setAttribute("aria-expanded", String(!open));
});

document.addEventListener("pointerdown", (e) => {
  if (!$("account-root").contains(e.target)) {
    $("account-dropdown").classList.add("hidden");
    $("account-menu-btn").setAttribute("aria-expanded", "false");
  }
});

$("header-signout").addEventListener("click", () => redirectToLogin(t("currentRevokedMsg")));

function redirectToLogin(reason) {
  $("main-view").classList.add("hidden");
  $("login-redirect-view").classList.remove("hidden");
  $("signed-out-reason").textContent = reason;
}

function checkScenarioGuard() {
  const scenario = $("scenario-select").value;
  if (scenario === "session-expired") { redirectToLogin(t("expiredMsg")); return false; }
  if (scenario === "service-unavailable") { showBanner(t("serviceUnavailable"), "error"); return false; }
  return true;
}

$("profile-form").addEventListener("submit", (e) => {
  e.preventDefault();
  $("fullname-error").classList.add("hidden");
  $("phone-error").classList.add("hidden");
  if (!checkScenarioGuard()) return;
  const fullName = $("fullname-input").value.trim();
  const phone = $("phone-input").value.trim();
  if (!fullName) { $("fullname-error").textContent = "Full name is required."; $("fullname-error").classList.remove("hidden"); return; }
  if (phone && !/^\+?[0-9]{8,15}$/.test(phone)) { $("phone-error").textContent = "Invalid phone number format."; $("phone-error").classList.remove("hidden"); return; }
  state.profile.fullName = fullName;
  state.profile.phoneNumber = phone || null;
  renderAll();
  showBanner(t("profileSaved"), "success");
});

$("avatar-input").addEventListener("change", (e) => {
  $("avatar-error").classList.add("hidden");
  const file = e.target.files[0];
  if (!file || !checkScenarioGuard()) return;
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    $("avatar-error").textContent = "Unsupported format or file exceeds 5 MB.";
    $("avatar-error").classList.remove("hidden");
    return;
  }
  state.profile.avatarUrl = URL.createObjectURL(file);
  renderAll();
  showBanner(t("avatarSaved"), "success");
});

$("password-form").addEventListener("submit", (e) => {
  e.preventDefault();
  ["current-pw-error", "new-pw-error", "confirm-pw-error"].forEach((id) => $(id).classList.add("hidden"));
  if (!checkScenarioGuard()) return;
  const cur = $("current-pw-input").value;
  const next = $("new-pw-input").value;
  const conf = $("confirm-pw-input").value;
  if (!cur) { $("current-pw-error").textContent = "Current password is required."; $("current-pw-error").classList.remove("hidden"); return; }
  if ($("scenario-select").value === "wrong-password") { $("current-pw-error").textContent = t("wrongCurrentPw"); $("current-pw-error").classList.remove("hidden"); return; }
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>]).{8,255}$/.test(next) || next === cur) {
    $("new-pw-error").textContent = "Password must meet policy and differ from current."; $("new-pw-error").classList.remove("hidden"); return;
  }
  if (next !== conf) { $("confirm-pw-error").textContent = "Passwords do not match."; $("confirm-pw-error").classList.remove("hidden"); return; }
  $("password-form").reset();
  state.sessions = state.sessions.filter((s) => s.isCurrentSession);
  renderSessions();
  showBanner(t("pwSaved"), "success");
});

document.querySelectorAll(".toggle-pw").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = $(btn.dataset.target);
    const isPw = input.type === "password";
    input.type = isPw ? "text" : "password";
    btn.textContent = isPw ? "Hide" : "Show";
  });
});

$("session-list").addEventListener("click", (e) => {
  const id = e.target.dataset.revoke;
  if (!id) return;
  const target = state.sessions.find((s) => s.id === id);
  state.pendingAction = { type: "single", session: target };
  $("dialog-message").textContent = target.isCurrentSession ? "Revoking your current session will sign you out immediately." : `Revoke session "${target.deviceInfo}"?`;
  $("confirm-dialog").showModal();
});

$("revoke-all-btn").addEventListener("click", () => {
  state.pendingAction = { type: "all" };
  $("dialog-message").textContent = "Revoke all other active sessions? Your current session will stay signed in.";
  $("confirm-dialog").showModal();
});

$("dialog-cancel").addEventListener("click", () => $("confirm-dialog").close());
$("dialog-confirm").addEventListener("click", () => {
  $("confirm-dialog").close();
  if (!checkScenarioGuard() || !state.pendingAction) return;
  if (state.pendingAction.type === "single") {
    if (state.pendingAction.session.isCurrentSession) { redirectToLogin(t("currentRevokedMsg")); return; }
    state.sessions = state.sessions.filter((s) => s.id !== state.pendingAction.session.id);
    renderSessions(); showBanner(t("sessionRevoked"), "success");
  } else {
    state.sessions = state.sessions.filter((s) => s.isCurrentSession);
    renderSessions(); showBanner(t("allOtherRevoked"), "success");
  }
  state.pendingAction = null;
});

$("load-more-btn").addEventListener("click", () => { state.visibleCount += state.pageSize; renderSessions(); });
$("role-select").addEventListener("change", () => { state.profile.role = $("role-select").value; renderAll(); });
$("lang-toggle").addEventListener("click", () => {
  lang = lang === "en" ? "vi" : "en";
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  renderSessions();
});
$("theme-toggle").addEventListener("click", () => {
  const dark = document.documentElement.getAttribute("data-theme") === "light";
  document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  $("brand-logo").src = dark ? "unihub-logo-dark.svg" : "unihub-logo.svg";
});
$("reset-btn").addEventListener("click", loadFixtures);
$("relogin-btn").addEventListener("click", loadFixtures);

loadFixtures();
