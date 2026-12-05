const copy = await fetch("fixtures/copy.json").then((r) => r.json());
const scenarios = await fetch("fixtures/scenarios.json").then((r) => r.json());

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_RE = /^[0-9]{6}$/;
const PASSWORD_RE =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*(),.?":{}|<>]).{8,255}$/;
const TTL_MS = 15 * 60 * 1000;

const initialState = () => ({
  lang: "en",
  theme: "light",
  step: "request", // request | reset | success | login | workshops
  scenario: "active",
  now: 0,
  email: "student.alice@university.edu",
  code: "",
  newPassword: "",
  showPassword: false,
  busy: false,
  errors: {},
  notice: null,
  attemptId: 0,
  activeCode: "482910",
  issuedAt: 0,
  usedCodes: new Set(),
  currentPassword: "OldPassword1!",
});

let state = initialState();

const t = (key) => copy[state.lang][key] || key;

const $ = (sel) => document.querySelector(sel);
const escapeHtml = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function syncChrome() {
  document.documentElement.lang = state.lang;
  document.documentElement.dataset.theme = state.theme;
  $("#logo").src =
    state.theme === "dark" ? "unihub-logo-dark.svg" : "unihub-logo.svg";
  $("#theme").textContent = state.theme === "dark" ? "☀" : "☾";
  $("#locale").textContent = state.lang.toUpperCase();
  $("#sample-code").textContent = state.activeCode;
  document.querySelectorAll("[data-text]").forEach((el) => {
    el.textContent = t(el.dataset.text);
  });
}

