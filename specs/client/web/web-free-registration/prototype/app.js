const state = {
  data: null,
  workshopSlug: "design-sprint",
  role: "STUDENT",
  scenario: "happy",
  locale: "en",
  theme: "light",
  registeredBySlug: {},
  seatOverrides: {},
  submitting: false,
  idempotencyKey: null,
  lastResult: null,
};

const el = (id) => document.getElementById(id);

function t(key, vars = {}) {
  const dict = state.data.copy[state.locale] || state.data.copy.en;
  let text = dict[key] || key;
  for (const [k, v] of Object.entries(vars)) {
    text = text.replace(`{${k}}`, String(v));
  }
  return text;
}

function newIdempotencyKey() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return `mock-idem-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function formatDateTime(iso, tz) {
  const loc = state.locale === "vi" ? "vi-VN" : "en-US";
  return new Intl.DateTimeFormat(loc, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: tz,
  }).format(new Date(iso));
}

function formatPrice(price) {
  if (price === 0) return t("free");
  const loc = state.locale === "vi" ? "vi-VN" : "en-US";
  return new Intl.NumberFormat(loc, {
    style: "currency",
    currency: "VND",
  }).format(price);
}

function currentWorkshop() {
  return state.data.workshops.find((w) => w.slug === state.workshopSlug);
}

function effectiveSeats(ws) {
  return state.seatOverrides[ws.slug] ?? ws.seats;
}

function activeRegistration(ws) {
  if (state.registeredBySlug[ws.slug]) return state.registeredBySlug[ws.slug];
  if (state.scenario === "already-registered" && state.role === "STUDENT") {
    return { id: "0f1e2d3c-1111-4a1b-8c2d-000000000001", status: "CONFIRMED" };
  }
  return null;
}

function render() {
  const ws = currentWorkshop();
  if (!ws) return;

  document.documentElement.lang = state.locale;
  document.documentElement.dataset.theme = state.theme;
  el("ctl-locale").textContent = state.locale.toUpperCase();
  el("ctl-theme").textContent = `Theme: ${state.theme === "dark" ? "Dark" : "Light"}`;
  el("ctl-idempotency").textContent = state.idempotencyKey
    ? `Idempotency-Key: ${state.idempotencyKey.slice(0, 13)}…`
    : "";

  el("nav-discover").textContent = t("discover");
  el("nav-tickets").textContent = t("myTickets");
  el("back-link").textContent = `← ${t("backToCatalog")}`;

  el("ws-eyebrow").textContent = ws.price === 0 ? t("free") : formatPrice(ws.price);
  el("ws-title").textContent = ws.title[state.locale];
  el("ws-desc").textContent = ws.description[state.locale];
  el("ws-speaker").textContent = `${t("speakers")}: ${ws.speaker}`;

  el("lbl-time").textContent = t("time");
  el("ws-time").textContent = `${formatDateTime(ws.startsAt, ws.timezone)} · ${ws.timezone}`;
  el("lbl-location").textContent = t("location");
  el("ws-location").textContent = ws.location;
  el("lbl-fee").textContent = t("fee");
  el("ws-fee").textContent = formatPrice(ws.price);

  const seats = effectiveSeats(ws);
  const seatsEl = el("ws-seats");
  seatsEl.className = seats > 0 ? "seats-ok" : "seats-full";
  seatsEl.textContent = seats > 0 ? t("seatsLeft", { count: seats }) : t("soldOut");

  const ctaArea = el("ws-cta-area");
  ctaArea.innerHTML = "";

  const reg = activeRegistration(ws);
  if (state.role === "VISITOR" && seats > 0) {
    const link = document.createElement("a");
    link.className = "btn full";
    link.href = `#login?next=/workshops/${ws.slug}`;
    link.textContent = t("signInToContinue");
    ctaArea.appendChild(link);
  } else if (state.role === "STUDENT" && reg) {
    const chip = document.createElement("div");
    chip.className = "status-chip";
    chip.textContent = t("registeredBadge");
    ctaArea.appendChild(chip);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn full";
    btn.textContent = t("viewTicket");
    btn.addEventListener("click", () => openTicketPreview(ws, reg.id));
    ctaArea.appendChild(btn);
  } else if (state.role === "STUDENT" && ws.price > 0 && seats > 0) {
    const p = document.createElement("p");
    p.className = "notice";
    p.textContent = t("paidNotice");
    ctaArea.appendChild(p);
  } else if (state.role === "STUDENT" && ws.price === 0 && seats > 0) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "btn-open-register";
    btn.className = "btn full";
    btn.textContent = t("registerFree");
    btn.addEventListener("click", openConfirmDialog);
    ctaArea.appendChild(btn);
  } else if (state.role === "ORGANIZER") {
    const p = document.createElement("p");
    p.className = "muted";
    p.textContent = t("nonStudentNotice");
    ctaArea.appendChild(p);
  }
}

