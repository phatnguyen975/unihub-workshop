import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, Calendar, Clock, MapPin } from "lucide-react";
import { useLocale } from "@/shared/ui/useLocale";
import {
  evaluateCancellationEligibility,
  type CancelRegistrationRefund,
} from "../model/cancellation";
import {
  isRegistrationId,
  statusCopyKey,
  type RegistrationDetail,
} from "../model/wallet";
import type { WalletService } from "../services/contract";
import { CancelRegistrationDialog } from "./CancelRegistrationDialog";
import { QrTicket } from "./QrTicket";
import { btn, btnSecondary, statusTone } from "@/shared/ui/styles";

export interface TicketDetailProps {
  studentId: string;
  registrationId: string;
  service: WalletService;
  onSessionExpired?: () => void;
}

type DetailState =
  | { kind: "loading" }
  | { kind: "ok"; detail: RegistrationDetail }
  | { kind: "unavailable" }
  | { kind: "error" }
  | { kind: "offline" };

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

export function TicketDetail({
  studentId,
  registrationId,
  service,
  onSessionExpired,
}: TicketDetailProps) {
  const { t, locale } = useLocale();
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelBanner, setCancelBanner] = useState<{
    kind: "success" | "info";
    text: string;
  } | null>(null);
  const [state, setState] = useState<DetailState>(() =>
    isRegistrationId(registrationId)
      ? { kind: "loading" }
      : { kind: "unavailable" },
  );
  const requestSeqRef = useRef(0);
  const studentRef = useRef(studentId);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const loadDetail = useCallback(
    async (showLoading = false) => {
      if (!isRegistrationId(registrationId)) {
        setState({ kind: "unavailable" });
        return;
      }

      const seq = ++requestSeqRef.current;
      if (showLoading) {
        setState({ kind: "loading" });
      }

      const result = await service.getRegistration(studentId, registrationId);

      if (seq !== requestSeqRef.current || studentRef.current !== studentId) {
        return;
      }

      if (result.kind === "session-expired") {
        onSessionExpired?.();
        return;
      }

      if (result.kind === "ok") {
        setState({ kind: "ok", detail: result.detail });
      } else if (result.kind === "unavailable") {
        setState({ kind: "unavailable" });
      } else if (result.kind === "offline") {
        setState({ kind: "offline" });
      } else {
        setState({ kind: "error" });
      }
    },
    [onSessionExpired, registrationId, service, studentId],
  );

  useEffect(() => {
    studentRef.current = studentId;
    const timer = setTimeout(() => {
      void loadDetail(false);
    }, 0);
    return () => clearTimeout(timer);
  }, [loadDetail, studentId]);

  useEffect(() => {
    if (state.kind !== "loading") {
      headingRef.current?.focus();
    }
  }, [state.kind]);

  useEffect(() => {
    const onScenarioUpdated = () => {
      void loadDetail();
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
  }, [loadDetail]);

  const backLink = (
    <Link to="/tickets" className={btnSecondary}>
      <ArrowLeft size={16} aria-hidden="true" />
      <span>{t("walletBackToList")}</span>
    </Link>
  );

  if (state.kind === "loading") {
    return (
      <section
        className="wallet-page mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 md:gap-5 md:px-8 md:py-6"
        aria-labelledby="page-title"
      >
        <h1 id="page-title" ref={headingRef} tabIndex={-1}>
          {t("myTickets")}
        </h1>
        <div
          className="wallet-state-panel flex flex-col items-center gap-[0.65rem] rounded-[0.9rem] border border-line bg-surface px-5 py-6 text-center [&_h3]:m-0 [&_h3]:max-w-xl [&_p]:m-0 [&_p]:max-w-xl"
          role="status"
          aria-live="polite"
        >
          <p>{t("walletLoading")}</p>
        </div>
      </section>
    );
  }

  if (state.kind === "unavailable") {
    return (
      <section
        className="wallet-page mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 md:gap-5 md:px-8 md:py-6"
        aria-labelledby="page-title"
      >
        <div className="wallet-state-panel flex flex-col items-center gap-[0.65rem] rounded-[0.9rem] border border-line bg-surface px-5 py-6 text-center [&_h3]:m-0 [&_h3]:max-w-xl [&_p]:m-0 [&_p]:max-w-xl">
          <h1 id="page-title" ref={headingRef} tabIndex={-1}>
            {t("walletUnavailableTitle")}
          </h1>
          <p>{t("walletUnavailableText")}</p>
          {backLink}
        </div>
      </section>
    );
  }

  if (state.kind === "error" || state.kind === "offline") {
    return (
      <section
        className="wallet-page mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 md:gap-5 md:px-8 md:py-6"
        aria-labelledby="page-title"
      >
        <div
          className="wallet-state-panel flex flex-col items-center gap-[0.65rem] rounded-[0.9rem] border border-line bg-surface px-5 py-6 text-center [&_h3]:m-0 [&_h3]:max-w-xl [&_p]:m-0 [&_p]:max-w-xl"
          role="alert"
        >
          <h1 id="page-title" ref={headingRef} tabIndex={-1}>
            {t(
              state.kind === "offline"
                ? "walletOfflineTitle"
                : "walletErrorTitle",
            )}
          </h1>
          <p>
            {t(
              state.kind === "offline"
                ? "walletOfflineText"
                : "walletErrorText",
            )}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              className={btn}
              onClick={() => void loadDetail(true)}
            >
              {t("retry")}
            </button>
            {backLink}
          </div>
        </div>
      </section>
    );
  }

  const { detail } = state;

  return (
    <section
      className="wallet-page mx-auto flex w-full max-w-4xl flex-col gap-4 p-4 md:gap-5 md:px-8 md:py-6"
      aria-labelledby="page-title"
    >
      <div>{backLink}</div>

      <article className="wallet-detail-card flex flex-col gap-4 rounded-[0.9rem] border border-line bg-surface p-5">
        <div className="wallet-card-top flex flex-wrap items-center justify-between gap-2">
          <span className={statusTone(detail.status)}>
            {t(statusCopyKey(detail.status))}
          </span>
          <span className="wallet-registered-date text-[0.82rem] text-muted">
            {t("walletRegisteredOn").replace(
              "{date}",
              formatShortDate(detail.createdAt, locale),
            )}
          </span>
        </div>

        <h1 id="page-title" ref={headingRef} tabIndex={-1}>
          {detail.title}
        </h1>

        <dl className="wallet-card-meta m-0 flex flex-col gap-[0.35rem] text-[0.9rem] text-muted [&_dd]:m-0 [&_dd]:flex [&_dd]:items-start [&_dd]:gap-[0.45rem] [&_dd]:wrap-anywhere [&_svg]:mt-[0.15rem] [&_svg]:flex-none">
          <div>
            <dt className="sr-only">{t("walletSchedule")}</dt>
            <dd>
              <Clock size={16} aria-hidden="true" />
              <span>
                {formatDateRange(
                  detail.startsAt,
                  detail.endsAt,
                  detail.timezone,
                  locale,
                )}
              </span>
            </dd>
          </div>
          <div>
            <dt className="sr-only">{t("walletLocation")}</dt>
            <dd>
              <MapPin size={16} aria-hidden="true" />
              <span>{detail.location}</span>
            </dd>
          </div>
          <div>
            <dt className="sr-only">{t("walletRegisteredOn")}</dt>
            <dd>
              <Calendar size={16} aria-hidden="true" />
              <span>
                {t("walletRegisteredOn").replace(
                  "{date}",
                  formatShortDate(detail.createdAt, locale),
                )}
              </span>
            </dd>
          </div>
        </dl>

        {detail.slug && (
          <div>
            <Link className={btnSecondary} to={`/workshops/${detail.slug}`}>
              {t("walletWorkshopLink")}
            </Link>
          </div>
        )}

        {(() => {
          const eligibility = evaluateCancellationEligibility(
            detail,
            service.now(),
          );
          const ineligibleText = eligibility.eligible
            ? null
            : eligibility.reason === "already_canceled"
              ? t("cancelIneligibleCanceled")
              : eligibility.reason === "workshop_started"
                ? t("cancelIneligibleStarted")
                : t("cancelIneligiblePending");

          return (
            <div className="mt-4 border-t border-[var(--line)] pt-4">
              {cancelBanner && (
                <div
                  role="status"
                  className="mb-3 rounded-xl border border-[var(--line)] bg-[var(--tint)] px-4 py-3 text-sm font-medium text-[var(--ink)]"
                >
                  {cancelBanner.text}
                </div>
              )}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-[var(--ink)]">
                    {t("cancelSectionTitle")}
                  </h2>
                  <p className="text-sm text-[var(--muted)]">
                    {eligibility.eligible
                      ? t("cancelEligibleNote")
                      : ineligibleText}
                  </p>
                </div>
                {eligibility.eligible && (
                  <button
                    type="button"
                    onClick={() => setCancelDialogOpen(true)}
                    className="min-h-11 rounded-xl bg-[#b42335] px-4 py-2 text-sm font-semibold !text-white hover:bg-[#911b2a]"
                  >
                    {t("cancelAction")}
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </article>

      <QrTicket
        key={`${detail.id}-${detail.status}`}
        detail={detail}
        now={service.now()}
        onBeforeDownload={() => service.checkDownloadSession(studentId)}
        onSessionExpired={onSessionExpired}
      />

      <CancelRegistrationDialog
        open={cancelDialogOpen}
        studentId={studentId}
        registration={detail}
        service={service}
        onClose={() => setCancelDialogOpen(false)}
        onCanceled={(
          updated: RegistrationDetail,
          refund: CancelRegistrationRefund | null,
        ) => {
          setCancelDialogOpen(false);
          setState({ kind: "ok", detail: updated });
          setCancelBanner({
            kind: "success",
            text: refund
              ? t("cancelSuccessPaid")
                  .replace("{amount}", refund.amount.toFixed(2))
                  .replace("{currency}", refund.currency)
              : t("cancelSuccessFree"),
          });
        }}
        onReconciled={(updated: RegistrationDetail | null) => {
          setCancelDialogOpen(false);
          if (updated) {
            setState({ kind: "ok", detail: updated });
          }
          setCancelBanner({ kind: "info", text: t("cancelErrRejected") });
        }}
        onSessionExpired={() => {
          setCancelDialogOpen(false);
          onSessionExpired?.();
        }}
      />
    </section>
  );
}
