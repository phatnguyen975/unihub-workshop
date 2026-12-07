const state = {
  data: null,
  workshopSlug: "ai-lab",
  role: "STUDENT",
  scenario: "paid-happy",
  locale: "en",
  theme: "light",
  registrationsBySlug: {},
  seatOverrides: {},
  dialog: null,
  ticket: null,
  signedIn: false,
  lastTrigger: null,
};

const el = (id) => document.getElementById(id);

const SEED_PENDING_ID = "0f1e2d3c-1111-4a1b-8c2d-0000000000a1";
const SEED_CONFIRMED_ID = "0f1e2d3c-1111-4a1b-8c2d-0000000000a2";
const NEW_ID = "0f1e2d3c-9999-4a1b-8c2d-0000000000b1";

const RESERVES_THEN_PAYS = new Set([
  "paid-happy",
  "paid-slow",
  "payment-failed",
  "payment-pending",
  "payment-pending-then-confirmed",
  "payment-timeout",
]);

function t(key, vars = {}) {
  const dict = state.data.copy[state.locale] || state.data.copy.en;
  let text = dict[key] || key;
  for (const [k, v] of Object.entries(vars)) {
    text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}

function newIdempotencyKey() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return `mock-idem-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatDateTime(iso, tz) {
  const loc = state.locale === "vi" ? "vi-VN" : "en-US";
  return new Intl.DateTimeFormat(loc, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: tz,
  }).format(new Date(iso));
}

function formatPrice(price, currency) {
  if (price === 0) return t("free");
  const loc = state.locale === "vi" ? "vi-VN" : "en-US";
  return new Intl.NumberFormat(loc, {
    style: "currency",
    currency: currency || "VND",
    maximumFractionDigits: 0,
  }).format(price);
}

function currentWorkshop() {
  return state.data.workshops.find((w) => w.slug === state.workshopSlug);
}

function effectiveSeats(ws) {
  return state.seatOverrides[ws.slug] ?? ws.seats;
}

function adjustSeats(ws, delta) {
  state.seatOverrides[ws.slug] = Math.max(0, effectiveSeats(ws) + delta);
}

function makeRegistration(ws, status, id) {
  return {
    id,
    workshopId: ws.workshopId,
    slug: ws.slug,
    status,
    priceAtRegistration: ws.price,
    currency: ws.currency,
    createdAt: new Date().toISOString(),
  };
}

function activeRegistration(ws) {
  if (state.role !== "STUDENT") return null;
  const local = state.registrationsBySlug[ws.slug];
  if (local) return local;
  if (state.scenario === "existing-pending") {
    return makeRegistration(ws, "PENDING", SEED_PENDING_ID);
  }
  if (state.scenario === "existing-confirmed") {
    return makeRegistration(ws, "CONFIRMED", SEED_CONFIRMED_ID);
  }
  if (state.scenario === "already-registered") {
    return null;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Detail page                                                         */
/* ------------------------------------------------------------------ */

function render() {
  const ws = currentWorkshop();
  if (!ws) return;

  document.documentElement.lang = state.locale;
  document.documentElement.dataset.theme = state.theme;
  el("ctl-locale").textContent = state.locale.toUpperCase();
  el("ctl-theme").textContent = `Theme: ${state.theme === "dark" ? "Dark" : "Light"}`;
  el("ctl-workshop").value = state.workshopSlug;
  el("ctl-role").value = state.role;
  el("ctl-scenario").value = state.scenario;
  renderIdempotencyStatus();

  el("nav-discover").textContent = t("discover");
  el("nav-tickets").textContent = t("myTickets");
  el("back-link").textContent = `← ${t("backToWorkshops")}`;

  el("ws-poster").dataset.poster = ws.poster;
  el("ws-poster").setAttribute("aria-label", `${ws.title[state.locale]} poster`);
  el("ws-title").textContent = ws.title[state.locale];
  el("ws-desc").textContent = ws.description[state.locale];
  el("ws-about-heading").textContent = t("about");
  el("ws-speakers-heading").textContent = t("speakers");
  el("ws-eyebrow").textContent = formatPrice(ws.price, ws.currency);
  el("ws-price").textContent = formatPrice(ws.price, ws.currency);

  el("lbl-time").textContent = t("time");
  el("ws-time").textContent = formatRange(ws);
  el("lbl-location").textContent = t("location");
  el("ws-location").textContent = ws.location;

  el("ws-speakers").innerHTML = ws.speakers
    .map(
      (s) =>
        `<li><span class="avatar" aria-hidden="true">${s.name
          .split(" ")
          .slice(0, 2)
          .map((p) => p[0])
          .join("")}</span>${s.name}</li>`,
    )
    .join("");

  const seats = effectiveSeats(ws);
  const seatsEl = el("ws-seats");
  seatsEl.className = `seats ${seats > 0 ? "ok" : "full"}`;
  seatsEl.textContent = seats > 0 ? t("seatsLeft", { count: seats }) : t("soldOut");

  renderAccount();
  renderCta(ws, seats);
  renderTicketPage();
}

function renderAccount() {
  const student = state.data.student;
  el("account-name").textContent = state.role === "STUDENT" ? student.name : state.role;
  el("account-name").previousElementSibling.textContent =
    state.role === "STUDENT"
      ? student.name
          .split(" ")
          .map((p) => p[0])
          .join("")
      : state.role.slice(0, 2);
}

function renderCta(ws, seats) {
  const cta = el("ws-cta-area");
  cta.innerHTML = "";
  const reg = activeRegistration(ws);
  const published = ws.published !== false;

  if (state.role === "ORGANIZER" || state.role === "STAFF") {
    cta.appendChild(note(t("nonStudent")));
    return;
  }

  if (state.role === "VISITOR") {
    if (published && seats > 0) {
      cta.appendChild(link(`#login?next=/workshops/${ws.slug}`, t("signIn"), "btn full"));
    }
    return;
  }

  if (ws.price === 0) {
    cta.appendChild(note(t("freeHandledElsewhere")));
    return;
  }

  if (reg?.status === "CONFIRMED") {
    cta.appendChild(chip(t("confirmedChip"), "success"));
    const viewBtn = actionButton(t("viewTicket"), "btn full", () => openTicket(reg), true);
    viewBtn.id = "cta-primary";
    cta.appendChild(viewBtn);
    return;
  }

  if (reg?.status === "PENDING") {
    cta.appendChild(chip(t("pendingChip"), "pending"));
    const btn = actionButton(t("continuePayment"), "btn full", () => {
      state.lastTrigger = btn;
      openDialog("resume", reg);
    });
    btn.id = "cta-primary";
    cta.appendChild(btn);
    return;
  }

  if (reg?.status === "FAILED") {
    cta.appendChild(chip(t("failedChip"), "danger"));
  }

  if (published && seats > 0) {
    const btn = actionButton(t("reserveSeat"), "btn full", () => {
      state.lastTrigger = btn;
      openDialog("new");
    });
    btn.id = "cta-primary";
    cta.appendChild(btn);
  }
}