function renderCard(focusHeading = false) {
  syncChrome();
  const card = $("#card");
  const err = state.errors;
  const noticeHtml = state.notice
    ? `<p class="notice ${state.notice.kind || ""}" role="status">${escapeHtml(
        t(state.notice.key)
      )}</p>`
    : "";

  if (state.step === "request") {
    card.innerHTML = `
      <h2 id="step-title" tabindex="-1">${escapeHtml(t("requestTitle"))}</h2>
      <p class="subtitle">${escapeHtml(t("requestText"))}</p>
      ${noticeHtml}
      <form id="request-form" novalidate aria-busy="${state.busy}">
        <label class="field">
          <span>${escapeHtml(t("email"))}</span>
          <input
            id="email"
            type="email"
            autocomplete="username"
            value="${escapeHtml(state.email)}"
            aria-invalid="${Boolean(err.email)}"
            ${err.email ? 'aria-describedby="email-err"' : ""}
          />
          ${
            err.email
              ? `<span class="error" id="email-err">${escapeHtml(
                  t(err.email)
                )}</span>`
              : ""
          }
        </label>
        <button class="btn wide" type="submit" ${state.busy ? "disabled" : ""}>
          ${escapeHtml(t(state.busy ? "working" : "sendCode"))}
        </button>
      </form>
      <div class="links">
        <a href="#login" id="to-login">${escapeHtml(t("backLogin"))}</a>
      </div>
    `;
    if (state.notice?.key === "requestLost") {
      const links = card.querySelector(".links");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "link-btn";
      btn.textContent = t("continueToReset");
      btn.onclick = () => {
        state.step = "reset";
        state.notice = null;
        renderCard(true);
      };
      links.prepend(btn);
    }
    $("#request-form").onsubmit = onRequestSubmit;
    $("#to-login").onclick = (e) => {
      e.preventDefault();
      state.step = "login";
      state.notice = null;
      state.errors = {};
      renderCard(true);
    };
  } else if (state.step === "reset") {
    card.innerHTML = `
      <h2 id="step-title" tabindex="-1">${escapeHtml(t("resetTitle"))}</h2>
      <p class="subtitle">${escapeHtml(t("resetText"))} <strong>${escapeHtml(
      state.email
    )}</strong>${escapeHtml(t("resetTextSuffix"))}</p>
      ${noticeHtml}
      <form id="reset-form" novalidate aria-busy="${state.busy}">
        <label class="field">
          <span>${escapeHtml(t("code"))}</span>
          <input
            id="code"
            type="text"
            inputmode="numeric"
            autocomplete="one-time-code"
            maxlength="6"
            value="${escapeHtml(state.code)}"
            aria-invalid="${Boolean(err.code)}"
            ${err.code ? 'aria-describedby="code-err"' : ""}
          />
          ${
            err.code
              ? `<span class="error" id="code-err">${escapeHtml(
                  t(err.code)
                )}</span>`
              : ""
          }
        </label>
        <label class="field">
          <span>${escapeHtml(t("newPassword"))}</span>
          <div class="pw-wrap">
            <input
              id="new-password"
              type="${state.showPassword ? "text" : "password"}"
              autocomplete="new-password"
              value="${escapeHtml(state.newPassword)}"
              aria-invalid="${Boolean(err.newPassword)}"
              aria-describedby="pw-help${err.newPassword ? " pw-err" : ""}"
            />
            <button
              type="button"
              id="toggle-pw"
              class="pw-toggle"
              aria-label="${escapeHtml(
                t(state.showPassword ? "hide" : "show")
              )}"
            >${state.showPassword ? "🙈" : "👁"}</button>
          </div>
          <span class="help" id="pw-help">${escapeHtml(t("passwordHelp"))}</span>
          ${
            err.newPassword
              ? `<span class="error" id="pw-err">${escapeHtml(
                  t(err.newPassword)
                )}</span>`
              : ""
          }
        </label>
        <button class="btn wide" type="submit" ${state.busy ? "disabled" : ""}>
          ${escapeHtml(t(state.busy ? "working" : "resetPassword"))}
        </button>
      </form>
      <div class="links">
        <span>${escapeHtml(t("noCode"))}</span>
        <button type="button" class="link-btn" id="resend-btn" ${
          state.busy ? "disabled" : ""
        }>${escapeHtml(t("resend"))}</button>
        <button type="button" class="link-btn" id="change-email-btn">${escapeHtml(
          t("changeEmail")
        )}</button>
      </div>
    `;
    $("#reset-form").onsubmit = onResetSubmit;
    $("#toggle-pw").onclick = () => {
      state.code = $("#code").value;
      state.newPassword = $("#new-password").value;
      state.showPassword = !state.showPassword;
      renderCard(false);
    };
    $("#resend-btn").onclick = onResend;
    $("#change-email-btn").onclick = () => {
      state.attemptId += 1;
      state.step = "request";
      state.code = "";
      state.newPassword = "";
      state.errors = {};
      state.notice = null;
      renderCard(true);
    };
  } else if (state.step === "success") {
    card.innerHTML = `
      <h2 id="step-title" tabindex="-1">${escapeHtml(t("successTitle"))}</h2>
      <p class="subtitle">${escapeHtml(t("successText"))}</p>
      <a href="#login" class="btn wide" id="go-login">${escapeHtml(
        t("toSignIn")
      )}</a>
    `;
    $("#go-login").onclick = (e) => {
      e.preventDefault();
      state.step = "login";
      state.notice = null;
      state.errors = {};
      renderCard(true);
    };
  } else if (state.step === "login") {
    card.innerHTML = `
      <h2 id="step-title" tabindex="-1">${escapeHtml(t("loginTitle"))}</h2>
      <p class="subtitle">${escapeHtml(t("loginText"))}</p>
      <p class="notice" role="status">${escapeHtml(t("loginDemo"))}</p>
      ${noticeHtml}
      <form id="login-form" novalidate>
        <label class="field">
          <span>${escapeHtml(t("email"))}</span>
          <input id="login-email" type="email" value="${escapeHtml(
            state.email
          )}" />
        </label>
        <label class="field">
          <span>${escapeHtml(t("password"))}</span>
          <input id="login-pw" type="password" value="" />
        </label>
        <button class="btn wide" type="submit">${escapeHtml(t("signIn"))}</button>
      </form>
      <div class="links">
        <a href="#forgot" id="back-forgot">${escapeHtml(t("forgot"))}</a>
      </div>
    `;
    $("#login-form").onsubmit = (e) => {
      e.preventDefault();
      const pw = $("#login-pw").value;
      if (pw === state.currentPassword) {
        state.step = "workshops";
        state.notice = null;
      } else {
        state.notice = { key: "loginInvalid", kind: "error" };
      }
      renderCard(true);
    };
    $("#back-forgot").onclick = (e) => {
      e.preventDefault();
      state.step = "request";
      state.notice = null;
      renderCard(true);
    };
  } else {
    card.innerHTML = `
      <h2 id="step-title" tabindex="-1">${escapeHtml(
        t("destinationTitle")
      )}</h2>
      <p class="subtitle">${escapeHtml(t("destinationText"))}</p>
    `;
  }

  if (focusHeading) {
    $("#step-title")?.focus();
  }
}

function runAsync(fn) {
  const myAttempt = state.attemptId;
  state.busy = true;
  renderCard(false);
  setTimeout(() => {
    state.busy = false;
    if (myAttempt !== state.attemptId) return;
    fn();
  }, 250);
}

