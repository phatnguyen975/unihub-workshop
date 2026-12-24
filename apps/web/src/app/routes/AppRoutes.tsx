import {
  PaymentDetail,
  PaymentHistory,
  clearPaymentViewCache,
} from "@/features/payments";
import {
  AdminWorkshopDetailPage,
  AdminWorkshopListPage,
  CancelWorkshopDialog,
  DeleteDraftDialog,
  PublishWorkshopDialog,
  RescheduleWorkshopDialog,
  StaffWorkshopDetailPage,
  StaffWorkshopListPage,
  WorkshopDraftEditorPage,
  WorkshopDiscovery,
  type CancelWorkshopTarget,
  type DeleteDraftTarget,
  type PublishWorkshopTarget,
  type RescheduleWorkshopTarget,
} from "@/features/workshops";
import {
  FreeRegistrationAction,
  PaidRegistrationAction,
  RegistrationRosterPage,
  TicketDetail,
  TicketWallet,
  clearWalletViewCache,
} from "@/features/registrations";
import { AttendanceMonitoringPage } from "@/features/attendances";
import {
  IngestionReportDetailDialog,
  IngestionReportsPage,
  useArtifactDownload,
  type IngestionJobReport,
} from "@/features/ingestion";
import {
  NotificationsPage,
  NotificationsProvider,
} from "@/features/notifications";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import {
  AccessForm,
  AccountRecoveryForm,
  AccountSettingsPanel,
  MemberDetailPage,
  MemberListPage,
  MemberStatusDialog,
  ProvisionMemberDialog,
  StudentRegistrationForm,
  StudentActivationForm,
  useAccess,
  landing,
  requiredRole,
  safeDestination,
  type MemberSummary,
} from "@/features/identity";
import { toast } from "react-hot-toast";
import { useLocale } from "@/shared/ui/useLocale";
import { Shell } from "../layouts/Shell";
import { StatusPage } from "./StatusPage";
import {
  adminWorkshopService,
  attendanceMonitoringService,
  ingestionReportService,
  memberAdminService,
  notificationService,
  notificationSse,
  paymentService,
  registrationRosterService,
  staffWorkshopService,
  walletService,
  workshopService,
} from "../review/scenarioWiring";
import { organizationDisplayName } from "../layouts/organizationDisplayName";
import artwork from "@/assets/poster-design.svg";
import {
  backLink,
  btn,
  btnSecondary,
  dialog as dialogClass,
  dialogActions,
  notice as noticeClass,
} from "@/shared/ui/styles";
function StudentWorkshopDiscovery({
  studentId,
  ...props
}: { studentId: string | null } & ComponentProps<typeof WorkshopDiscovery>) {
  const [registered, setRegistered] = useState<{
    studentId: string | null;
    ids: ReadonlySet<string>;
  }>({ studentId: null, ids: new Set() });

  useEffect(() => {
    if (!studentId) return;
    const controller = new AbortController();
    let cancelled = false;
    void (async () => {
      const [upcoming, past] = await Promise.all([
        walletService.listRegistrations(
          { studentId, tab: "upcoming", limit: 10000 },
          controller.signal,
        ),
        walletService.listRegistrations(
          { studentId, tab: "past", limit: 10000 },
          controller.signal,
        ),
      ]);
      if (cancelled) return;
      const ids = new Set<string>();
      for (const result of [upcoming, past]) {
        if (result.kind !== "ok") continue;
        for (const item of result.items) {
          if (item.status === "PENDING" || item.status === "CONFIRMED") {
            ids.add(item.workshopId);
          }
        }
      }
      setRegistered({ studentId, ids });
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [studentId]);

  return (
    <WorkshopDiscovery
      {...props}
      registeredWorkshopIds={
        registered.studentId === studentId ? registered.ids : new Set()
      }
    />
  );
}

function Content() {
  const navigate = useNavigate();
  const { state, controller } = useAccess();
  const { t } = useLocale();
  const location = useLocation();
  const path = location.pathname;
  const dialog = useRef<HTMLDialogElement>(null);
  const intent = safeDestination(
    new URLSearchParams(location.search).get("next") ?? "",
  );
  const suffix = intent ? "?next=" + encodeURIComponent(intent) : "";
  const identity = state.kind === "authenticated" ? state.identity : null;
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<MemberSummary | null>(null);
  const [membersReloadToken, setMembersReloadToken] = useState(0);
  const [memberStatusUpdate, setMemberStatusUpdate] = useState<{
    userId: string;
    isActive: boolean;
    updatedAt: string;
  } | null>(null);
  const [deleteDraftTarget, setDeleteDraftTarget] =
    useState<DeleteDraftTarget | null>(null);
  const [publishWorkshopTarget, setPublishWorkshopTarget] =
    useState<PublishWorkshopTarget | null>(null);
  const [rescheduleWorkshopTarget, setRescheduleWorkshopTarget] =
    useState<RescheduleWorkshopTarget | null>(null);
  const [cancelWorkshopTarget, setCancelWorkshopTarget] =
    useState<CancelWorkshopTarget | null>(null);
  const [workshopReloadToken, setWorkshopReloadToken] = useState(0);
  const [deletedWorkshopId, setDeletedWorkshopId] = useState<string | null>(
    null,
  );
  const [selectedIngestionReport, setSelectedIngestionReport] =
    useState<IngestionJobReport | null>(null);
  const [ingestionReloadToken, setIngestionReloadToken] = useState(0);
  const onIngestionSessionExpired = () => {
    navigate("/login?next=" + encodeURIComponent(path + location.search));
  };
  const noopIngestionService = {
    listIngestionJobs: async () => ({
      kind: "error" as const,
      error: "unavailable" as const,
    }),
    getRejectArtifactUrl: async () => ({
      kind: "error" as const,
      error: "unavailable" as const,
    }),
  };
  const artifactDownload = useArtifactDownload({
    service: ingestionReportService ?? noopIngestionService,
    onSessionExpired: onIngestionSessionExpired,
    onNotFound: () => setIngestionReloadToken((n) => n + 1),
  });
  useEffect(() => {
    if (!identity) {
      clearWalletViewCache();
      clearPaymentViewCache();
    }
  }, [identity]);
  useEffect(() => {
    document
      .querySelector<HTMLElement>("#page-title")
      ?.focus({ preventScroll: true });
  }, [path, state.kind]);
  useEffect(() => {
    const pageTitle =
      path === "/login"
        ? t("signIn")
        : path === "/register"
          ? t("createTitle")
          : path === "/verify-email"
            ? t("verifyTitle")
            : path === "/forgot-password"
              ? t("recoveryTitle")
              : path === "/change-temporary-password"
                ? t("temporaryTitle")
                : path === "/account/settings"
                  ? t("settings")
                  : path === "/tickets" || path.startsWith("/tickets/")
                    ? t("tickets")
                    : path === "/payments" || path.startsWith("/payments/")
                      ? t("paymentHistoryTitle")
                      : path === "/organizer/members" ||
                          path.startsWith("/organizer/members/")
                        ? t("membersTitle")
                        : path === "/organizer/ingestion-reports"
                          ? t("ingestionTitle")
                          : path === "/staff/workshops" ||
                              path.startsWith("/staff/workshops/")
                            ? t("staffWorkshops")
                            : path === "/notifications"
                              ? t("notificationsTitle")
                              : t("workshops");
    document.title = `${pageTitle} · UniHub`;
  }, [path, t]);
  if (["restoring", "renewing", "logging-out"].includes(state.kind))
    return (
      <StatusPage
        title={
          state.kind === "logging-out"
            ? "signingOut"
            : state.kind === "renewing"
              ? "renewing"
              : "restoring"
        }
        text={state.kind === "logging-out" ? "signingOutText" : "restoringText"}
      >
        <div
          className="session-progress relative h-[5px] w-[180px] overflow-hidden rounded-lg bg-tint [&>span]:block [&>span]:h-full [&>span]:w-[45%] [&>span]:rounded-[inherit] [&>span]:bg-brand [&>span]:animate-[session-progress_1.3s_ease-in-out_infinite_alternate]"
          role="progressbar"
          aria-label={t(
            state.kind === "logging-out"
              ? "signingOut"
              : state.kind === "renewing"
                ? "renewing"
                : "restoring",
          )}
        >
          <span />
        </div>
      </StatusPage>
    );
  if (
    state.kind === "restore-unavailable" ||
    state.kind === "logout-unconfirmed"
  )
    return (
      <>
        <StatusPage
          title={
            state.kind === "restore-unavailable"
              ? "restoreError"
              : "logoutError"
          }
          text={
            state.kind === "restore-unavailable"
              ? "restoreErrorText"
              : "logoutErrorText"
          }
        >
          <button
            className={btn}
            onClick={() => {
              void (state.kind === "restore-unavailable"
                ? controller.restore()
                : controller.logout().then(() => {
                    if (controller.getSnapshot().kind === "anonymous")
                      navigate("/", { replace: true });
                  }));
            }}
          >
            {t("retry")}
          </button>
          <button
            className={btnSecondary}
            onClick={() => dialog.current?.showModal()}
          >
            {t("removeLocal")}
          </button>
        </StatusPage>
        <dialog
          className={dialogClass}
          ref={dialog}
          aria-labelledby="remove-title"
          aria-describedby="remove-description"
          onClick={(event) => {
            if (event.target === event.currentTarget) dialog.current?.close();
          }}
        >
          <CloseButton onClick={() => dialog.current?.close()} />
          <h2 id="remove-title">{t("removeTitle")}</h2>
          <p id="remove-description">{t("removeText")}</p>
          <div className={dialogActions}>
            <button
              autoFocus
              className={btnSecondary}
              onClick={() => dialog.current?.close()}
            >
              {t("cancel")}
            </button>
            <button
              className={btn}
              onClick={() => {
                dialog.current?.close();
                controller.clearLocal();
                navigate("/", { replace: true });
              }}
            >
              {t("removeConfirm")}
            </button>
          </div>
        </dialog>
      </>
    );

  if (requiredRole(path) && !identity)
    return (
      <Navigate
        to={"/login?next=" + encodeURIComponent(path + location.search)}
        replace
      />
    );
  if (
    requiredRole(path) &&
    identity &&
    (requiredRole(path) !== identity.role ||
      (requiredRole(path) !== "STUDENT" && !identity.organization))
  ) {
    const missing = identity.role !== "STUDENT" && !identity.organization;
    return (
      <StatusPage title="denied" text={missing ? "missingOrg" : "deniedText"}>
        <Link className={btn} to={missing ? "/" : landing(identity.role)}>
          {t(missing ? "backHome" : "goToWorkshops")}
        </Link>
      </StatusPage>
    );
  }
  if (path === "/login" || path === "/change-temporary-password") {
    if (identity)
      return (
        <Navigate
          to={safeDestination(intent, identity.role) || landing(identity.role)}
          replace
        />
      );
    return <AccessForm key={path} temporary={path !== "/login"} />;
  }
  if (state.kind === "temporary")
    return <Navigate to={"/change-temporary-password" + suffix} replace />;
  const message =
    state.kind === "anonymous" || state.kind === "authenticated"
      ? state.message
      : undefined;
  const notice =
    message &&
    !["signedOut", "passwordUpdated", "localRemoved"].includes(message)
      ? message
      : undefined;
  if (path === "/")
    return (
      <section className="home mx-auto my-8 grid w-full max-w-[1080px] grid-cols-1 items-center gap-8 px-5 min-[651px]:grid-cols-2 min-[651px]:gap-16 min-[651px]:px-8">
        <div>
          <h1
            id="page-title"
            tabIndex={-1}
            className="max-w-[500px] text-[clamp(2rem,4.5vw,3.4rem)]"
          >
            {t("homeTitle")}
          </h1>
          <p className="mt-5 mb-7 max-w-[420px] text-muted">{t("homeText")}</p>
          {notice && (
            <div className={noticeClass} role="status">
              {t(notice)}
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <Link className={btn} to="/workshops">
              {t("explore")}
            </Link>
            {!identity && (
              <Link className={btnSecondary} to="/login">
                {t("signIn")}
              </Link>
            )}
          </div>
        </div>
        <img
          className="rounded-3xl max-[650px]:max-h-[220px] max-[650px]:w-full max-[650px]:object-cover"
          src={artwork}
          width="800"
          height="500"
          alt=""
        />
      </section>
    );
  if (path === "/workshops" || /^\/workshops\/[a-z0-9-]+$/.test(path))
    return (
      <StudentWorkshopDiscovery
        studentId={identity?.role === "STUDENT" ? identity.id : null}
        userRole={identity?.role ?? null}
        service={workshopService}
        renderStudentAction={
          identity?.role === "STUDENT"
            ? (workshop) =>
                workshop.price > 0 ? (
                  <PaidRegistrationAction
                    studentId={identity.id}
                    workshop={{
                      workshopId: workshop.workshopId,
                      slug: workshop.slug,
                      title:
                        workshop.title[
                          document.documentElement.lang === "vi" ? "vi" : "en"
                        ],
                      startsAt: workshop.startsAt,
                      endsAt: workshop.endsAt,
                      timezone: workshop.timezone,
                      location: workshop.location,
                      price: workshop.price,
                      currency: workshop.currency,
                      seats: workshop.seats,
                    }}
                    service={walletService}
                    onSessionExpired={() => {
                      void controller.logout();
                      navigate(
                        "/login?next=" +
                          encodeURIComponent(path + location.search),
                      );
                    }}
                  />
                ) : (
                  <FreeRegistrationAction
                    studentId={identity.id}
                    workshop={{
                      workshopId: workshop.workshopId,
                      slug: workshop.slug,
                      title:
                        workshop.title[
                          document.documentElement.lang === "vi" ? "vi" : "en"
                        ],
                      startsAt: workshop.startsAt,
                      endsAt: workshop.endsAt,
                      timezone: workshop.timezone,
                      location: workshop.location,
                      price: workshop.price,
                      seats: workshop.seats,
                    }}
                    service={walletService}
                    onSessionExpired={() => {
                      void controller.logout();
                      navigate(
                        "/login?next=" +
                          encodeURIComponent(path + location.search),
                      );
                    }}
                  />
                )
            : undefined
        }
      />
    );
  if (path === "/register") return <StudentRegistrationForm />;
  if (path === "/verify-email")
    return <StudentActivationForm key={location.key} />;
  if (path === "/forgot-password") return <AccountRecoveryForm />;
  if (path === "/account/settings") {
    return state.kind === "authenticated" ? (
      <AccountSettingsPanel />
    ) : (
      <Navigate to="/login?next=/account/settings" replace />
    );
  }
  if (path === "/tickets" && identity)
    return (
      <TicketWallet
        studentId={identity.id}
        service={walletService}
        onSessionExpired={() => {
          navigate("/login?next=" + encodeURIComponent(path + location.search));
        }}
      />
    );
  const ticketDetailMatch = /^\/tickets\/([^/]+)$/.exec(path);
  if (ticketDetailMatch && identity)
    return (
      <TicketDetail
        studentId={identity.id}
        registrationId={ticketDetailMatch[1]}
        service={walletService}
        onSessionExpired={() => {
          navigate("/login?next=" + encodeURIComponent(path + location.search));
        }}
      />
    );
  if (path === "/payments" && identity)
    return (
      <PaymentHistory
        studentId={identity.id}
        service={paymentService}
        onSessionExpired={() => {
          navigate("/login?next=" + encodeURIComponent(path + location.search));
        }}
      />
    );
  const paymentDetailMatch = /^\/payments\/([^/]+)$/.exec(path);
  if (paymentDetailMatch && identity)
    return (
      <PaymentDetail
        studentId={identity.id}
        paymentId={paymentDetailMatch[1]}
        service={paymentService}
        onSessionExpired={() => {
          navigate("/login?next=" + encodeURIComponent(path + location.search));
        }}
      />
    );
  if (path === "/organizer/members" && identity && memberAdminService) {
    const onSessionExpired = () => {
      navigate("/login?next=" + encodeURIComponent(path + location.search));
    };
    return (
      <>
        <MemberListPage
          service={memberAdminService}
          onSessionExpired={onSessionExpired}
          onAddMember={() => setProvisionOpen(true)}
          onToggleStatus={(member) => setStatusTarget(member)}
          reloadToken={membersReloadToken}
          statusUpdate={memberStatusUpdate}
        />
        <ProvisionMemberDialog
          open={provisionOpen}
          service={memberAdminService}
          onClose={() => setProvisionOpen(false)}
          onSessionExpired={onSessionExpired}
          onSuccess={() => {
            toast.success(t("membersProvisionSuccess"));
            setMembersReloadToken((n) => n + 1);
          }}
        />
        <MemberStatusDialog
          member={statusTarget}
          service={memberAdminService}
          onClose={() => setStatusTarget(null)}
          onSessionExpired={onSessionExpired}
          onSuccess={(update) => {
            setMemberStatusUpdate(update);
            toast.success(
              t(
                update.isActive
                  ? "membersRestoreSuccess"
                  : "membersSuspendSuccess",
              ),
            );
          }}
        />
      </>
    );
  }
  const memberDetailMatch = /^\/organizer\/members\/([^/]+)$/.exec(path);
  if (memberDetailMatch && identity && memberAdminService) {
    const onSessionExpired = () => {
      navigate("/login?next=" + encodeURIComponent(path + location.search));
    };
    return (
      <>
        <MemberDetailPage
          service={memberAdminService}
          userId={memberDetailMatch[1]}
          currentUserId={identity.id}
          onSessionExpired={onSessionExpired}
          onToggleStatus={(member) => setStatusTarget(member)}
          statusUpdate={memberStatusUpdate}
        />
        <MemberStatusDialog
          member={statusTarget}
          service={memberAdminService}
          onClose={() => setStatusTarget(null)}
          onSessionExpired={onSessionExpired}
          onSuccess={(update) => {
            setMemberStatusUpdate(update);
            toast.success(
              t(
                update.isActive
                  ? "membersRestoreSuccess"
                  : "membersSuspendSuccess",
              ),
            );
          }}
        />
      </>
    );
  }
  if (path === "/organizer/workshops" && identity && adminWorkshopService) {
    const onSessionExpired = () => {
      navigate("/login?next=" + encodeURIComponent(path + location.search));
    };
    return (
      <>
        <AdminWorkshopListPage
          service={adminWorkshopService}
          onSessionExpired={onSessionExpired}
          onDeleteDraft={(w) =>
            setDeleteDraftTarget({ id: w.id, title: w.title })
          }
          onPublishDraft={(w) =>
            setPublishWorkshopTarget({
              id: w.id,
              title: w.title,
              location: w.location,
              timezone: w.timezone,
              startsAt: w.startsAt,
              endsAt: w.endsAt,
              capacity: w.capacity,
              version: w.version,
              speakerCount: w.speakerCount,
            })
          }
          onReschedule={(w) =>
            setRescheduleWorkshopTarget({
              id: w.id,
              title: w.title,
              location: w.location,
              timezone: w.timezone,
              startsAt: w.startsAt,
              endsAt: w.endsAt,
              version: w.version,
              speakerCount: w.speakerCount,
            })
          }
          onCancelWorkshop={(w) =>
            setCancelWorkshopTarget({
              id: w.id,
              title: w.title,
              location: w.location,
              timezone: w.timezone,
              startsAt: w.startsAt,
              endsAt: w.endsAt,
              status: w.status,
              version: w.version,
            })
          }
          reloadToken={workshopReloadToken}
          deletedId={deletedWorkshopId}
        />
        <PublishWorkshopDialog
          target={publishWorkshopTarget}
          service={adminWorkshopService}
          onEditDraft={(id) => navigate(`/organizer/workshops/${id}/edit`)}
          onClose={() => setPublishWorkshopTarget(null)}
          onSessionExpired={onSessionExpired}
          onReloaded={() => setWorkshopReloadToken((n) => n + 1)}
          onPublished={() => {
            setWorkshopReloadToken((n) => n + 1);
            toast.success(t("adminWorkshopPublishSuccess"));
          }}
        />
        <RescheduleWorkshopDialog
          target={rescheduleWorkshopTarget}
          service={adminWorkshopService}
          onClose={() => setRescheduleWorkshopTarget(null)}
          onSessionExpired={onSessionExpired}
          onReloaded={() => setWorkshopReloadToken((n) => n + 1)}
          onRescheduled={() => {
            setWorkshopReloadToken((n) => n + 1);
            toast.success(t("adminWorkshopRescheduleSuccess"));
          }}
        />
        <CancelWorkshopDialog
          target={cancelWorkshopTarget}
          service={adminWorkshopService}
          onClose={() => setCancelWorkshopTarget(null)}
          onSessionExpired={onSessionExpired}
          onReloaded={() => setWorkshopReloadToken((n) => n + 1)}
          onCanceled={() => {
            setWorkshopReloadToken((n) => n + 1);
            toast.success(t("adminWorkshopCancelSuccess"));
          }}
        />
        <DeleteDraftDialog
          target={deleteDraftTarget}
          service={adminWorkshopService}
          onClose={() => setDeleteDraftTarget(null)}
          onSessionExpired={onSessionExpired}
          onDeleted={(id) => {
            setDeletedWorkshopId(id);
            toast.success(t("adminWorkshopDeleteSuccess"));
          }}
        />
      </>
    );
  }
  if (path === "/organizer/workshops/new" && identity && adminWorkshopService) {
    return (
      <WorkshopDraftEditorPage
        service={adminWorkshopService}
        organizationLabel={organizationDisplayName(identity.organization)}
        onSessionExpired={() => {
          navigate("/login?next=" + encodeURIComponent(path + location.search));
        }}
      />
    );
  }
  const workshopEditMatch = /^\/organizer\/workshops\/([^/]+)\/edit$/.exec(
    path,
  );
  if (workshopEditMatch && identity && adminWorkshopService) {
    const onSessionExpired = () => {
      navigate("/login?next=" + encodeURIComponent(path + location.search));
    };
    return (
      <>
        <WorkshopDraftEditorPage
          service={adminWorkshopService}
          organizationLabel={organizationDisplayName(identity.organization)}
          workshopId={workshopEditMatch[1]}
          brochureSseOptions={notificationSse ?? undefined}
          onSessionExpired={onSessionExpired}
          onDeleteDraft={(w) =>
            setDeleteDraftTarget({ id: w.id, title: w.title })
          }
          onWorkshopCanceled={(w) => {
            toast.success(t("adminWorkshopCancelSuccess"));
            navigate(`/organizer/workshops/${w.id}`, { replace: true });
          }}
        />
        <DeleteDraftDialog
          target={deleteDraftTarget}
          service={adminWorkshopService}
          onClose={() => setDeleteDraftTarget(null)}
          onSessionExpired={onSessionExpired}
          onDeleted={(id) => {
            setDeletedWorkshopId(id);
            toast.success(t("adminWorkshopDeleteSuccess"));
            navigate("/organizer/workshops", { replace: true });
          }}
        />
      </>
    );
  }
  const workshopDetailMatch = /^\/organizer\/workshops\/([^/]+)$/.exec(path);
  if (workshopDetailMatch && identity && adminWorkshopService) {
    const onSessionExpired = () => {
      navigate("/login?next=" + encodeURIComponent(path + location.search));
    };
    return (
      <>
        <AdminWorkshopDetailPage
          service={adminWorkshopService}
          workshopId={workshopDetailMatch[1]}
          brochureSseOptions={notificationSse ?? undefined}
          onSessionExpired={onSessionExpired}
          onDeleteDraft={(w) =>
            setDeleteDraftTarget({ id: w.id, title: w.title })
          }
          onPublishDraft={(w) =>
            setPublishWorkshopTarget({
              id: w.id,
              title: w.title,
              location: w.location,
              timezone: w.timezone,
              startsAt: w.startsAt,
              endsAt: w.endsAt,
              capacity: w.capacity,
              version: w.version,
              speakerCount: w.speakers.length,
            })
          }
          onReschedule={(w) =>
            setRescheduleWorkshopTarget({
              id: w.id,
              title: w.title,
              location: w.location,
              timezone: w.timezone,
              startsAt: w.startsAt,
              endsAt: w.endsAt,
              version: w.version,
              speakerCount: w.speakers.length,
            })
          }
          onCancelWorkshop={(w) =>
            setCancelWorkshopTarget({
              id: w.id,
              title: w.title,
              location: w.location,
              timezone: w.timezone,
              startsAt: w.startsAt,
              endsAt: w.endsAt,
              status: w.status,
              version: w.version,
            })
          }
          reloadToken={workshopReloadToken}
        />
        <PublishWorkshopDialog
          target={publishWorkshopTarget}
          service={adminWorkshopService}
          onEditDraft={(id) => navigate(`/organizer/workshops/${id}/edit`)}
          onClose={() => setPublishWorkshopTarget(null)}
          onSessionExpired={onSessionExpired}
          onReloaded={() => setWorkshopReloadToken((n) => n + 1)}
          onPublished={() => {
            setWorkshopReloadToken((n) => n + 1);
            toast.success(t("adminWorkshopPublishSuccess"));
          }}
        />
        <RescheduleWorkshopDialog
          target={rescheduleWorkshopTarget}
          service={adminWorkshopService}
          onClose={() => setRescheduleWorkshopTarget(null)}
          onSessionExpired={onSessionExpired}
          onReloaded={() => setWorkshopReloadToken((n) => n + 1)}
          onRescheduled={() => {
            setWorkshopReloadToken((n) => n + 1);
            toast.success(t("adminWorkshopRescheduleSuccess"));
          }}
        />
        <CancelWorkshopDialog
          target={cancelWorkshopTarget}
          service={adminWorkshopService}
          onClose={() => setCancelWorkshopTarget(null)}
          onSessionExpired={onSessionExpired}
          onReloaded={() => setWorkshopReloadToken((n) => n + 1)}
          onCanceled={() => {
            setWorkshopReloadToken((n) => n + 1);
            toast.success(t("adminWorkshopCancelSuccess"));
          }}
        />
        <DeleteDraftDialog
          target={deleteDraftTarget}
          service={adminWorkshopService}
          onClose={() => setDeleteDraftTarget(null)}
          onSessionExpired={onSessionExpired}
          onDeleted={(id) => {
            setDeletedWorkshopId(id);
            toast.success(t("adminWorkshopDeleteSuccess"));
            navigate("/organizer/workshops", { replace: true });
          }}
        />
      </>
    );
  }
  const attendanceMatch = path.match(
    /^\/organizer\/workshops\/([^/]+)\/attendance$/,
  );
  if (attendanceMatch && identity && attendanceMonitoringService) {
    const workshopId = decodeURIComponent(attendanceMatch[1]);
    return (
      <AttendanceMonitoringPage
        service={attendanceMonitoringService}
        workshopId={workshopId}
        onSessionExpired={() => {
          navigate(
            `/login?next=${encodeURIComponent(location.pathname + location.search)}`,
            { replace: true },
          );
        }}
      />
    );
  }
  const rosterMatch = path.match(
    /^\/organizer\/workshops\/([^/]+)\/registrations$/,
  );
  if (rosterMatch && identity && registrationRosterService) {
    const workshopId = decodeURIComponent(rosterMatch[1]);
    return (
      <RegistrationRosterPage
        service={registrationRosterService}
        workshopId={workshopId}
        onSessionExpired={() => {
          navigate(
            `/login?next=${encodeURIComponent(location.pathname + location.search)}`,
            { replace: true },
          );
        }}
      />
    );
  }
  if (path === "/staff/workshops" && identity && staffWorkshopService) {
    return (
      <StaffWorkshopListPage
        service={staffWorkshopService}
        onSessionExpired={() => {
          navigate(
            `/login?next=${encodeURIComponent(location.pathname + location.search)}`,
            { replace: true },
          );
        }}
      />
    );
  }
  const staffWorkshopDetailMatch = /^\/staff\/workshops\/([^/]+)$/.exec(path);
  if (staffWorkshopDetailMatch && identity && staffWorkshopService) {
    return (
      <StaffWorkshopDetailPage
        service={staffWorkshopService}
        workshopId={decodeURIComponent(staffWorkshopDetailMatch[1])}
        onSessionExpired={() => {
          navigate(
            `/login?next=${encodeURIComponent(location.pathname + location.search)}`,
            { replace: true },
          );
        }}
      />
    );
  }
  if (path === "/notifications") {
    if (!identity) {
      return (
        <Navigate
          to={"/login?next=" + encodeURIComponent(path + location.search)}
          replace
        />
      );
    }
    return (
      <NotificationsPage
        role={identity.role}
        onSessionExpired={() => {
          navigate(
            "/login?next=" + encodeURIComponent(path + location.search),
            { replace: true },
          );
        }}
      />
    );
  }
  if (
    path === "/organizer/ingestion-reports" &&
    identity &&
    ingestionReportService
  ) {
    return (
      <>
        <IngestionReportsPage
          service={ingestionReportService}
          onSessionExpired={onIngestionSessionExpired}
          onSelectReport={(report) => {
            artifactDownload.clearArtifactError();
            setSelectedIngestionReport(report);
          }}
          artifactLinks={artifactDownload.artifactLinks}
          downloadingJobId={artifactDownload.downloadingJobId}
          onDownloadArtifact={(report) =>
            void artifactDownload.downloadArtifact(report)
          }
          reloadToken={ingestionReloadToken}
        />
        <IngestionReportDetailDialog
          report={selectedIngestionReport}
          artifact={
            selectedIngestionReport
              ? artifactDownload.artifactLinks[selectedIngestionReport.id]
              : undefined
          }
          downloading={
            selectedIngestionReport !== null &&
            artifactDownload.downloadingJobId === selectedIngestionReport.id
          }
          errorKey={
            selectedIngestionReport &&
            artifactDownload.artifactError?.jobId === selectedIngestionReport.id
              ? artifactDownload.artifactError.messageKey
              : null
          }
          onClose={() => setSelectedIngestionReport(null)}
          onDownload={(report) =>
            void artifactDownload.downloadArtifact(report)
          }
        />
      </>
    );
  }
  if (path === "/organizer/workshops" || path === "/staff/workshops") {
    const title = path === "/staff/workshops" ? "staffWorkshops" : "workshops";
    return (
      <section className="boundary mx-auto my-8 w-full max-w-[1080px] px-5 min-[651px]:px-8">
        {identity && (
          <p className="eyebrow text-sm text-muted">
            {identity.name} ·{" "}
            {t(
              "role" +
                (identity.role === "STUDENT"
                  ? "Student"
                  : identity.role === "STAFF"
                    ? "Staff"
                    : "Organizer"),
            )}
          </p>
        )}
        <h1 id="page-title" tabIndex={-1} className="mt-2 mb-6">
          {t(title)}
        </h1>
        {notice && (
          <div className={noticeClass} role="status">
            {t(notice)}
          </div>
        )}
        {controller.storageFailed() && (
          <div className={noticeClass} role="status">
            {t("storage")}
          </div>
        )}
        <Link className={backLink} to="/">
          {t("backHome")}
        </Link>
      </section>
    );
  }
  return (
    <StatusPage title="notFound" text="notFoundText">
      <Link className={btn} to="/">
        {t("backHome")}
      </Link>
    </StatusPage>
  );
}
export function AppRoutes() {
  const { state } = useAccess();
  const enabled = state.kind === "authenticated";
  const userId = state.kind === "authenticated" ? state.identity.id : "anon";

  return (
    <NotificationsProvider
      key={userId}
      service={notificationService}
      enabled={enabled}
      apiBaseUrl={notificationSse?.apiBaseUrl}
      getAccessToken={notificationSse?.getAccessToken}
      refreshAccessToken={notificationSse?.refreshAccessToken}
    >
      <Shell>
        <Content />
      </Shell>
    </NotificationsProvider>
  );
}
