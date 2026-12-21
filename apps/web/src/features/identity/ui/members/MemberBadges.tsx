import type { MemberRole } from "../../model/members";
import { useLocale } from "@/shared/ui/useLocale";

const roleBadgeStyles: Record<MemberRole, string> = {
  ORGANIZER:
    "bg-[#e0e7ff] text-[#3730a3] dark:bg-[#312e81] dark:text-[#c7d2fe]",
  STAFF: "bg-[#e0f2fe] text-[#075985] dark:bg-[#0c4a6e] dark:text-[#bae6fd]",
  STUDENT: "bg-[#f1f5f9] text-[#334155] dark:bg-[#1e293b] dark:text-[#cbd5e1]",
};

export function MemberRoleBadge({ role }: { role: MemberRole }) {
  const { t } = useLocale();
  const labelKey =
    role === "ORGANIZER"
      ? "roleOrganizer"
      : role === "STAFF"
        ? "roleStaff"
        : "roleStudent";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${roleBadgeStyles[role]}`}
    >
      {t(labelKey)}
    </span>
  );
}

export function MemberStatusBadge({ isActive }: { isActive: boolean }) {
  const { t } = useLocale();
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        isActive
          ? "bg-[#dcfce7] text-[#166534] dark:bg-[#14532d] dark:text-[#bbf7d0]"
          : "bg-[#fee2e2] text-[#991b1b] dark:bg-[#7f1d1d] dark:text-[#fecaca]"
      }`}
    >
      {t(isActive ? "membersStatusActive" : "membersStatusSuspended")}
    </span>
  );
}