function note(text) {
  const p = document.createElement("p");
  p.className = "muted";
  p.textContent = text;
  return p;
}

function chip(text, tone) {
  const span = document.createElement("span");
  span.className = `status-chip ${tone}`;
  span.textContent = text;
  return span;
}

function actionButton(label, className, onClick, full = false) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = className + (full ? "" : "");
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  return btn;
}

function link(href, label, className) {
  const a = document.createElement("a");
  a.href = href;
  a.className = className;
  a.textContent = label;
  a.addEventListener("click", (e) => e.preventDefault());
  return a;
}

function renderIdempotencyStatus() {
  const node = el("ctl-idempotency");
  const d = state.dialog;
  if (!d || !d.idempotencyKey) {
    node.textContent = "";
    return;
  }
  node.textContent = `${t("idemKey")}: ${d.idempotencyKey.slice(0, 13)}… · ${t(
    "attemptLabel",
    { n: d.attempt },
  )}`;
}

/* ------------------------------------------------------------------ */
/* Dialog                                                              */
/* ------------------------------------------------------------------ */

function newDialog() {
  return {
    stage: "reserve",
    reservation: null,
    error: null,
    submitting: false,
    paying: false,
    checking: false,
    idempotencyKey: newIdempotencyKey(),
    attempt: 1,
    pendingChecks: 0,
    checkedOnce: false,
    transientRetried: false,
  };
}

