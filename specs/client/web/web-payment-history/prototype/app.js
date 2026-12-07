(() => {
  const STATUSES = ["ALL", "PENDING", "COMPLETED", "FAILED", "REFUNDED"];
  const UUID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const state = {
    data: null,
    scenario: "happy",
    role: "STUDENT",
    locale: "en",
    theme: "light",
    statusFilter: "ALL",
    loadedItems: [],
    nextCursor: null,
    hasMore: false,
    loading: false,
    loadingMore: false,
    continuationError: false,
    errorKind: null,
    route: { kind: "list" },
    requestSeq: 0,
    navNotice: "",
  };

  const els = {
    scenario: document.getElementById("scenario"),
    role: document.getElementById("role"),
    reset: document.getElementById("reset"),
    note: document.getElementById("scenario-note"),
    theme: document.getElementById("theme"),
    logo: document.getElementById("logo"),
    localeBtn: document.getElementById("locale"),
    languages: document.getElementById("languages"),
    accountBtn: document.getElementById("account-button"),
    accountMenu: document.getElementById("account-menu"),
    accountName: document.getElementById("account-name"),
    accountEmail: document.getElementById("account-email"),
    view: document.getElementById("view"),
  };

  function t(key, vars = {}) {
    const dict = state.data.copy[state.locale] || state.data.copy.en;
    let text = dict[key] || key;
    for (const [k, v] of Object.entries(vars)) {
      text = text.replace(`{${k}}`, String(v));
    }
    return text;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatMoney(amount, currency) {
    const tag = state.locale === "vi" ? "vi-VN" : "en-US";
    try {
      return new Intl.NumberFormat(tag, {
        style: "currency",
        currency,
      }).format(amount);
    } catch {
      return `${amount} ${currency}`;
    }
  }

  function formatDateTime(iso) {
    const tag = state.locale === "vi" ? "vi-VN" : "en-US";
    try {
      return new Intl.DateTimeFormat(tag, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  function parseRoute() {
    const raw = window.location.hash || "#/payments";
    const match = raw.match(/^#\/payments\/([^/?#]+)/);
    if (match) {
      return { kind: "detail", paymentId: decodeURIComponent(match[1]) };
    }
    if (raw.startsWith("#/workshops") || raw.startsWith("#/tickets")) {
      state.navNotice = t("simulatedNavNotice", { target: raw.slice(1) });
      window.history.replaceState(null, "", "#/payments");
      return { kind: "list" };
    }
    return { kind: "list" };
  }

  function applyShellChrome() {
    document.documentElement.dataset.theme = state.theme;
    document.documentElement.lang = state.locale;
    els.theme.setAttribute("aria-pressed", String(state.theme === "dark"));
    els.logo.src =
      state.theme === "dark" ? "unihub-logo-dark.svg" : "unihub-logo.svg";
    els.localeBtn.textContent = state.locale === "en" ? "EN" : "VN";
    for (const btn of els.languages.querySelectorAll("button")) {
      btn.setAttribute(
        "aria-pressed",
        String(btn.dataset.lang === state.locale),
      );
    }
    const acct = state.data.accounts[state.role];
    els.accountBtn.textContent = acct.initials;
    els.accountName.textContent = acct.name;
    els.accountEmail.textContent = acct.email;
    for (const el of document.querySelectorAll("[data-i18n]")) {
      el.textContent = t(el.dataset.i18n);
    }
    const sc = state.data.scenarios.find((s) => s.id === state.scenario);
    els.note.textContent = sc ? sc.note : "";
  }

  function getScenarioPool() {
    const all = [...state.data.payments].sort((a, b) => {
      const diff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
      return diff !== 0 ? diff : a.paymentId.localeCompare(b.paymentId);
    });
    if (state.scenario === "empty") return [];
    if (state.scenario === "empty-filtered") {
      return all.filter((p) => p.status === "COMPLETED");
    }
    return all;
  }

  function simulateLatency(fn) {
    const delay = state.scenario === "slow" ? 700 : 120;
    return new Promise((resolve) => {
      window.setTimeout(() => resolve(fn()), delay);
    });
  }

  async function fetchList(cursor = null) {
    const seq = ++state.requestSeq;
    const isAppend = cursor !== null;
    if (isAppend) {
      state.loadingMore = true;
      state.continuationError = false;
    } else {
      state.loading = true;
      state.errorKind = null;
    }
    render();

    const result = await simulateLatency(() => {
      if (state.scenario === "session-expired") return { kind: "unauthorized" };
      if (state.scenario === "error") return { kind: "error" };
      if (state.scenario === "rate-limited") return { kind: "rate-limited" };
      if (state.scenario === "offline") return { kind: "offline" };
      if (state.scenario === "continuation-fail" && isAppend) {
        return { kind: "continuation-error" };
      }

      const pool = getScenarioPool().filter((item) =>
        state.statusFilter === "ALL" ? true : item.status === state.statusFilter,
      );
      const offset = cursor ? Number(cursor) : 0;
      const size = state.data.pageSize;
      const slice = pool.slice(offset, offset + size);
      const next = offset + size < pool.length ? String(offset + size) : null;
      return {
        kind: "ok",
        items: slice,
        nextCursor: next,
        hasMore: next !== null,
      };
    });

    if (seq !== state.requestSeq) return;
    state.loading = false;
    state.loadingMore = false;

    if (result.kind === "ok") {
      state.loadedItems = isAppend
        ? [...state.loadedItems, ...result.items]
        : result.items;
      state.nextCursor = result.nextCursor;
      state.hasMore = result.hasMore;
      state.errorKind = null;
      state.continuationError = false;
    } else if (result.kind === "continuation-error") {
      state.continuationError = true;
    } else {
      state.errorKind = result.kind;
    }
    render();
  }

  async function fetchDetail(paymentId) {
    const seq = ++state.requestSeq;
    state.loading = true;
    state.errorKind = null;
    state.detailItem = null;
    render();

    const result = await simulateLatency(() => {
      if (!UUID_RE.test(paymentId)) return { kind: "unavailable" };
      if (state.scenario === "session-expired") return { kind: "unauthorized" };
      if (state.scenario === "error") return { kind: "error" };
      if (state.scenario === "rate-limited") return { kind: "rate-limited" };
      if (state.scenario === "offline") return { kind: "offline" };
      if (state.scenario === "missing") return { kind: "unavailable" };

      const found = getScenarioPool().find((p) => p.paymentId === paymentId);
      if (!found) return { kind: "unavailable" };
      return { kind: "ok", item: found };
    });

    if (seq !== state.requestSeq) return;
    state.loading = false;
    if (result.kind === "ok") {
      state.detailItem = result.item;
    } else {
      state.errorKind = result.kind;
    }
    render();
  }

  function renderStatusBadge(status) {
    const cls = `payment-status payment-status-${status.toLowerCase()}`;
    return `<span class="${cls}">${escapeHtml(t("status" + status))}</span>`;
  }

  function renderStatePanel(title, text, actionsHtml = "") {
    return `
      <div class="payment-state-panel">
        <h2>${escapeHtml(title)}</h2>
        <p>${escapeHtml(text)}</p>
        ${actionsHtml ? `<div class="state-actions">${actionsHtml}</div>` : ""}
      </div>
    `;
  }

  function renderFilterBar() {
    const buttons = STATUSES.map((status) => {
      const label =
        status === "ALL" ? t("filterAll") : t("status" + status);
      const pressed = state.statusFilter === status;
      return `<button type="button" class="filter-chip" data-filter="${status}" aria-pressed="${pressed}">${escapeHtml(label)}</button>`;
    }).join("");
    return `<div class="filter-bar" role="group" aria-label="${escapeHtml(t("filterLabel"))}">${buttons}</div>`;
  }

  function renderList() {
    const notice = state.navNotice
      ? `<div class="notice-banner" role="status">${escapeHtml(state.navNotice)}</div>`
      : "";

    let body = "";
    if (state.loading) {
      body = renderStatePanel(t("loading"), "");
    } else if (state.errorKind === "unauthorized") {
      body = renderStatePanel(
        t("sessionExpiredTitle"),
        t("sessionExpiredText"),
        `<button type="button" class="btn" data-action="reauth">${escapeHtml(t("signInAgain"))}</button>`,
      );
    } else if (state.errorKind === "error") {
      body = renderStatePanel(
        t("errorTitle"),
        t("errorText"),
        `<button type="button" class="btn" data-action="retry-list">${escapeHtml(t("retry"))}</button>`,
      );
    } else if (state.errorKind === "rate-limited") {
      body = renderStatePanel(
        t("rateLimitTitle"),
        t("rateLimitText"),
        `<button type="button" class="btn" data-action="retry-list">${escapeHtml(t("retry"))}</button>`,
      );
    } else if (state.errorKind === "offline") {
      body = renderStatePanel(
        t("offlineTitle"),
        t("offlineText"),
        `<button type="button" class="btn" data-action="retry-list">${escapeHtml(t("retry"))}</button>`,
      );
    } else if (state.loadedItems.length === 0) {
      if (state.statusFilter !== "ALL") {
        body = renderStatePanel(
          t("emptyFilteredTitle"),
          t("emptyFilteredText"),
          `<button type="button" class="btn" data-action="clear-filter">${escapeHtml(t("showAllPayments"))}</button>`,
        );
      } else {
        body = renderStatePanel(
          t("emptyAllTitle"),
          t("emptyAllText"),
          `<a class="btn" href="#/workshops">${escapeHtml(t("discoverWorkshops"))}</a>
           <a class="btn secondary" href="#/tickets">${escapeHtml(t("goToTickets"))}</a>`,
        );
      }
    } else {
      const cards = state.loadedItems
        .map(
          (item) => `
          <li class="payment-card">
            <a class="payment-card-link" href="#/payments/${encodeURIComponent(item.paymentId)}">
              <div class="payment-card-copy">
                <h2 class="payment-card-title">${escapeHtml(item.workshopTitle)}</h2>
                <div class="payment-card-meta">
                  <span>${escapeHtml(t("providerRef"))}: ${escapeHtml(item.providerReferenceMasked)}</span>
                  <span>${escapeHtml(t("statusOccurredLabel"))}: ${escapeHtml(formatDateTime(item.statusOccurredAt))}</span>
                  <span>${escapeHtml(t("createdLabel"))}: ${escapeHtml(formatDateTime(item.createdAt))}</span>
                </div>
              </div>
              <div class="payment-card-side">
                <span class="payment-amount">${escapeHtml(formatMoney(item.amount, item.currency))}</span>
                ${renderStatusBadge(item.status)}
              </div>
            </a>
          </li>
        `,
        )
        .join("");

      const more = state.hasMore
        ? `
          <div class="payment-load-more">
            ${
              state.continuationError
                ? `<p class="payment-continuation-error" role="alert">${escapeHtml(t("continuationError"))}</p>`
                : ""
            }
            <button type="button" class="btn secondary" data-action="load-more" ${state.loadingMore ? "disabled" : ""}>
              ${escapeHtml(state.loadingMore ? t("loadingMore") : state.continuationError ? t("retry") : t("loadMore"))}
            </button>
          </div>
        `
        : "";

      body = `<ul class="payment-list">${cards}</ul>${more}`;
    }

    els.view.innerHTML = `
      <div class="payment-header">
        <div class="payment-header-top">
          <h1 id="page-title">${escapeHtml(t("pageTitle"))}</h1>
          <a class="context-link" href="#/tickets">${escapeHtml(t("goToTickets"))} →</a>
        </div>
        <p class="payment-subtitle">${escapeHtml(t("pageSubtitle"))}</p>
      </div>
      ${notice}
      ${renderFilterBar()}
      ${body}
    `;
  }

  function renderDetail() {
    const back = `<a class="context-link" href="#/payments">← ${escapeHtml(t("backToPayments"))}</a>`;

    if (state.loading) {
      els.view.innerHTML = `${back}${renderStatePanel(t("loadingDetail"), "")}`;
      return;
    }
    if (state.errorKind === "unauthorized") {
      els.view.innerHTML = `${back}${renderStatePanel(
        t("sessionExpiredTitle"),
        t("sessionExpiredText"),
        `<button type="button" class="btn" data-action="reauth">${escapeHtml(t("signInAgain"))}</button>`,
      )}`;
      return;
    }
    if (
      state.errorKind === "error" ||
      state.errorKind === "rate-limited" ||
      state.errorKind === "offline"
    ) {
      const titleKey =
        state.errorKind === "offline"
          ? "offlineTitle"
          : state.errorKind === "rate-limited"
            ? "rateLimitTitle"
            : "errorTitle";
      const textKey =
        state.errorKind === "offline"
          ? "offlineText"
          : state.errorKind === "rate-limited"
            ? "rateLimitText"
            : "errorText";
      els.view.innerHTML = `${back}${renderStatePanel(
        t(titleKey),
        t(textKey),
        `<button type="button" class="btn" data-action="retry-detail">${escapeHtml(t("retry"))}</button>`,
      )}`;
      return;
    }
    if (!state.detailItem || state.errorKind === "unavailable") {
      els.view.innerHTML = `${back}${renderStatePanel(
        t("unavailableTitle"),
        t("unavailableText"),
        `<a class="btn" href="#/payments">${escapeHtml(t("backToPayments"))}</a>`,
      )}`;
      return;
    }

    const p = state.detailItem;
    const workshopLink = p.workshopSlug
      ? `<a class="btn secondary" href="#/workshops/${encodeURIComponent(p.workshopSlug)}">${escapeHtml(t("viewWorkshop"))}</a>`
      : "";

    els.view.innerHTML = `
      ${back}
      <div class="payment-header">
        <h1 id="page-title">${escapeHtml(t("detailTitle"))}</h1>
      </div>
      <article class="payment-detail-card">
        <div class="detail-header">
          <div>
            <h2 class="payment-card-title">${escapeHtml(p.workshopTitle)}</h2>
            <p class="payment-subtitle">${escapeHtml(formatMoney(p.amount, p.currency))}</p>
          </div>
          ${renderStatusBadge(p.status)}
        </div>
        <p class="detail-explanation">${escapeHtml(t("explain" + p.status))}</p>
        <dl class="detail-grid">
          <div class="detail-item">
            <dt>${escapeHtml(t("paymentIdLabel"))}</dt>
            <dd>${escapeHtml(p.paymentId)}</dd>
          </div>
          <div class="detail-item">
            <dt>${escapeHtml(t("providerRef"))}</dt>
            <dd>${escapeHtml(p.providerReferenceMasked)}</dd>
          </div>
          <div class="detail-item">
            <dt>${escapeHtml(t("registrationStatusLabel"))}</dt>
            <dd>${escapeHtml(t("regStatus" + p.registration.status))}</dd>
          </div>
          <div class="detail-item">
            <dt>${escapeHtml(t("statusOccurredLabel"))}</dt>
            <dd>${escapeHtml(formatDateTime(p.statusOccurredAt))}</dd>
          </div>
          <div class="detail-item">
            <dt>${escapeHtml(t("createdLabel"))}</dt>
            <dd>${escapeHtml(formatDateTime(p.createdAt))}</dd>
          </div>
          <div class="detail-item">
            <dt>${escapeHtml(t("updatedLabel"))}</dt>
            <dd>${escapeHtml(formatDateTime(p.updatedAt))}</dd>
          </div>
        </dl>
        <div class="detail-actions">
          <a class="btn" href="#/tickets/${encodeURIComponent(p.registration.id)}">${escapeHtml(t("viewRegistration"))}</a>
          ${workshopLink}
        </div>
      </article>
    `;
  }

  function render() {
    applyShellChrome();
    if (state.role !== "STUDENT") {
      els.view.innerHTML = renderStatePanel(
        t("deniedTitle"),
        t("deniedText"),
        `<a class="btn" href="#/payments" data-action="reset-role">${escapeHtml(t("goRoleLanding"))}</a>`,
      );
      return;
    }
    if (state.route.kind === "detail") {
      renderDetail();
    } else {
      renderList();
    }
  }

  function handleRouteChange() {
    state.route = parseRoute();
    if (state.role !== "STUDENT") {
      render();
      return;
    }
    if (state.route.kind === "detail") {
      void fetchDetail(state.route.paymentId);
    } else if (state.loadedItems.length === 0 && !state.errorKind) {
      void fetchList(null);
    } else {
      render();
    }
  }

  function bindEvents() {
    els.scenario.addEventListener("change", () => {
      state.scenario = els.scenario.value;
      state.navNotice = "";
      state.loadedItems = [];
      state.nextCursor = null;
      state.hasMore = false;
      state.errorKind = null;
      if (state.scenario === "missing") {
        window.location.hash = "#/payments/99999999-9999-4999-8999-999999999999";
        return;
      }
      if (state.route.kind === "detail") {
        window.location.hash = "#/payments";
      } else {
        void fetchList(null);
      }
    });

    els.role.addEventListener("change", () => {
      state.role = els.role.value;
      render();
    });

    els.reset.addEventListener("click", () => {
      state.scenario = "happy";
      state.role = "STUDENT";
      state.locale = "en";
      state.theme = "light";
      state.statusFilter = "ALL";
      state.loadedItems = [];
      state.nextCursor = null;
      state.hasMore = false;
      state.errorKind = null;
      state.navNotice = "";
      els.scenario.value = "happy";
      els.role.value = "STUDENT";
      window.location.hash = "#/payments";
      void fetchList(null);
    });

    els.theme.addEventListener("click", () => {
      state.theme = state.theme === "light" ? "dark" : "light";
      render();
    });

    els.localeBtn.addEventListener("click", () => {
      const open = els.languages.hidden;
      els.languages.hidden = !open;
      els.localeBtn.setAttribute("aria-expanded", String(open));
      els.accountMenu.hidden = true;
      els.accountBtn.setAttribute("aria-expanded", "false");
    });

    els.languages.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-lang]");
      if (!btn) return;
      state.locale = btn.dataset.lang;
      els.languages.hidden = true;
      els.localeBtn.setAttribute("aria-expanded", "false");
      render();
    });

    els.accountBtn.addEventListener("click", () => {
      const open = els.accountMenu.hidden;
      els.accountMenu.hidden = !open;
      els.accountBtn.setAttribute("aria-expanded", String(open));
      els.languages.hidden = true;
      els.localeBtn.setAttribute("aria-expanded", "false");
    });

    document.addEventListener("click", (event) => {
      if (!event.target.closest(".locale-control")) {
        els.languages.hidden = true;
        els.localeBtn.setAttribute("aria-expanded", "false");
      }
      if (!event.target.closest(".account-control")) {
        els.accountMenu.hidden = true;
        els.accountBtn.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        els.languages.hidden = true;
        els.localeBtn.setAttribute("aria-expanded", "false");
        els.accountMenu.hidden = true;
        els.accountBtn.setAttribute("aria-expanded", "false");
      }
    });

    els.view.addEventListener("click", (event) => {
      const filterBtn = event.target.closest("[data-filter]");
      if (filterBtn) {
        state.statusFilter = filterBtn.dataset.filter;
        state.loadedItems = [];
        state.nextCursor = null;
        state.hasMore = false;
        void fetchList(null);
        return;
      }

      const actionEl = event.target.closest("[data-action]");
      if (!actionEl) return;
      const action = actionEl.dataset.action;
      if (action === "load-more") {
        void fetchList(state.nextCursor);
      } else if (action === "retry-list") {
        void fetchList(null);
      } else if (action === "retry-detail") {
        void fetchDetail(state.route.paymentId);
      } else if (action === "clear-filter") {
        state.statusFilter = "ALL";
        void fetchList(null);
      } else if (action === "reauth") {
        state.scenario = "happy";
        els.scenario.value = "happy";
        if (state.route.kind === "detail") {
          void fetchDetail(state.route.paymentId);
        } else {
          void fetchList(null);
        }
      } else if (action === "reset-role") {
        event.preventDefault();
        state.role = "STUDENT";
        els.role.value = "STUDENT";
        void fetchList(null);
      }
    });

    window.addEventListener("hashchange", handleRouteChange);
  }

  async function init() {
    const res = await fetch("fixtures/scenarios.json");
    state.data = await res.json();
    els.scenario.innerHTML = state.data.scenarios
      .map(
        (s) =>
          `<option value="${escapeHtml(s.id)}">${escapeHtml(s.label)}</option>`,
      )
      .join("");
    bindEvents();
    handleRouteChange();
  }

  void init();
})();
