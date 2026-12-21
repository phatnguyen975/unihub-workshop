import { useLocale } from "@/shared/ui/useLocale";
import type { AdminWorkshopStatus } from "../../model/admin";

const toneMap: Record<AdminWorkshopStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  PUBLISHED:
    "bg-[#dcfce7] text-[#166534] dark:bg-[#14532d] dark:text-[#bbf7d0]",
  COMPLETED:
    "bg-[#e0e7ff] text-[#3730a3] dark:bg-[#312e81] dark:text-[#c7d2fe]",
  CANCELED: "bg-[#fee2e2] text-[#991b1b] dark:bg-[#7f1d1d] dark:text-[#fecaca]",
};

export function WorkshopStatusBadge({
  status,
}: {
  status: AdminWorkshopStatus;
}) {
  const { t } = useLocale();
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${toneMap[status]}`}
    >
      {t(`adminWorkshopsStatus${status}`)}
    </span>
  );
}
