const [fixture, translations] = await Promise.all([
  fetch("fixtures/scenarios.json").then((r) => r.json()),
  fetch("fixtures/copy.json").then((r) => r.json()),
]);
const $ = (selector) => document.querySelector(selector);
const copy = (key) => translations[state.locale][key] || key;
const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const state = {
  locale: "en",
  screen: location.hash === "#login" ? "login" : "register",
  email: "",
  name: "",
  password: "",
  code: "",
  notice: "",
  errors: {},
  busy: false,
  generation: 0,
  accounts: structuredClone(fixture.accounts),
  clock: 0,
  otp: fixture.code,
  expiry: fixture.ttlMinutes,
  visible: false,
};
const content = $("#content");
const scenario = $("#scenario");
scenario.innerHTML = fixture.scenarios
  .map((s) => `<option value="${s.id}">${escapeHtml(s.label)}</option>`)
  .join("");
$("#sample-code").textContent = fixture.code;
const account = () =>
  state.accounts.find(
    (a) => a.email.toLowerCase() === state.email.toLowerCase(),
  );
const button = (label, action, cls = "link") =>
  `<button type="button" class="${cls}" data-action="${action}">${copy(label)}</button>`;
const field = (name, label, type, value, help = "") =>
  `<div class="field"><label for="${name}">${copy(label)}</label><div class="${name === "password" ? "password-wrap" : ""}"><input id="${name}" name="${name}" type="${type}" value="${escapeHtml(value)}" ${name === "code" ? 'inputmode="numeric" autocomplete="one-time-code" maxlength="6"' : ""} ${name === "email" ? 'autocomplete="email" maxlength="254"' : ""} ${name === "name" ? 'autocomplete="name" maxlength="200"' : ""} ${name === "password" ? 'autocomplete="new-password" maxlength="255"' : ""} aria-invalid="${!!state.errors[name]}" aria-describedby="${name}-error${help ? " " + name + "-help" : ""}">${name === "password" ? `<button class="password-toggle" type="button" data-action="toggle" aria-label="${copy(state.visible ? "hide" : "show")}" aria-pressed="${state.visible}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>${state.visible ? '<path d="M4 4l16 16"/>' : ""}</svg></button>` : ""}</div>${help ? `<p class="requirements" id="${name}-help">${copy(help)}</p>` : ""}<span class="field-error" id="${name}-error">${state.errors[name] ? copy(state.errors[name]) : ""}</span></div>`;
