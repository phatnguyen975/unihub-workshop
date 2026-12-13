import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Calendar, Clock, MapPin, Ticket } from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import {
  emptyStateFor,
  hasEnded,
  mergeRegistrations,
  statusCopyKey,
  statusHintKey,
  type WalletTab,
  type WalletTotals,
} from "../model/wallet";
import {
  EMPTY_TAB,
  walletViewCache,
  type TabState,
} from "../model/walletCache";
import type { WalletService } from "../services/contract";
import { btn, btnSecondary, statusTone } from "@/shared/ui/styles";

export interface TicketWalletProps {
  studentId: string;
  service: WalletService;
  initialTab?: WalletTab;
  onSessionExpired?: () => void;
}

function formatDateRange(
  startsAt: string,
  endsAt: string,
  timezone: string,
  locale: string,
): string {
  const tag = locale === "vi" ? "vi-VN" : "en-US";
  try {
    const start = new Date(startsAt);
    const end = new Date(endsAt);
    const dateFmt = new Intl.DateTimeFormat(tag, {
      timeZone: timezone,
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const timeFmt = new Intl.DateTimeFormat(tag, {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${dateFmt.format(start)} · ${timeFmt.format(start)} – ${timeFmt.format(end)} (${timezone})`;
  } catch {
    return `${startsAt} – ${endsAt} (${timezone})`;
  }
}

function formatDateBadge(
  iso: string,
  timezone: string,
  locale: string,
): { month: string; day: string } {
  const tag = locale === "vi" ? "vi-VN" : "en-US";
  try {
    const d = new Date(iso);
    const month = new Intl.DateTimeFormat(tag, {
      timeZone: timezone,
      month: "short",
    }).format(d);
    const day = new Intl.DateTimeFormat(tag, {
      timeZone: timezone,
      day: "2-digit",
    }).format(d);
    return { month, day };
  } catch {
    return { month: "", day: "" };
  }
}

function formatShortDate(iso: string, locale: string): string {
  const tag = locale === "vi" ? "vi-VN" : "en-US";
  try {
    return new Intl.DateTimeFormat(tag, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function TicketWallet({
  studentId,
  service,
  initialTab = "upcoming",
  onSessionExpired,
}: TicketWalletProps) {
  const { t, locale } = useLocale();
  const cached = walletViewCache.get(studentId);
  const [activeTab, setActiveTab] = useState<WalletTab>(
    cached?.activeTab ?? initialTab,
  );
  const [tabs, setTabs] = useState<Record<WalletTab, TabState>>(
    cached?.tabs ?? {
      upcoming: EMPTY_TAB,
      past: EMPTY_TAB,
    },
  );
  const [totals, setTotals] = useState<WalletTotals>(
    cached?.totals ?? {
      all: 0,
      upcoming: 0,
      past: 0,
    },
  );
  const [loading, setLoading] = useState(
    !cached?.tabs[cached.activeTab]?.loaded,
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorKind, setErrorKind] = useState<"error" | "offline" | null>(null);
  const [continuationError, setContinuationError] = useState(false);

  const requestSeqRef = useRef(0);
  const studentRef = useRef(studentId);
  const panelHeadingRef = useRef<HTMLHeadingElement>(null);
  const upcomingTabRef = useRef<HTMLButtonElement>(null);
  const pastTabRef = useRef<HTMLButtonElement>(null);

  const loadTab = useCallback(
    async (
      tab: WalletTab,
      cursor: string | null = null,
      showLoading = true,
    ) => {
      const seq = ++requestSeqRef.current;
      const isAppend = cursor !== null;
      if (isAppend) {
        setLoadingMore(true);
        setContinuationError(false);
      } else if (showLoading) {
        setLoading(true);
        setErrorKind(null);
      }

      const result = await service.listRegistrations({
        studentId,
        tab,
        cursor,
      });

      if (seq !== requestSeqRef.current || studentRef.current !== studentId) {
        return;
      }

      if (result.kind === "session-expired") {
        setLoading(false);
        setLoadingMore(false);
        onSessionExpired?.();
        return;
      }

      if (result.kind === "error" || result.kind === "offline") {
        if (isAppend) {
          setLoadingMore(false);
          setContinuationError(true);
        } else {
          setLoading(false);
          setErrorKind(result.kind);
        }
        return;
      }

      setTotals(result.totals);
      setTabs((prev) => ({
        ...prev,
        [tab]: {
          items: isAppend
            ? mergeRegistrations(prev[tab].items, result.items)
            : result.items,
          nextCursor: result.nextCursor,
          loaded: true,
        },
      }));
      setLoading(false);
      setLoadingMore(false);
    },
    [onSessionExpired, service, studentId],
  );

  useEffect(() => {
    studentRef.current = studentId;
    const existing = walletViewCache.get(studentId);
    if (existing && existing.tabs[existing.activeTab]?.loaded) {
      return;
    }
    const timer = setTimeout(() => {
      void loadTab(activeTab, null, false);
    }, 0);
    return () => clearTimeout(timer);
  }, [studentId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (tabs[activeTab]?.loaded) {
      walletViewCache.set(studentId, { activeTab, tabs, totals });
    }
  }, [activeTab, studentId, tabs, totals]);

  useEffect(() => {
    const onScenarioUpdated = () => {
      setTabs({ upcoming: EMPTY_TAB, past: EMPTY_TAB });
      void loadTab(activeTab, null);
    };
    window.addEventListener(
      "unihub:wallet-scenario-updated",
      onScenarioUpdated,
    );
    return () =>
      window.removeEventListener(
        "unihub:wallet-scenario-updated",
        onScenarioUpdated,
      );
  }, [activeTab, loadTab]);

  const selectTab = (next: WalletTab, moveFocusToPanel = false) => {
    setActiveTab(next);
    setContinuationError(false);
    if (!tabs[next].loaded) {
      void loadTab(next, null);
    }
    if (moveFocusToPanel) {
      requestAnimationFrame(() => {
        panelHeadingRef.current?.focus();
      });
    }
  };

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (
      event.key === "ArrowRight" ||
      event.key === "ArrowLeft" ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      event.preventDefault();
      const next: WalletTab =
        event.key === "Home"
          ? "upcoming"
          : event.key === "End"
            ? "past"
            : activeTab === "upcoming"
              ? "past"
              : "upcoming";
      if (next === "upcoming") {
        upcomingTabRef.current?.focus();
      } else {
        pastTabRef.current?.focus();
      }
      selectTab(next, true);
    }
  };

  const currentTabState = tabs[activeTab];
  const emptyKind =
    !loading && !errorKind && currentTabState.loaded
      ? emptyStateFor(activeTab, totals)
      : null;
  const now = service.now();

  return (
    <section
      className="wallet-page mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 md:gap-5 md:px-8 md:py-6"
      aria-labelledby="page-title"
    >
      <header className="wallet-header">
        <div>
          <h1
            id="page-title"
            tabIndex={-1}
            className="m-0 text-2xl leading-tight"
          >
            {t("myTickets")}
          </h1>
          <p className="wallet-subtitle mt-1.5 mb-0 text-[0.95rem] text-muted">
            {t("walletSubtitle")}
          </p>
        </div>
      </header>

      <div
        className="wallet-tabs mb-1.5 flex gap-6 border-b border-line"
        role="tablist"
        aria-label={t("walletTabsLabel")}
      >
        <button
          ref={upcomingTabRef}
          id="wallet-tab-upcoming"
          type="button"
          role="tab"
          aria-selected={activeTab === "upcoming"}
          aria-controls="wallet-panel"
          className={`wallet-tab inline-flex cursor-pointer items-center border-0 border-b-[3px] bg-transparent px-0 pt-2.5 pb-3 text-[0.95rem] font-bold hover:text-brand ${
            activeTab === "upcoming"
              ? "border-b-brand text-ink"
              : "border-b-transparent text-muted"
          }`}
          onClick={() => selectTab("upcoming", true)}
          onKeyDown={handleTabKeyDown}
        >
          <span>{t("walletUpcoming")}</span>
          <span className="wallet-tab-count ml-1.5 inline-flex min-w-[1.4rem] justify-center rounded-full bg-tint px-1.5 py-[0.05rem] text-xs text-brand">
            {totals.upcoming}
          </span>
        </button>
        <button
          ref={pastTabRef}
          id="wallet-tab-past"
          type="button"
          role="tab"
          aria-selected={activeTab === "past"}
          aria-controls="wallet-panel"
          className={`wallet-tab inline-flex cursor-pointer items-center border-0 border-b-[3px] bg-transparent px-0 pt-2.5 pb-3 text-[0.95rem] font-bold hover:text-brand ${
            activeTab === "past"
              ? "border-b-brand text-ink"
              : "border-b-transparent text-muted"
          }`}
          onClick={() => selectTab("past", true)}
          onKeyDown={handleTabKeyDown}
        >
          <span>{t("walletPast")}</span>
          <span className="wallet-tab-count ml-1.5 inline-flex min-w-[1.4rem] justify-center rounded-full bg-tint px-1.5 py-[0.05rem] text-xs text-brand">
            {totals.past}
          </span>
        </button>
      </div>

      <div
        id="wallet-panel"
        role="tabpanel"
        aria-labelledby={
          activeTab === "upcoming" ? "wallet-tab-upcoming" : "wallet-tab-past"
        }
        className="wallet-panel [&_.sr-only:focus]:outline-none"
      >
        <h2
          ref={panelHeadingRef}
          tabIndex={-1}
          className="sr-only focus:outline-none"
        >
          {activeTab === "upcoming" ? t("walletUpcoming") : t("walletPast")}
        </h2>

        {loading ? (
          <div
            className="wallet-state-panel flex flex-col items-center gap-[0.65rem] rounded-[0.9rem] border border-line bg-surface px-5 py-6 text-center [&_h3]:m-0 [&_h3]:max-w-xl [&_p]:m-0 [&_p]:max-w-xl"
            role="status"
            aria-live="polite"
          >
            <p>{t("walletLoading")}</p>
          </div>
        ) : errorKind ? (
          <div
            className="wallet-state-panel flex flex-col items-center gap-[0.65rem] rounded-[0.9rem] border border-line bg-surface px-5 py-6 text-center [&_h3]:m-0 [&_h3]:max-w-xl [&_p]:m-0 [&_p]:max-w-xl"
            role="alert"
          >
            <h3>
              {t(
                errorKind === "offline"
                  ? "walletOfflineTitle"
                  : "walletErrorTitle",
              )}
            </h3>
            <p>
              {t(
                errorKind === "offline"
                  ? "walletOfflineText"
                  : "walletErrorText",
              )}
            </p>
            <button
              type="button"
              className={btn}
              onClick={() => void loadTab(activeTab, null)}
            >
              {t("retry")}
            </button>
          </div>
        ) : emptyKind ? (
          <div className="wallet-state-panel flex flex-col items-center gap-[0.65rem] rounded-[0.9rem] border border-line bg-surface px-5 py-6 text-center [&_h3]:m-0 [&_h3]:max-w-xl [&_p]:m-0 [&_p]:max-w-xl">
            <h3>
              {t(
                emptyKind === "all"
                  ? "walletEmptyAllTitle"
                  : emptyKind === "upcoming"
                    ? "walletEmptyUpcomingTitle"
                    : "walletEmptyPastTitle",
              )}
            </h3>
            <p>
              {t(
                emptyKind === "all"
                  ? "walletEmptyAllText"
                  : emptyKind === "upcoming"
                    ? "walletEmptyUpcomingText"
                    : "walletEmptyPastText",
              )}
            </p>
            {(emptyKind === "all" || emptyKind === "upcoming") && (
              <Link className={btn} to="/workshops">
                {t("explore")}
              </Link>
            )}
          </div>
        ) : (
          <>
            <ul className="wallet-list m-0 flex list-none flex-col gap-[0.85rem] p-0">
              {currentTabState.items.map((item) => {
                const ended = hasEnded(item, now);
                const badge = formatDateBadge(
                  item.startsAt,
                  item.timezone,
                  locale,
                );
                return (
                  <li
                    key={item.id}
                    className="wallet-card rounded-[0.9rem] border border-line bg-surface transition-[border-color,box-shadow] duration-150 hover:border-brand"
                  >
                    <Link
                      to={`/tickets/${item.id}`}
                      className="wallet-card-link grid grid-cols-1 items-center gap-[0.9rem_1rem] p-4 text-inherit no-underline hover:no-underline min-[640px]:grid-cols-[1fr_auto]"
                    >
                      <div className="wallet-card-main flex min-w-0 items-start gap-[0.9rem]">
                        <div
                          className="wallet-date-badge w-[68px] shrink-0 rounded-[11px] bg-tint px-1 py-[0.45rem] text-center leading-[1.1] text-brand"
                          aria-hidden="true"
                        >
                          <span className="month block overflow-hidden text-[0.64rem] font-extrabold tracking-[0.02em] whitespace-nowrap text-ellipsis uppercase">
                            {badge.month}
                          </span>
                          <span className="day block text-[1.45rem] font-extrabold">
                            {badge.day}
                          </span>
                        </div>
                        <div className="wallet-card-copy min-w-0">
                          <h3 className="wallet-card-title m-0 wrap-anywhere text-[1.08rem] leading-[1.35]">
                            {item.title}
                          </h3>
                          <dl className="wallet-card-meta m-0 flex flex-col gap-[0.35rem] text-[0.9rem] text-muted [&_dd]:m-0 [&_dd]:flex [&_dd]:items-start [&_dd]:gap-[0.45rem] [&_dd]:wrap-anywhere [&_svg]:mt-[0.15rem] [&_svg]:flex-none">
                            <div>
                              <dt className="sr-only">{t("walletSchedule")}</dt>
                              <dd>
                                <Clock size={15} aria-hidden="true" />
                                <span>
                                  {formatDateRange(
                                    item.startsAt,
                                    item.endsAt,
                                    item.timezone,
                                    locale,
                                  )}
                                </span>
                              </dd>
                            </div>
                            <div>
                              <dt className="sr-only">{t("walletLocation")}</dt>
                              <dd>
                                <MapPin size={15} aria-hidden="true" />
                                <span>{item.location}</span>
                              </dd>
                            </div>
                            <div>
                              <dt className="sr-only">
                                {t("walletRegisteredOn")}
                              </dt>
                              <dd className="wallet-registered-date text-[0.82rem] text-muted">
                                <Calendar size={15} aria-hidden="true" />
                                <span>
                                  {t("walletRegisteredOn").replace(
                                    "{date}",
                                    formatShortDate(item.createdAt, locale),
                                  )}
                                </span>
                              </dd>
                            </div>
                          </dl>
                        </div>
                      </div>
                      <div className="wallet-card-side flex flex-col items-start gap-[0.35rem] min-[640px]:items-end min-[640px]:text-right">
                        <span className={statusTone(item.status)}>
                          {t(statusCopyKey(item.status))}
                        </span>
                        <span className="wallet-card-hint inline-flex items-center gap-[0.35rem] text-[0.82rem] text-muted">
                          {item.status === "CONFIRMED" && !ended && (
                            <Ticket size={14} aria-hidden="true" />
                          )}
                          <span>{t(statusHintKey(item.status, ended))}</span>
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>

            {currentTabState.nextCursor && (
              <div className="wallet-load-more flex flex-col items-center gap-2 pt-2">
                {continuationError && (
                  <p
                    className="wallet-continuation-error m-0 text-[0.9rem] text-[#b91c1c] dark:text-[#fecaca]"
                    role="alert"
                  >
                    {t("walletContinuationError")}
                  </p>
                )}
                <button
                  type="button"
                  className={btnSecondary}
                  disabled={loadingMore}
                  onClick={() =>
                    void loadTab(activeTab, currentTabState.nextCursor)
                  }
                >
                  {loadingMore ? t("walletLoadingMore") : t("walletLoadMore")}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
