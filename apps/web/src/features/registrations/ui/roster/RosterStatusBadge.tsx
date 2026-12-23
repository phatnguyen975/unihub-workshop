import { useLocale } from "@/shared/ui/useLocale";
import type { RegistrationRosterStatus } from "../../model/roster";

const BADGE_CLASSES: Record<RegistrationRosterStatus, string> = {
  CONFIRMED:
    "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300",
  PENDING:
    "border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300",
  CANCELED:
    "border border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300",
  FAILED:
    "border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-300",
};

const LABEL_KEYS: Record<RegistrationRosterStatus, string> = {
  CONFIRMED: "rosterStatusConfirmed",
  PENDING: "rosterStatusPending",
  CANCELED: "rosterStatusCanceled",
  FAILED: "rosterStatusFailed",
};

export interface RosterStatusBadgeProps {
  status: RegistrationRosterStatus;
}

export function RosterStatusBadge({ status }: RosterStatusBadgeProps) {
  const { t } = useLocale();
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE_CLASSES[status]}`}
    >
      {t(LABEL_KEYS[status])}
    </span>
  );
}