function openDialog(mode, reg = null) {
  const ws = currentWorkshop();
  const dialogEl = el("reg-dialog");
  const d = newDialog();

  if (mode === "resume" && reg) {
    d.stage = "pay";
    d.reservation = reg;
  }

  state.dialog = d;
  render();
  renderDialog();

  if (!dialogEl.open) dialogEl.showModal();
  renderIdempotencyStatus();
  focusDialogStart();
}

function closeDialog() {
  const d = state.dialog;
  if (!d) return;
  if (d.submitting || d.paying || d.checking) return;
  const dialogEl = el("reg-dialog");
  if (dialogEl.open) dialogEl.close();
  state.dialog = null;
  render();
  const trigger = el("cta-primary");
  if (trigger) trigger.focus();
}

function busy(d) {
  return d.submitting || d.paying || d.checking;
}

function focusDialogStart() {
  const d = state.dialog;
  if (!d) return;
  let target = el("dlg-close");
  if (d.stage === "reserve") target = el("dlg-primary");
  else if (d.stage === "pay") target = el("dlg-primary");
  else if (d.stage === "error" && d.retryable) target = el("dlg-primary");
  else target = el("dlg-close");
  requestAnimationFrame(() => target?.focus());
}

function setProgress(d) {
  const order = ["reserve", "pay", "ticket"];
  let current = 0;
  if (d.stage === "reserve" || d.stage === "error" || d.stage === "session") current = 0;
  else if (d.stage === "pay" || d.stage === "processing" || d.stage === "failed" || d.stage === "timeout")
    current = 1;
  else if (d.stage === "confirmed") current = 2;

  const labels = {
    reserve: t("progressReserve"),
    pay: t("progressPay"),
    ticket: t("progressTicket"),
  };

  const items = el("dlg-progress").querySelectorAll("li");
  items.forEach((li, index) => {
    const step = order[index];
    li.className = "";
    if (index < current) li.classList.add("complete");
    if (index === current) li.classList.add("current");
    li.querySelector(".label").textContent = labels[step];
    if (index === current) li.setAttribute("aria-current", "step");
    else li.removeAttribute("aria-current");
  });
  el("dlg-progress-wrap").setAttribute("aria-label", t("progressLabel"));
}

function renderDialog() {
  const d = state.dialog;
  if (!d) return;
  const ws = currentWorkshop();
  const titleEl = el("dlg-title");
  const descEl = el("dlg-desc");
  const bodyEl = el("dlg-body");
  const feedbackEl = el("dlg-feedback");
  const actionsEl = el("dlg-actions");

  el("dlg-close").disabled = busy(d);
  bodyEl.innerHTML = "";
  actionsEl.innerHTML = "";
  feedbackEl.className = "notice hidden";
  feedbackEl.textContent = "";
  setProgress(d);

  const headings = {
    reserve: ["dlgReserveTitle", "dlgReserveSubtitle"],
    pay: ["dlgPayTitle", "dlgPaySubtitle"],
    processing: ["pendingTitle", null],
    confirmed: ["confirmedTitle", "confirmedBody"],
    failed: ["failedTitle", null],
    timeout: ["timeoutTitle", null],
    error: ["errorTitle", null],
    session: ["sessionExpiredTitle", null],
  };
  const [titleKey, descKey] = headings[d.stage] || headings.reserve;
  titleEl.textContent = t(titleKey);
  descEl.textContent = descKey ? t(descKey) : "";
  descEl.classList.toggle("hidden", !descKey);

  if (d.stage === "reserve") renderReserveBody(bodyEl, ws, d);
  if (d.stage === "pay") renderPayBody(bodyEl, feedbackEl, d, ws);
  if (d.stage === "processing") {
    bodyEl.appendChild(waitingBox(t("pendingBody")));
    feedbackEl.className = "notice warning";
    feedbackEl.textContent = t(
      d.pendingChecks > 0 ? "pendingStill" : "expiryNotice",
    );
    if (d.pendingChecks > 0) bodyEl.appendChild(orderCard(d, ws, false));
  }
  if (d.stage === "confirmed") renderConfirmedBody(bodyEl, d, ws);
  if (d.stage === "failed" || d.stage === "timeout") {
    bodyEl.appendChild(orderCard(d, ws, false));
    feedbackEl.className = d.stage === "failed" ? "notice error" : "notice warning";
    feedbackEl.textContent = t(
      d.stage === "failed"
        ? "failedBody"
        : d.checkedOnce
          ? "timeoutFailedBody"
          : "timeoutBody",
    );
  }
  if (d.stage === "error") renderErrorBody(bodyEl, feedbackEl, d, ws);
  if (d.stage === "session") {
    feedbackEl.className = "notice warning";
    feedbackEl.textContent = t("sessionExpiredBody");
  }

  renderActions(actionsEl, d, ws);
}