function openConfirmDialog() {
  state.idempotencyKey = newIdempotencyKey();
  state.lastResult = null;
  state.submitting = false;
  renderDialog();
  el("reg-dialog").showModal();
}

function closeDialog() {
  if (state.submitting) return;
  el("reg-dialog").close();
  state.idempotencyKey = null;
  state.lastResult = null;
  render();
  el("btn-open-register")?.focus();
}

function renderDialog() {
  const ws = currentWorkshop();
  const titleEl = el("dlg-title");
  const descEl = el("dlg-desc");
  const summaryEl = el("dlg-summary");
  const feedbackEl = el("dlg-feedback");
  const actionsEl = el("dlg-actions");

  el("dlg-close").disabled = state.submitting;
  actionsEl.innerHTML = "";
  feedbackEl.className = "notice hidden";
  feedbackEl.textContent = "";

  if (state.lastResult?.kind === "confirmed") {
    titleEl.textContent = t("successTitle");
    descEl.textContent = t("successBody");
    summaryEl.innerHTML = `<dt>${t("registrationRef")}</dt><dd><code>${state.lastResult.id}</code></dd>`;
    feedbackEl.className = "notice success";
    feedbackEl.textContent = `${ws.title[state.locale]} · ${t("registeredBadge")}`;

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "btn secondary";
    closeBtn.textContent = t("close");
    closeBtn.addEventListener("click", closeDialog);

    const ticketBtn = document.createElement("button");
    ticketBtn.type = "button";
    ticketBtn.className = "btn";
    ticketBtn.textContent = t("viewTicket");
    ticketBtn.addEventListener("click", () => {
      const id = state.lastResult.id;
      closeDialog();
      openTicketPreview(ws, id);
    });

    actionsEl.append(closeBtn, ticketBtn);
    return;
  }

  titleEl.textContent = t("dialogTitle");
  descEl.textContent = t("dialogSubtitle");
  summaryEl.innerHTML = `
    <dt>${t("time")}</dt><dd>${formatDateTime(ws.startsAt, ws.timezone)}</dd>
    <dt>${t("location")}</dt><dd>${ws.location}</dd>
    <dt>${t("fee")}</dt><dd>${formatPrice(ws.price)}</dd>
  `;

  if (state.lastResult && state.lastResult.kind !== "confirmed") {
    feedbackEl.className = "notice error";
    const map = {
      "capacity-full": "errCapacityFull",
      "already-registered": "errAlreadyRegistered",
      "schedule-overlap": "errScheduleOverlap",
      "rate-limited": "errRateLimited",
      unavailable: "errUnavailable",
      offline: "errOffline",
      "session-expired": "errSessionExpired",
    };
    feedbackEl.textContent = t(map[state.lastResult.kind] || "errUnavailable");
  }

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "btn secondary";
  cancelBtn.textContent = t("cancel");
  cancelBtn.disabled = state.submitting;
  cancelBtn.addEventListener("click", closeDialog);

  const confirmBtn = document.createElement("button");
  confirmBtn.type = "button";
  confirmBtn.className = "btn";
  confirmBtn.disabled = state.submitting;
  confirmBtn.textContent = state.submitting
    ? t("submitting")
    : state.lastResult
      ? t("retry")
      : t("confirm");
  confirmBtn.addEventListener("click", submitRegistration);

  actionsEl.append(cancelBtn, confirmBtn);
}

