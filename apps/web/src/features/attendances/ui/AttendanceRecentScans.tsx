import { Link } from "react-router";
import { ClipboardList, UserCheck } from "lucide-react";
import { formatDateTime } from "@/shared/lib/format";
import { useLocale } from "@/shared/ui/useLocale";
import {
  shortRegistrationId,
  type AttendanceRecentScan,
} from "../model/attendance";

export interface AttendanceRecentScansProps {
  workshopId: string;
  recentScans: AttendanceRecentScan[];
  checkedInCount: number;
}

export function AttendanceRecentScans({
  workshopId,
  recentScans,
  checkedInCount,
}: AttendanceRecentScansProps) {
  const { t, locale } = useLocale();
  const hasMoreThanPreview = checkedInCount > recentScans.length;

  return (
    <section className="space-y-3" aria-labelledby="recent-scans-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="recent-scans-heading" className="text-lg font-bold text-ink">
          {t("attendanceRecentTitle")}
        </h2>
        {hasMoreThanPreview && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
            <span>{t("attendanceRecentLimitCaption")}</span>
            <Link
              to={`/organizer/workshops/${workshopId}/registrations`}
              className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
            >
              <ClipboardList size={14} aria-hidden="true" />
              {t("attendanceViewRoster")}
            </Link>
          </div>
        )}
      </div>

      {recentScans.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center">
          <UserCheck
            size={28}
            className="mx-auto text-muted"
            aria-hidden="true"
          />
          <h3 className="mt-3 text-base font-semibold text-ink">
            {t("attendanceEmptyTitle")}
          </h3>
          <p className="mt-1 text-sm text-muted">{t("attendanceEmptyText")}</p>
        </div>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs font-semibold text-muted">
                  <th scope="col" className="px-4 py-3">
                    {t("attendanceColStudent")}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t("attendanceColCheckedInAt")}
                  </th>
                  <th scope="col" className="px-4 py-3">
                    {t("attendanceColSyncedAt")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recentScans.map((scan) => (
                  <tr key={scan.id} className="hover:bg-canvas/50">
                    <td className="px-4 py-3">
                      {scan.student ? (
                        <div>
                          <p className="font-semibold text-ink">
                            {scan.student.fullName}
                          </p>
                          <p className="text-xs text-muted">
                            {[scan.student.studentNumber, scan.student.email]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                      ) : (
                        <p className="font-mono text-xs text-muted">
                          {t("attendanceRegistrationFallback").replace(
                            "{id}",
                            shortRegistrationId(scan.registrationId),
                          )}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-ink">
                      {formatDateTime(scan.checkedInAt, locale)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-muted">
                      {formatDateTime(scan.createdAt, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-3 md:hidden">
            {recentScans.map((scan) => (
              <li
                key={scan.id}
                className="rounded-2xl border border-line bg-surface p-4 text-sm"
              >
                {scan.student ? (
                  <div>
                    <p className="font-semibold text-ink">
                      {scan.student.fullName}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {[scan.student.studentNumber, scan.student.email]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                ) : (
                  <p className="font-mono text-xs text-muted">
                    {t("attendanceRegistrationFallback").replace(
                      "{id}",
                      shortRegistrationId(scan.registrationId),
                    )}
                  </p>
                )}
                <dl className="mt-3 grid grid-cols-1 gap-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted">
                      {t("attendanceColCheckedInAt")}
                    </dt>
                    <dd className="font-medium tabular-nums text-ink">
                      {formatDateTime(scan.checkedInAt, locale)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-muted">{t("attendanceColSyncedAt")}</dt>
                    <dd className="tabular-nums text-muted">
                      {formatDateTime(scan.createdAt, locale)}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