function formatRange(ws) {
  const loc = state.locale === "vi" ? "vi-VN" : "en-US";
  const start = new Date(ws.startsAt);
  const end = new Date(ws.endsAt);
  const dateFmt = new Intl.DateTimeFormat(loc, {
    dateStyle: "medium",
    timeZone: ws.timezone,
  });
  const timeFmt = new Intl.DateTimeFormat(loc, {
    timeStyle: "short",
    timeZone: ws.timezone,
  });
  const sameDay =
    dateFmt.format(start) === dateFmt.format(end);
  const text = sameDay
    ? `${dateFmt.format(start)} · ${timeFmt.format(start)}–${timeFmt.format(end)}`
    : `${dateFmt.format(start)} ${timeFmt.format(start)} → ${dateFmt.format(
        end,
      )} ${timeFmt.format(end)}`;
  return `${text} · ${ws.timezone}`;
}

function renderReserveBody(bodyEl, ws, d) {
  const card = document.createElement("div");
  card.className = "summary-card dlg-section";
  card.innerHTML = `
    <h3>${t("orderSummary")}</h3>
    <dl class="order">
      <dt>${t("time")}</dt><dd>${formatRange(ws)}</dd>
      <dt>${t("location")}</dt><dd>${ws.location}</dd>
      <dt>${t("amount")}</dt><dd class="amount">${formatPrice(ws.price, ws.currency)}</dd>
    </dl>
  `;
  bodyEl.appendChild(card);
  if (d.error) {
    const feedbackEl = el("dlg-feedback");
    feedbackEl.className = "notice error";
    feedbackEl.textContent = errorText(d, ws);
  }
}

function renderPayBody(bodyEl, feedbackEl, d, ws) {
  bodyEl.appendChild(orderCard(d, ws, true));
  feedbackEl.className = "notice warning";
  feedbackEl.textContent = t("expiryNotice");
}

function renderConfirmedBody(bodyEl, d, ws) {
  const success = document.createElement("div");
  success.className = "success-card";
  success.innerHTML = `
    <div class="tick" aria-hidden="true">✓</div>
    <strong>${ws.title[state.locale]}</strong>
    <span class="status-chip success">${t("confirmedChip")}</span>
  `;
  bodyEl.appendChild(success);
  bodyEl.appendChild(orderCard(d, ws, false));
}

function orderCard(d, ws, showPriceNote) {
  const card = document.createElement("div");
  card.className = "summary-card dlg-section";
  const price = d.reservation?.priceAtRegistration ?? ws.price;
  const currency = d.reservation?.currency || ws.currency;
  card.innerHTML = `
    <h3>${t("orderSummary")}</h3>
    <dl class="order">
      <dt>${t("reservationRef")}</dt><dd><code>${d.reservation?.id ?? "—"}</code></dd>
      <dt>${t("amount")}</dt><dd class="amount">${formatPrice(price, currency)}</dd>
    </dl>
    ${showPriceNote ? `<p class="hint">${t("priceLocked")}</p>` : ""}
  `;
  return card;
}