async function submitRegistration() {
  if (state.submitting) return;
  const ws = currentWorkshop();
  state.submitting = true;
  renderDialog();

  const delay = state.scenario === "slow" ? 1200 : 180;
  await new Promise((r) => setTimeout(r, delay));

  state.submitting = false;
  if (state.scenario === "happy" || state.scenario === "slow") {
    const newId = "0f1e2d3c-9999-4a1b-8c2d-000000000099";
    state.registeredBySlug[ws.slug] = { id: newId, status: "CONFIRMED" };
    state.seatOverrides[ws.slug] = Math.max(0, effectiveSeats(ws) - 1);
    state.lastResult = { kind: "confirmed", id: newId };
  } else {
    if (state.scenario === "capacity-full") {
      state.seatOverrides[ws.slug] = 0;
    }
    state.lastResult = { kind: state.scenario };
  }
  render();
  renderDialog();
}

function openTicketPreview(ws, regId) {
  el("detail-view").classList.add("hidden");
  el("ticket-preview").classList.remove("hidden");
  el("ticket-title").textContent = ws.title[state.locale];
  el("ticket-ref").textContent = `${t("registrationRef")}: ${regId}`;
  el("ticket-meta").textContent = `${formatDateTime(ws.startsAt, ws.timezone)} · ${ws.location}`;
}

function closeTicketPreview() {
  el("ticket-preview").classList.add("hidden");
  el("detail-view").classList.remove("hidden");
}

async function init() {
  const res = await fetch("./fixtures/scenarios.json");
  state.data = await res.json();

  const wsSelect = el("ctl-workshop");
  for (const w of state.data.workshops) {
    const opt = document.createElement("option");
    opt.value = w.slug;
    opt.textContent = `${w.title.en} (${w.price === 0 ? "Free" : "Paid"}, ${w.seats} seats)`;
    wsSelect.appendChild(opt);
  }
  wsSelect.addEventListener("change", (e) => {
    state.workshopSlug = e.target.value;
    closeTicketPreview();
    render();
  });

  const scSelect = el("ctl-scenario");
  for (const s of state.data.scenarios) {
    const opt = document.createElement("option");
    opt.value = s.id;
    opt.textContent = s.label;
    scSelect.appendChild(opt);
  }
  scSelect.addEventListener("change", (e) => {
    state.scenario = e.target.value;
    render();
  });

  el("ctl-role").addEventListener("change", (e) => {
    state.role = e.target.value;
    closeTicketPreview();
    render();
  });

  el("ctl-locale").addEventListener("click", () => {
    state.locale = state.locale === "en" ? "vi" : "en";
    render();
    if (el("reg-dialog").open) renderDialog();
  });

  el("ctl-theme").addEventListener("click", () => {
    state.theme = state.theme === "light" ? "dark" : "light";
    render();
  });

  el("ctl-reset").addEventListener("click", () => {
    state.workshopSlug = "design-sprint";
    state.role = "STUDENT";
    state.scenario = "happy";
    state.registeredBySlug = {};
    state.seatOverrides = {};
    state.idempotencyKey = null;
    state.lastResult = null;
    wsSelect.value = "design-sprint";
    el("ctl-role").value = "STUDENT";
    scSelect.value = "happy";
    closeTicketPreview();
    if (el("reg-dialog").open) el("reg-dialog").close();
    render();
  });

  el("dlg-close").addEventListener("click", closeDialog);
  el("reg-dialog").addEventListener("cancel", (e) => {
    if (state.submitting) e.preventDefault();
  });
  el("btn-back-detail").addEventListener("click", closeTicketPreview);

  render();
}

void init();