function render(focus = false) {
  document.documentElement.lang = state.locale;
  document.title =
    (state.screen === "verify"
      ? copy("verifyTitle")
      : state.screen === "success"
        ? copy("successTitle")
        : state.screen === "login"
          ? copy("loginTitle")
          : state.screen === "resume"
            ? copy("resumeTitle")
            : state.screen === "destination"
              ? copy("destinationTitle")
              : copy("createTitle")) + " · UniHub";
  document
    .querySelectorAll("[data-text]")
    .forEach((el) => (el.textContent = copy(el.dataset.text)));
  $("#locale").textContent = state.locale === "en" ? "EN" : "VN";
  const notice = state.notice
    ? `<div class="notice ${state.notice === "sent" ? "success" : "error"}" role="${state.notice === "sent" ? "status" : "alert"}"><p>${copy(state.notice)}</p></div>`
    : "";
  const heading = (title, subtitle) =>
    `<h1 id="page-title" tabindex="-1">${copy(title)}</h1><p class="subtitle">${subtitle}</p>${notice}`;
  if (state.screen === "register")
    content.innerHTML =
      heading("createTitle", copy("createText")) +
      `<form id="form" novalidate aria-busy="${state.busy}">${field("name", "fullName", "text", state.name)}${field("email", "email", "email", state.email)}${field("password", "password", state.visible ? "text" : "password", state.password, "passwordHelp")}<div class="form-actions"><button class="btn wide" ${state.busy ? "disabled" : ""}>${copy(state.busy ? "working" : "create")}</button></div></form><p class="join">${copy("haveAccount")} <a href="#login" data-action="login">${copy("signIn")}</a></p><div class="secondary-actions">${button("resume", "resume")}</div>`;
  if (state.screen === "resume")
    content.innerHTML =
      heading("resumeTitle", copy("resumeText")) +
      `<form id="form" novalidate>${field("email", "email", "email", state.email)}<div class="form-actions"><button class="btn wide">${copy("continue")}</button></div></form>${button("return", "register", "link back-link")}`;
  if (state.screen === "verify")
    content.innerHTML =
      heading(
        "verifyTitle",
        `${copy("verifyText")} <span class="email-display">${escapeHtml(state.email)}</span>.`,
      ) +
      `<form id="form" novalidate aria-busy="${state.busy}">${field("code", "code", "text", state.code)}<div class="form-actions"><button class="btn wide" ${state.busy ? "disabled" : ""}>${copy(state.busy ? "working" : "verify")}</button></div></form><p class="join">${copy("noCode")} ${button("resend", "resend")}</p><div class="secondary-actions">${button("changeEmail", "resume")}<a href="#login" data-action="login">${copy("backLogin")}</a></div>`;
  if (state.screen === "success")
    content.innerHTML =
      `<div class="success-mark" aria-hidden="true">✓</div>` +
      heading("successTitle", copy("successText")) +
      `<a class="btn wide" href="#login" data-action="login">${copy("toSignIn")}</a>`;
  if (state.screen === "login")
    content.innerHTML =
      heading("loginTitle", copy("loginText")) +
      `<form id="form" novalidate>${field("email", "email", "email", state.email)}${field("password", "password", state.visible ? "text" : "password", state.password)}<div class="form-actions"><button class="btn wide">${copy("signIn")}</button></div></form><p class="join">${button("goRegister", "register")}</p>`;
  if (state.screen === "destination")
    content.innerHTML =
      heading("destinationTitle", copy("destinationText")) +
      `<a class="btn wide" href="#register">${copy("goRegister")}</a>`;
  if (focus) $("#page-title")?.focus();
}
function navigate(screen) {
  state.generation++;
  state.screen = screen;
  state.notice = "";
  state.errors = {};
  state.code = "";
  state.password = "";
  state.busy = false;
  location.hash = screen;
  render(true);
}
function validate(name, value) {
  if (name === "name") return value.trim() ? "" : "required";
  if (name === "email")
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
      ? ""
      : "emailInvalid";
  if (name === "password")
    return value.length >= 8 &&
      /[A-Z]/.test(value) &&
      /[a-z]/.test(value) &&
      /[0-9]/.test(value) &&
      /[^A-Za-z0-9\s]/.test(value)
      ? ""
      : "passwordInvalid";
  return /^\d{6}$/.test(value.trim()) ? "" : "codeInvalid";
}
function readForm() {
  const form = $("#form");
  if (!form) return;
  for (const input of form.querySelectorAll("input"))
    state[input.name] = input.value;
}
async function operate(kind) {
  if (state.busy) return;
  state.notice = "";
  state.errors = {};
  const names =
    kind === "create"
      ? ["name", "email", "password"]
      : kind === "verify"
        ? ["code"]
        : [];
  names.forEach((name) => {
    const err = validate(name, state[name]);
    if (err) state.errors[name] = err;
  });
  if (Object.keys(state.errors).length) {
    render();
    $("#" + Object.keys(state.errors)[0]).focus();
    return;
  }
  state.email = state.email.trim();
  state.busy = true;
  render();
  const generation = state.generation;
  const selected = scenario.value;
  await new Promise((r) =>
    setTimeout(r, selected === "slow" ? 1800 : fixture.latencyMs),
  );
  if (generation !== state.generation) return;
  state.busy = false;
  if (selected === "offline" || selected === "rate") {
    state.notice = selected === "offline" ? "unavailable" : "rate";
    render();
    return;
  }
  if (kind === "create") {
    if (account()) {
      state.notice = "duplicate";
      render();
      return;
    }
    state.accounts.push({
      email: state.email,
      status: "inactive",
      password: state.password,
    });
    state.otp = fixture.code;
    state.expiry = state.clock + fixture.ttlMinutes;
    state.password = "";
    if (selected === "create-lost") {
      state.notice = "createLost";
      render();
      return;
    }
    navigate("verify");
    return;
  }
  if (!account()) {
    state.notice = "missing";
    render();
    return;
  }
  if (account().status === "active") {
    state.notice = "active";
    render();
    return;
  }
  if (kind === "resend") {
    state.otp =
      state.otp === fixture.code ? fixture.replacementCode : fixture.code;
    state.expiry = state.clock + fixture.ttlMinutes;
    state.code = "";
    $("#sample-code").textContent = state.otp;
    state.notice = selected === "resend-lost" ? "resendLost" : "sent";
    render();
    return;
  }
  if (state.code.trim() !== state.otp || state.clock >= state.expiry) {
    state.errors.code = "invalidCode";
    render();
    $("#code").focus();
    return;
  }
  account().status = "active";
  state.code = "";
  if (selected === "verify-lost") {
    state.notice = "verifyLost";
    render();
    return;
  }
  navigate("success");
}
content.addEventListener("input", (event) => {
  if (event.target.name) state[event.target.name] = event.target.value;
});
content.addEventListener("submit", (event) => {
  event.preventDefault();
  readForm();
  if (state.screen === "login") {
    const user = account();
    if (user?.status === "active" && user.password === state.password) {
      state.password = "";
      navigate("destination");
    } else {
      state.notice = "loginInvalid";
      render();
    }
    return;
  }
  if (state.screen === "resume") {
    const err = validate("email", state.email);
    if (err) {
      state.errors = { email: err };
      render();
      $("#email").focus();
    } else {
      state.email = state.email.trim();
      navigate("verify");
    }
    return;
  }
  operate(state.screen === "register" ? "create" : "verify");
});
content.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  event.preventDefault();
  readForm();
  const action = target.dataset.action;
  if (action === "toggle") {
    state.visible = !state.visible;
    render();
    $("#password").focus();
  } else if (action === "resend") operate("resend");
  else navigate(action);
});
$("#theme").addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme !== "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  $("#logo").src = dark ? "unihub-logo-dark.svg" : "unihub-logo.svg";
  $("#theme").textContent = dark ? "☀" : "☾";
});
$("#locale").addEventListener("click", () => {
  const open = $("#languages").hidden;
  $("#languages").hidden = !open;
  $("#locale").setAttribute("aria-expanded", String(open));
});
$("#languages").addEventListener("click", (event) => {
  if (!event.target.dataset.lang) return;
  readForm();
  state.locale = event.target.dataset.lang;
  $("#languages").hidden = true;
  $("#locale").setAttribute("aria-expanded", "false");
  render();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("#languages").hidden) {
    $("#languages").hidden = true;
    $("#locale").setAttribute("aria-expanded", "false");
    $("#locale").focus();
  }
});
$("#advance").addEventListener("click", () => {
  state.clock += 16;
});
$("#activate-other").addEventListener("click", () => {
  if (account()) account().status = "active";
});
$("#reset").addEventListener("click", () => {
  state.accounts = structuredClone(fixture.accounts);
  state.clock = 0;
  state.otp = fixture.code;
  state.expiry = fixture.ttlMinutes;
  state.email = "";
  state.name = "";
  state.password = "";
  scenario.value = "normal";
  $("#sample-code").textContent = fixture.code;
  navigate("register");
});
$(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  $("#main").focus();
});
window.addEventListener("hashchange", () => {
  const screen = location.hash.slice(1);
  if (
    [
      "register",
      "resume",
      "verify",
      "success",
      "login",
      "destination",
    ].includes(screen) &&
    screen !== state.screen
  )
    navigate(screen);
  else if (
    ![
      "register",
      "resume",
      "verify",
      "success",
      "login",
      "destination",
    ].includes(screen)
  )
    navigate("login");
});
render();
