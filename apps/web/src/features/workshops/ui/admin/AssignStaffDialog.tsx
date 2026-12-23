import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { RefreshCw, Search, UserPlus, X } from "lucide-react";
import { Avatar } from "@/shared/ui/Avatar";
import { CloseButton } from "@/shared/ui/CloseButton";
import { useLocale } from "@/shared/ui/useLocale";
import {
  btn,
  btnSecondary,
  fieldError,
  fieldInput,
} from "@/shared/ui/styles";
import {
  MAX_STAFF_BATCH_SIZE,
  isSafeHttpUrl,
  mergeStaffById,
  normalizeStaffSearchQuery,
  type AssignedStaffItem,
  type AvailableStaffItem,
} from "../../model/admin";
import type { AdminWorkshopService } from "../../services/adminContract";

export interface AssignStaffDialogProps {
  open: boolean;
  workshopId: string;
  workshopTitle: string;
  service: AdminWorkshopService;
  onClose: () => void;
  onSessionExpired: () => void;
  onAssigned: (assignedStaffs: AssignedStaffItem[]) => void;
  onEligibilityChanged?: () => void;
}

export function AssignStaffDialog({
  open,
  workshopId,
  workshopTitle,
  service,
  onClose,
  onSessionExpired,
  onAssigned,
  onEligibilityChanged,
}: AssignStaffDialogProps) {
  const { t } = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const requestSeq = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const [searchDraft, setSearchDraft] = useState("");
  const [searchQuery, setSearchQuery] = useState<string | undefined>(undefined);
  const searchValidation = normalizeStaffSearchQuery(searchDraft);
  const searchError = !searchValidation.valid;
  const normalizedSearchQ = searchValidation.valid
    ? searchValidation.q
    : undefined;
  const [items, setItems] = useState<AvailableStaffItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [selected, setSelected] = useState<Map<string, AvailableStaffItem>>(
    () => new Map(),
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [conflict, setConflict] = useState(false);

  const resetAndClose = useCallback(() => {
    abortRef.current?.abort();
    setSearchDraft("");
    setSearchQuery(undefined);
    setItems([]);
    setNextCursor(null);
    setHasMore(false);
    setListError(null);
    setSelected(new Map());
    setSubmitError(null);
    setValidationErrors([]);
    setConflict(false);
    onClose();
  }, [onClose]);

  const loadAvailable = useCallback(
    async (opts: { q?: string; cursor?: string | null; append?: boolean }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++requestSeq.current;

      if (opts.append) setLoadingMore(true);
      else setLoading(true);
      setListError(null);

      const result = await service.listAvailableStaff(
        workshopId,
        { q: opts.q, cursor: opts.cursor ?? null, size: 20 },
        controller.signal,
      );

      if (controller.signal.aborted || seq !== requestSeq.current) return;
      setLoading(false);
      setLoadingMore(false);

      if (!result.ok) {
        if (result.code === "unauthorized") {
          resetAndClose();
          onSessionExpired();
          return;
        }
        if (result.code === "bad-request" && opts.cursor) {
          setNextCursor(null);
          setHasMore(false);
          setListError(result.detail || t("adminWorkshopStaffLoadError"));
          return;
        }
        if (result.code === "conflict" || result.code === "validation") {
          onEligibilityChanged?.();
          setListError(result.detail || t("adminWorkshopStaffAssignConflict"));
          return;
        }
        if (result.code === "rate-limited") {
          setListError(t("adminWorkshopStaffRateLimited"));
        } else if (result.code === "offline") {
          setListError(t("adminWorkshopStaffOffline"));
        } else {
          setListError(result.detail || t("adminWorkshopStaffLoadError"));
        }
        return;
      }

      setItems((prev) =>
        opts.append ? mergeStaffById(prev, result.items) : result.items,
      );
      setNextCursor(result.nextCursor);
      setHasMore(result.hasMore);
    },
    [
      service,
      workshopId,
      onSessionExpired,
      onEligibilityChanged,
      resetAndClose,
      t,
    ],
  );

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open) {
      if (!el.open) el.showModal();
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || searchError) return;
    const timer = window.setTimeout(() => {
      setSearchQuery(normalizedSearchQ);
      void loadAvailable({
        q: normalizedSearchQ,
        cursor: null,
        append: false,
      });
    }, 300);
    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [open, searchError, normalizedSearchQ, loadAvailable]);

  const toggleStaff = (staff: AvailableStaffItem) => {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(staff.userId)) {
        next.delete(staff.userId);
      } else if (next.size < MAX_STAFF_BATCH_SIZE) {
        next.set(staff.userId, staff);
      }
      return next;
    });
  };

  const removeSelected = (userId: string) => {
    setSelected((prev) => {
      const next = new Map(prev);
      next.delete(userId);
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting || selected.size === 0) return;

    setSubmitError(null);
    setValidationErrors([]);
    setConflict(false);
    setSubmitting(true);

    const result = await service.assignStaff(
      workshopId,
      Array.from(selected.keys()),
    );
    setSubmitting(false);

    if (!result.ok) {
      if (result.code === "unauthorized") {
        resetAndClose();
        onSessionExpired();
        return;
      }
      if (result.code === "conflict") {
        setConflict(true);
        setSubmitError(result.detail || t("adminWorkshopStaffAssignConflict"));
        return;
      }
      if (result.code === "validation") {
        setSubmitError(result.detail || t("adminWorkshopStaffAssignError"));
        setValidationErrors(result.validationErrors ?? []);
        return;
      }
      if (result.code === "rate-limited") {
        setSubmitError(t("adminWorkshopStaffRateLimited"));
      } else if (result.code === "offline") {
        setSubmitError(t("adminWorkshopStaffOffline"));
      } else {
        setSubmitError(result.detail || t("adminWorkshopStaffAssignError"));
      }
      return;
    }

    const assigned = result.assignedStaffs;
    resetAndClose();
    onAssigned(assigned);
  };

  const atCap = selected.size >= MAX_STAFF_BATCH_SIZE;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="assign-staff-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!submitting) resetAndClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !submitting) resetAndClose();
      }}
      className="m-auto w-[min(640px,calc(100%-24px))] rounded-2xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/50"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex max-h-[88vh] flex-col"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-6 py-4">
          <div className="min-w-0">
            <h2 id="assign-staff-title" className="text-lg font-bold">
              {t("adminWorkshopStaffAssignTitle")}
            </h2>
            <p className="mt-0.5 truncate text-xs text-muted">
              {workshopTitle} — {t("adminWorkshopStaffAssignSubtitle")}
            </p>
          </div>
          <CloseButton
            onClick={() => {
              if (!submitting) resetAndClose();
            }}
          />
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
          <div>
            <div className="relative">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
              />
              <input
                type="text"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder={t("adminWorkshopStaffSearchPlaceholder")}
                aria-label={t("adminWorkshopStaffSearchPlaceholder")}
                aria-invalid={searchError}
                className={`${fieldInput} pl-9 pr-9`}
                disabled={submitting}
              />
              {searchDraft && (
                <button
                  type="button"
                  onClick={() => setSearchDraft("")}
                  aria-label={t("adminWorkshopStaffSearchClear")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
            {searchError && (
              <p className={`${fieldError} mt-1`} role="alert">
                {t("adminWorkshopStaffSearchMaxLength")}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-muted">
              {t("adminWorkshopStaffSelectedCount")
                .replace("{count}", String(selected.size))
                .replace("{max}", String(MAX_STAFF_BATCH_SIZE))}
            </span>
            {atCap && (
              <span className="text-amber-600 dark:text-amber-400">
                {t("adminWorkshopStaffCapReached")}
              </span>
            )}
          </div>

          {selected.size > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label="Selected staff">
              {Array.from(selected.values()).map((staff) => (
                <li
                  key={staff.userId}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 py-1 text-xs font-medium"
                >
                  <span>{staff.fullName}</span>
                  <button
                    type="button"
                    onClick={() => removeSelected(staff.userId)}
                    aria-label={t("adminWorkshopStaffRemoveSelected").replace(
                      "{name}",
                      staff.fullName,
                    )}
                    disabled={submitting}
                    className="rounded-full text-muted hover:text-ink"
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {submitError && (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
            >
              <p>{submitError}</p>
              {validationErrors.length > 0 && (
                <ul className="list-disc space-y-0.5 pl-5 text-xs">
                  {validationErrors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              )}
              {conflict && (
                <button
                  type="button"
                  className={`${btnSecondary} gap-1.5 text-xs`}
                  disabled={loading}
                  onClick={() => {
                    setConflict(false);
                    setSubmitError(null);
                    void loadAvailable({
                      q: searchQuery,
                      cursor: null,
                      append: false,
                    });
                    onEligibilityChanged?.();
                  }}
                >
                  <RefreshCw size={14} aria-hidden="true" />
                  {t("adminWorkshopStaffRefreshList")}
                </button>
              )}
            </div>
          )}

          {listError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
            >
              <p>{listError}</p>
              <button
                type="button"
                className={`${btnSecondary} gap-1.5 text-xs`}
                onClick={() =>
                  void loadAvailable({
                    q: searchQuery,
                    cursor: null,
                    append: false,
                  })
                }
              >
                <RefreshCw size={14} aria-hidden="true" />
                {t("retry")}
              </button>
            </div>
          )}

          {loading ? (
            <p className="py-8 text-center text-sm text-muted" role="status">
              {t("adminWorkshopStaffLoading")}
            </p>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-muted">
              <p>
                {searchQuery
                  ? t("adminWorkshopStaffNoMatch")
                  : t("adminWorkshopStaffNoEligible")}
              </p>
              {searchQuery && (
                <button
                  type="button"
                  className={`${btnSecondary} mt-3`}
                  onClick={() => setSearchDraft("")}
                >
                  {t("adminWorkshopStaffSearchClear")}
                </button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-line rounded-xl border border-line">
              {items.map((staff) => {
                const isChecked = selected.has(staff.userId);
                const disabled = submitting || (!isChecked && atCap);
                return (
                  <li key={staff.userId}>
                    <label
                      className={`flex cursor-pointer items-center gap-3 p-3 transition-colors hover:bg-canvas/60 ${
                        disabled ? "cursor-not-allowed opacity-60" : ""
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={disabled}
                        onChange={() => toggleStaff(staff)}
                        className="size-4 shrink-0 rounded border-line accent-brand"
                      />
                      <Avatar
                        name={staff.fullName}
                        avatarUrl={
                          staff.avatarUrl && isSafeHttpUrl(staff.avatarUrl)
                            ? staff.avatarUrl
                            : null
                        }
                        className="size-9 shrink-0 rounded-full border border-line"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {staff.fullName}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {staff.email}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-line bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted">
                        {staff.activeAssignmentsCount === 1
                          ? t("adminWorkshopStaffActiveCountOne")
                          : t("adminWorkshopStaffActiveCount").replace(
                              "{count}",
                              String(staff.activeAssignmentsCount),
                            )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}

          {hasMore && !loading && (
            <div className="text-center">
              <button
                type="button"
                className={btnSecondary}
                disabled={loadingMore || submitting}
                onClick={() =>
                  void loadAvailable({
                    q: searchQuery,
                    cursor: nextCursor,
                    append: true,
                  })
                }
              >
                {loadingMore
                  ? t("adminWorkshopStaffLoading")
                  : t("adminWorkshopStaffLoadMore")}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 border-t border-line px-6 py-4">
          <button
            type="button"
            className={btnSecondary}
            disabled={submitting}
            onClick={resetAndClose}
          >
            {t("cancel")}
          </button>
          <button
            type="submit"
            className={`${btn} gap-2 disabled:cursor-not-allowed! disabled:opacity-60`}
            disabled={submitting || selected.size === 0}
          >
            <UserPlus size={16} aria-hidden="true" />
            {submitting
              ? t("adminWorkshopStaffAssignSubmitting")
              : t("adminWorkshopStaffAssignConfirm")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
