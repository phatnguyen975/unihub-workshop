import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { Lock, RefreshCw, UserMinus, UserPlus, Users } from "lucide-react";
import { Avatar } from "@/shared/ui/Avatar";
import { useLocale } from "@/shared/ui/useLocale";
import { formatDateTime } from "@/shared/lib/format";
import {
  btn,
  btnDanger,
  btnSecondary,
  noticeErrorFlat,
} from "@/shared/ui/styles";
import {
  canManageWorkshopStaff,
  isSafeHttpUrl,
  isWorkshopStarted,
  mergeStaffById,
  type AdminWorkshopDetail,
  type AssignedStaffItem,
} from "../../model/admin";
import type {
  AdminWorkshopErrorCode,
  AdminWorkshopService,
} from "../../services/adminContract";
import { AssignStaffDialog } from "./AssignStaffDialog";
import { RevokeStaffDialog } from "./RevokeStaffDialog";

export interface AssignedStaffSectionProps {
  workshop: AdminWorkshopDetail;
  service: AdminWorkshopService;
  onSessionExpired: () => void;
  onWorkshopChanged?: () => void;
}

export function AssignedStaffSection({
  workshop,
  service,
  onSessionExpired,
  onWorkshopChanged,
}: AssignedStaffSectionProps) {
  const { t, locale } = useLocale();
  const abortRef = useRef<AbortController | null>(null);
  const requestSeq = useRef(0);

  const [items, setItems] = useState<AssignedStaffItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorCode, setErrorCode] = useState<AdminWorkshopErrorCode | null>(
    null,
  );
  const [assignOpen, setAssignOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<AssignedStaffItem | null>(
    null,
  );

  const canManage = canManageWorkshopStaff(workshop);
  const started = isWorkshopStarted(workshop);

  const loadAssigned = useCallback(
    async (opts?: { cursor?: string | null; append?: boolean }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++requestSeq.current;

      if (opts?.append) setLoadingMore(true);
      else setLoading(true);
      setErrorCode(null);

      const result = await service.listAssignedStaff(
        workshop.id,
        { cursor: opts?.cursor ?? null, size: 20 },
        controller.signal,
      );

      if (controller.signal.aborted || seq !== requestSeq.current) return;
      setLoading(false);
      setLoadingMore(false);

      if (!result.ok) {
        if (result.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        setErrorCode(result.code);
        return;
      }

      setItems((prev) =>
        opts?.append ? mergeStaffById(prev, result.items) : result.items,
      );
      setNextCursor(result.nextCursor);
      setHasMore(result.hasMore);
    },
    [service, workshop.id, onSessionExpired],
  );

  useEffect(() => {
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++requestSeq.current;
    void service
      .listAssignedStaff(
        workshop.id,
        { cursor: null, size: 20 },
        controller.signal,
      )
      .then((result) => {
        if (controller.signal.aborted || seq !== requestSeq.current) return;
        setLoading(false);
        setLoadingMore(false);
        if (!result.ok) {
          if (result.code === "unauthorized") {
            onSessionExpired();
            return;
          }
          setErrorCode(result.code);
          return;
        }
        setErrorCode(null);
        setItems(result.items);
        setNextCursor(result.nextCursor);
        setHasMore(result.hasMore);
      });
    return () => controller.abort();
  }, [service, workshop.id, onSessionExpired]);

  const countLabel = `${items.length}${hasMore ? "+" : ""}`;

  const readOnlyNote = canManage
    ? null
    : started
      ? t("adminWorkshopStaffReadOnlyStarted")
      : workshop.status === "DRAFT"
        ? t("adminWorkshopStaffReadOnlyDraft")
        : t("adminWorkshopStaffReadOnlyTerminal");

  const emptyMessage =
    workshop.status === "DRAFT"
      ? t("adminWorkshopStaffEmptyDraft")
      : workshop.status === "PUBLISHED"
        ? t("adminWorkshopStaffEmptyPublished")
        : t("adminWorkshopStaffEmptyTerminal");

  return (
    <section
      id="staff"
      aria-labelledby="assigned-staff-heading"
      className="scroll-mt-6 rounded-2xl border border-line bg-surface p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users size={18} className="text-muted" aria-hidden="true" />
          <h2 id="assigned-staff-heading" className="text-base font-bold">
            {t("adminWorkshopStaffSectionTitle")}
          </h2>
          {!loading && !errorCode && (
            <span className="rounded-full border border-line bg-canvas px-2 py-0.5 text-xs font-semibold text-muted">
              {countLabel}
            </span>
          )}
        </div>
        {canManage && (
          <button
            type="button"
            className={`${btn} gap-2`}
            onClick={() => setAssignOpen(true)}
          >
            <UserPlus size={16} aria-hidden="true" />
            {t("adminWorkshopStaffAssignAction")}
          </button>
        )}
      </div>

      {readOnlyNote && (
        <p className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-canvas/50 px-3 py-2 text-xs text-muted">
          <Lock size={14} className="shrink-0" aria-hidden="true" />
          <span>{readOnlyNote}</span>
        </p>
      )}

      {errorCode && (
        <div className={`${noticeErrorFlat} mt-4`} role="alert">
          <p>
            {errorCode === "rate-limited"
              ? t("adminWorkshopStaffRateLimited")
              : errorCode === "offline"
                ? t("adminWorkshopStaffOffline")
                : t("adminWorkshopStaffLoadError")}
          </p>
          <button
            type="button"
            className={`${btnSecondary} gap-1.5`}
            onClick={() => void loadAssigned({ cursor: null, append: false })}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {t("retry")}
          </button>
        </div>
      )}

      {loading ? (
        <p
          className="py-8 text-center text-sm text-muted"
          role="status"
          aria-live="polite"
        >
          {t("adminWorkshopStaffLoading")}
        </p>
      ) : !errorCode && items.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-line py-8 text-center text-sm text-muted">
          {emptyMessage}
        </div>
      ) : (
        !errorCode && (
          <ul className="mt-4 divide-y divide-line rounded-xl border border-line">
            {items.map((staff) => (
              <li
                key={staff.userId}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar
                    name={staff.fullName}
                    avatarUrl={
                      staff.avatarUrl && isSafeHttpUrl(staff.avatarUrl)
                        ? staff.avatarUrl
                        : null
                    }
                    className="size-10 shrink-0 rounded-full border border-line"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {staff.fullName}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {staff.email}
                      {staff.phoneNumber ? ` · ${staff.phoneNumber}` : ""}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {t("adminWorkshopStaffAssignedAt").replace(
                        "{date}",
                        formatDateTime(staff.assignedAt, locale),
                      )}
                    </p>
                  </div>
                </div>
                {canManage && (
                  <button
                    type="button"
                    className={`${btnDanger} gap-1.5 text-xs`}
                    onClick={() => setRevokeTarget(staff)}
                  >
                    <UserMinus size={14} aria-hidden="true" />
                    {t("adminWorkshopStaffRevokeAction")}
                  </button>
                )}
              </li>
            ))}
          </ul>
        )
      )}

      {hasMore && !loading && !errorCode && (
        <div className="mt-4 text-center">
          <button
            type="button"
            className={btnSecondary}
            disabled={loadingMore}
            onClick={() =>
              void loadAssigned({ cursor: nextCursor, append: true })
            }
          >
            {loadingMore
              ? t("adminWorkshopStaffLoading")
              : t("adminWorkshopStaffLoadMore")}
          </button>
        </div>
      )}

      <AssignStaffDialog
        open={assignOpen}
        workshopId={workshop.id}
        workshopTitle={workshop.title}
        service={service}
        onClose={() => setAssignOpen(false)}
        onSessionExpired={onSessionExpired}
        onAssigned={(assigned) => {
          toast.success(
            t("adminWorkshopStaffAssignSuccess").replace(
              "{count}",
              String(assigned.length),
            ),
          );
          void loadAssigned({ cursor: null, append: false });
        }}
        onEligibilityChanged={onWorkshopChanged}
      />

      <RevokeStaffDialog
        staff={revokeTarget}
        workshopId={workshop.id}
        workshopTitle={workshop.title}
        service={service}
        onClose={() => setRevokeTarget(null)}
        onSessionExpired={onSessionExpired}
        onRevoked={(staff, alreadyGone) => {
          if (alreadyGone) {
            toast(t("adminWorkshopStaffRevokeAlreadyGone"));
            void loadAssigned({ cursor: null, append: false });
          } else {
            setItems((prev) =>
              prev.filter((item) => item.userId !== staff.userId),
            );
            toast.success(
              t("adminWorkshopStaffRevokeSuccess").replace(
                "{name}",
                staff.fullName,
              ),
            );
          }
        }}
        onEligibilityChanged={onWorkshopChanged}
      />
    </section>
  );
}
