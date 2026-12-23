import { useLocale } from "@/shared/ui/useLocale";
import type { RegistrationRosterStatus } from "../../model/roster";

const BADGE_CLASSES: Record<RegistrationRosterStatus, string> = {
  CONFIRMED: "bg-ok-soft text-ok",
  PENDING: "bg-warn-soft text-warn",
  CANCELED: "bg-canvas text-muted border border-line",
  FAILED: "bg-bad-soft text-bad",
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