function onRequestSubmit(e) {
  e.preventDefault();
  if (state.busy) return;
  const email = $("#email").value.trim();
  state.email = email;
  state.errors = {};
  state.notice = null;
  if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
    state.errors = { email: "emailInvalid" };
    renderCard(false);
    return;
  }
  runAsync(() => {
    if (state.scenario === "rate") {
      state.notice = { key: "rate", kind: "error" };
      renderCard(false);
      return;
    }
    if (state.scenario === "unavailable") {
      state.notice = { key: "unavailable", kind: "error" };
      renderCard(false);
      return;
    }
    if (state.scenario === "lost") {
      state.notice = { key: "requestLost", kind: "error" };
      renderCard(false);
      return;
    }
    state.issuedAt = state.now;
    state.step = "reset";
    state.code = "";
    state.newPassword = "";
    renderCard(true);
  });
}

function onResend() {
  if (state.busy) return;
  state.code = $("#code").value;
  state.newPassword = $("#new-password").value;
  state.errors = {};
  state.notice = null;
  runAsync(() => {
    if (state.scenario === "rate") {
      state.notice = { key: "rate", kind: "error" };
      renderCard(false);
      return;
    }
    if (state.scenario === "unavailable") {
      state.notice = { key: "unavailable", kind: "error" };
      renderCard(false);
      return;
    }
    if (state.scenario === "lost") {
      state.notice = { key: "resendLost", kind: "error" };
      renderCard(false);
      return;
    }
    state.usedCodes.add(state.activeCode);
    state.activeCode = String(Math.floor(100000 + Math.random() * 900000));
    state.issuedAt = state.now;
    state.code = "";
    state.notice = { key: "sent" };
    renderCard(false);
  });
}

function onResetSubmit(e) {
  e.preventDefault();
  if (state.busy) return;
  const code = $("#code").value.trim();
  const newPassword = $("#new-password").value;
  state.code = code;
  state.newPassword = newPassword;
  state.errors = {};
  state.notice = null;

  if (!CODE_RE.test(code)) state.errors.code = "codeInvalid";
  if (!PASSWORD_RE.test(newPassword)) state.errors.newPassword = "passwordInvalid";
  if (Object.keys(state.errors).length) {
    renderCard(false);
    return;
  }

  runAsync(() => {
    if (state.scenario === "rate") {
      state.notice = { key: "rate", kind: "error" };
      renderCard(false);
      return;
    }
    if (state.scenario === "unavailable") {
      state.notice = { key: "unavailable", kind: "error" };
      renderCard(false);
      return;
    }
    if (state.scenario === "lost") {
      state.notice = { key: "resetLost", kind: "error" };
      renderCard(false);
      return;
    }
    const expired =
      state.scenario === "expired" || state.now - state.issuedAt > TTL_MS;
    if (
      state.scenario === "unknown" ||
      expired ||
      state.usedCodes.has(code) ||
      code !== state.activeCode
    ) {
      state.notice = { key: "invalidCode", kind: "error" };
      renderCard(false);
      return;
    }
    state.usedCodes.add(code);
    state.currentPassword = newPassword;
    state.code = "";
    state.newPassword = "";
    state.step = "success";
    state.notice = null;
    renderCard(true);
  });
}

// Wire chrome & review controls
const scenarioSelect = $("#scenario");
scenarios.forEach((s) => {
  const opt = document.createElement("option");
  opt.value = s.id;
  opt.textContent = s.label;
  scenarioSelect.appendChild(opt);
});
scenarioSelect.onchange = () => {
  state.scenario = scenarioSelect.value;
};
$("#advance").onclick = () => {
  state.now += 16 * 60 * 1000;
};
$("#reset").onclick = () => {
  const lang = state.lang;
  const theme = state.theme;
  state = initialState();
  state.lang = lang;
  state.theme = theme;
  scenarioSelect.value = state.scenario;
  renderCard(true);
};
$("#theme").onclick = () => {
  state.theme = state.theme === "light" ? "dark" : "light";
  renderCard(false);
};
$("#locale").onclick = () => {
  const menu = $("#languages");
  const open = !menu.hidden;
  menu.hidden = open;
  $("#locale").setAttribute("aria-expanded", String(!open));
};
$("#languages").onclick = (e) => {
  const lang = e.target.dataset.lang;
  if (!lang) return;
  state.lang = lang;
  $("#languages").hidden = true;
  $("#locale").setAttribute("aria-expanded", "false");
  renderCard(false);
};

renderCard(false);