function waitingBox(text) {
  const box = document.createElement("div");
  box.className = "waiting";
  box.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${text}</span>`;
  return box;
}

function renderErrorBody(bodyEl, feedbackEl, d, ws) {
  d.error = d.error || { kind: "unavailable" };
  feedbackEl.className = "notice error";
  feedbackEl.textContent = errorText(d, ws);
  d.retryable = isTransient(d.error.kind);
}

function errorText(d, ws) {
  const e = d.error || {};
  switch (e.kind) {
    case "capacity-full":
      return t("errCapacityFull");
    case "already-registered":
      return e.registrationStatus === "CONFIRMED"
        ? t("errAlreadyRegisteredConfirmed")
        : t("errAlreadyRegisteredPending");
    case "schedule-overlap":
      return t("errScheduleOverlap");
    case "in-flight":
      return t("errInFlight", { seconds: e.retryAfterSeconds ?? 2 });
    case "rate-limited":
      return t("errRateLimited", { seconds: e.retryAfterSeconds ?? 10 });
    case "offline":
      return t("errOffline");
    default:
      return t("errUnavailable");
  }
}

function isTransient(kind) {
  return ["in-flight", "rate-limited", "unavailable", "offline"].includes(kind);
}

function renderActions(actionsEl, d, ws) {
  const isBusy = busy(d);
  const add = (label, cls, onClick, disabled = false, id = null) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = cls;
    btn.textContent = label;
    btn.disabled = disabled;
    if (id) btn.id = id;
    btn.addEventListener("click", onClick);
    actionsEl.appendChild(btn);
    return btn;
  };

  if (d.stage === "reserve") {
    add(t("cancel"), "btn secondary", closeDialog, isBusy);
    add(
      d.submitting ? t("reserving") : t("reserveSeatAction"),
      "btn",
      reserveSeat,
      isBusy,
      "dlg-primary",
    );
    return;
  }

  if (d.stage === "pay") {
    add(t("cancel"), "btn secondary", closeDialog, isBusy);
    add(
      d.paying ? t("paying") : t("payAction", { amount: formatPrice(d.reservation?.priceAtRegistration ?? ws.price, d.reservation?.currency || ws.currency) }),
      "btn",
      payReservation,
      isBusy,
      "dlg-primary",
    );
    return;
  }

  if (d.stage === "processing") {
    add(t("close"), "btn secondary", closeDialog, isBusy);
    add(
      d.checking ? t("checking") : t("checkStatus"),
      "btn",
      checkStatus,
      isBusy,
      "dlg-primary",
    );
    return;
  }

  if (d.stage === "confirmed") {
    add(t("close"), "btn secondary", closeDialog);
    add(t("viewTicket"), "btn", () => {
      const reg = d.reservation;
      closeDialog();
      openTicket(reg);
    }, false, "dlg-primary");
    return;
  }

  if (d.stage === "failed") {
    add(t("close"), "btn secondary", closeDialog, isBusy);
    add(t("tryAgain"), "btn", tryAgain, isBusy, "dlg-primary");
    return;
  }

  if (d.stage === "timeout") {
    add(t("close"), "btn secondary", closeDialog, isBusy);
    if (!d.checkedOnce) {
      add(
        d.checking ? t("checking") : t("checkStatus"),
        "btn",
        checkStatus,
        isBusy,
        "dlg-primary",
      );
    } else {
      add(t("tryAgain"), "btn", tryAgain, isBusy, "dlg-primary");
    }
    return;
  }

  if (d.stage === "session") {
    add(t("signInAgain"), "btn", simulateSignIn, false, "dlg-primary");
    return;
  }

  if (d.stage === "error") {
    const kind = d.error?.kind;
    add(t("close"), "btn secondary", closeDialog, isBusy);

    if (kind === "already-registered" && d.error?.registrationStatus === "CONFIRMED") {
      add(t("viewTicket"), "btn", () => {
        const reg = d.error.existingRegistration;
        closeDialog();
        openTicket(reg);
      }, false, "dlg-primary");
      return;
    }

    if (kind === "already-registered" && d.error?.registrationStatus === "PENDING") {
      add(t("continuePayment"), "btn", () => {
        const reg = d.error.existingRegistration;
        state.registrationsBySlug[reg.slug] = reg;
        closeDialog();
        const trigger = state.lastTrigger;
        state.lastTrigger = trigger;
        openDialog("resume", reg);
      }, false, "dlg-primary");
      return;
    }

    if (isTransient(kind)) {
      add(t("retry"), "btn", retryReservation, isBusy, "dlg-primary");
    }
  }
}

/* Dialog flow actions */

async function reserveSeat() {
  const d = state.dialog;
  if (!d || d.submitting) return;
  const ws = currentWorkshop();
  d.submitting = true;
  d.stage = "reserve";
  d.error = null;
  renderDialog();

  await delay(state.scenario === "paid-slow" ? 1200 : 550);

  if (d !== state.dialog) return;

  const kind = state.scenario;

  if (kind === "session-expired") {
    d.submitting = false;
    d.stage = "session";
    renderDialog();
    return;
  }

  if (kind === "capacity-full") {
    adjustSeats(ws, 0);
    state.seatOverrides[ws.slug] = 0;
    d.submitting = false;
    d.error = { kind: "capacity-full" };
    d.stage = "error";
    render();
    renderDialog();
    return;
  }

  if (kind === "already-registered") {
    d.submitting = false;
    const existing = makeRegistration(ws, "CONFIRMED", SEED_CONFIRMED_ID);
    d.error = {
      kind: "already-registered",
      registrationStatus: "CONFIRMED",
      existingRegistration: existing,
    };
    d.stage = "error";
    renderDialog();
    return;
  }

  if (kind === "schedule-overlap") {
    d.submitting = false;
    d.error = { kind: "schedule-overlap" };
    d.stage = "error";
    renderDialog();
    return;
  }

  if (isTransient(kind) && !d.transientRetried) {
    d.submitting = false;
    const retryAfterSeconds = kind === "in-flight" ? 2 : 10;
    d.error = { kind, retryAfterSeconds };
    d.stage = "error";
    renderDialog();
    return;
  }

  // Successful reservation (also after a transient retry).
  const reservation = makeRegistration(ws, "PENDING", NEW_ID);
  d.reservation = reservation;
  d.stage = "pay";
  d.submitting = false;
  d.transientRetried = false;
  state.registrationsBySlug[ws.slug] = reservation;
  if (RESERVES_THEN_PAYS.has(kind) || isTransient(kind)) adjustSeats(ws, -1);
  render();
  renderDialog();
  focusDialogStart();
}

async function payReservation() {
  const d = state.dialog;
  if (!d || d.paying || !d.reservation) return;
  const ws = currentWorkshop();
  d.paying = true;
  renderDialog();

  await delay(900);
  if (d !== state.dialog) return;
  d.paying = false;

  const kind = state.scenario;
  if (kind === "payment-failed") {
    failCurrentReservation(ws, d, "failed");
    return;
  }
  if (kind === "payment-pending") {
    d.stage = "processing";
    d.pendingChecks = 0;
    renderDialog();
    return;
  }
  if (kind === "payment-pending-then-confirmed") {
    d.stage = "processing";
    d.pendingChecks = 0;
    renderDialog();
    return;
  }
  if (kind === "payment-timeout") {
    d.stage = "timeout";
    d.checkedOnce = false;
    renderDialog();
    return;
  }

  confirmCurrentReservation(ws, d);
}

async function checkStatus() {
  const d = state.dialog;
  if (!d || d.checking) return;
  const ws = currentWorkshop();
  d.checking = true;
  renderDialog();
  await delay(750);
  if (d !== state.dialog) return;
  d.checking = false;

  const kind = state.scenario;

  if (kind === "session-expired") {
    d.stage = "session";
    renderDialog();
    return;
  }

  if (kind === "payment-pending-then-confirmed") {
    confirmCurrentReservation(ws, d);
    return;
  }

  if (kind === "payment-timeout") {
    d.checkedOnce = true;
    failCurrentReservation(ws, d, "timeout", true);
    return;
  }

  if (kind === "payment-pending") {
    d.pendingChecks += 1;
    d.stage = "processing";
    renderDialog();
    return;
  }

  // Canonical status drives the outcome for any other case.
  if (d.reservation?.status === "CONFIRMED") {
    d.stage = "confirmed";
    renderDialog();
    return;
  }
  if (d.reservation?.status === "FAILED") {
    d.stage = "failed";
    renderDialog();
    return;
  }
  d.stage = "processing";
  renderDialog();
}

function confirmCurrentReservation(ws, d) {
  const reg = d.reservation;
  reg.status = "CONFIRMED";
  reg.createdAt = reg.createdAt || new Date().toISOString();
  state.registrationsBySlug[ws.slug] = reg;
  d.stage = "confirmed";
  d.error = null;
  render();
  renderDialog();
}

function failCurrentReservation(ws, d, stage, checked) {
  const reg = d.reservation;
  if (reg && reg.status === "PENDING") {
    reg.status = "FAILED";
    state.registrationsBySlug[ws.slug] = reg;
    adjustSeats(ws, +1);
  }
  d.stage = stage;
  d.checkedOnce = Boolean(checked);
  render();
  renderDialog();
}

async function retryReservation() {
  const d = state.dialog;
  if (!d || busy(d)) return;
  // Reuses the same idempotencyKey for this logical attempt (D-06 / FR-014).
  d.transientRetried = true;
  d.error = null;
  await reserveSeat();
}

function tryAgain() {
  const d = state.dialog;
  if (!d) return;
  // A new logical attempt gets a fresh key (D-07).
  d.attempt += 1;
  d.idempotencyKey = newIdempotencyKey();
  d.stage = "reserve";
  d.error = null;
  d.reservation = null;
  d.transientRetried = false;
  d.pendingChecks = 0;
  d.checkedOnce = false;
  renderDialog();
  renderIdempotencyStatus();
  focusDialogStart();
}

function simulateSignIn() {
  const ws = currentWorkshop();
  state.signedIn = true;
  const dialogEl = el("reg-dialog");
  if (dialogEl.open) dialogEl.close();
  state.dialog = null;
  state.role = "STUDENT";
  const banner = el("signed-in-banner");
  banner.textContent = t("signedInBanner", {
    name: state.data.student.name,
    slug: ws.slug,
  });
  banner.classList.remove("hidden");
  render();
}

/* ------------------------------------------------------------------ */
/* Ticket                                                              */
/* ------------------------------------------------------------------ */

function openTicket(reg) {
  if (!reg) return;
  state.ticket = { ...reg, title: currentWorkshop().title };
  el("detail-view").classList.add("hidden");
  el("ticket-view").classList.remove("hidden");
  el("signed-in-banner").classList.add("hidden");
  renderTicketPage();
  el("btn-ticket-back").focus();
}

function closeTicket() {
  state.ticket = null;
  el("ticket-view").classList.add("hidden");
  el("detail-view").classList.remove("hidden");
  render();
}

function renderTicketPage() {
  const ticket = state.ticket;
  if (!ticket) return;
  const ws = currentWorkshop();
  el("ticket-back").textContent = `← ${t("backToWorkshop")}`;
  el("ticket-page-title").textContent = t("ticketPageTitle");
  el("ticket-chip").textContent = t("confirmedChip");
  el("lbl-ticket-holder").textContent = t("ticketHolder");
  el("lbl-ticket-workshop").textContent = t("ticketWorkshop");
  el("lbl-ticket-time").textContent = t("ticketTime");
  el("lbl-ticket-location").textContent = t("ticketLocation");
  el("lbl-ticket-ref").textContent = t("reservationRef");
  el("ticket-holder").textContent = state.data.student.name;
  el("ticket-workshop").textContent = ws.title[state.locale];
  el("ticket-time").textContent = `${formatDateTime(ws.startsAt, ws.timezone)} · ${ws.timezone}`;
  el("ticket-location").textContent = ws.location;
  el("ticket-ref").textContent = ticket.id;
  el("ticket-qr-hint").textContent = t("qrHint");
  el("ticket-qr").innerHTML = qrSvg(ticket.id);
  el("btn-ticket-back").textContent = t("backToWorkshop");
}

function qrSvg(seed) {
  const N = 25;
  let h = 2166136261;
  for (const ch of String(seed)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  const rand = () => {
    h ^= h << 13;
    h ^= h >>> 17;
    h ^= h << 5;
    return (h >>> 0) / 4294967296;
  };
  const inFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= N - 7) || (r >= N - 7 && c < 7);
  const cells = [];
  for (let r = 0; r < N; r += 1) {
    for (let c = 0; c < N; c += 1) {
      if (inFinder(r, c)) continue;
      if (rand() > 0.54) cells.push(`<rect x="${c}" y="${r}" width="1" height="1"/>`);
    }
  }
  const finder = (x, y) =>
    `<rect x="${x}" y="${y}" width="7" height="7" fill="none" stroke="#000" stroke-width="1"/>` +
    `<rect x="${x + 2}" y="${y + 2}" width="3" height="3"/>`;
  return `<svg viewBox="-1 -1 ${N + 2} ${N + 2}" shape-rendering="crispEdges" fill="#000"><rect x="-1" y="-1" width="${N + 2}" height="${N + 2}" fill="#fff"/>${cells.join(
    "",
  )}${finder(0, 0)}${finder(N - 7, 0)}${finder(0, N - 7)}</svg>`;
}

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */

function resetAll() {
  state.workshopSlug = "ai-lab";
  state.role = "STUDENT";
  state.scenario = "paid-happy";
  state.registrationsBySlug = {};
  state.seatOverrides = {};
  state.dialog = null;
  state.ticket = null;
  state.signedIn = false;
  state.lastTrigger = null;
  el("reg-dialog").close();
  el("signed-in-banner").classList.add("hidden");
  el("ticket-view").classList.add("hidden");
  el("detail-view").classList.remove("hidden");
  render();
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
    state.ticket = null;
    el("ticket-view").classList.add("hidden");
    el("detail-view").classList.remove("hidden");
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
    state.registrationsBySlug = {};
    state.seatOverrides = {};
    if (el("reg-dialog").open) {
      state.dialog = null;
      el("reg-dialog").close();
    }
    el("signed-in-banner").classList.add("hidden");
    render();
  });

  el("ctl-role").addEventListener("change", (e) => {
    state.role = e.target.value;
    state.ticket = null;
    el("ticket-view").classList.add("hidden");
    el("detail-view").classList.remove("hidden");
    render();
  });

  el("ctl-locale").addEventListener("click", () => {
    state.locale = state.locale === "en" ? "vi" : "en";
    render();
    if (state.dialog) renderDialog();
  });

  el("ctl-theme").addEventListener("click", () => {
    state.theme = state.theme === "light" ? "dark" : "light";
    render();
  });

  el("ctl-reset").addEventListener("click", resetAll);

  el("dlg-close").addEventListener("click", closeDialog);
  el("reg-dialog").addEventListener("cancel", (e) => {
    const d = state.dialog;
    if (d && busy(d)) e.preventDefault();
  });
  el("reg-dialog").addEventListener("close", () => {
    if (!state.dialog) return;
    state.dialog = null;
    render();
    const trigger = el("cta-primary");
    if (trigger) trigger.focus();
  });
  el("btn-ticket-back").addEventListener("click", closeTicket);
  el("ticket-back").addEventListener("click", (e) => {
    e.preventDefault();
    closeTicket();
  });
  el("nav-tickets").addEventListener("click", (e) => {
    e.preventDefault();
    const reg = Object.values(state.registrationsBySlug).find(
      (r) => r.status === "CONFIRMED",
    );
    if (reg) openTicket(reg);
  });
  el("nav-discover").addEventListener("click", (e) => e.preventDefault());

  render();
}

void init();
