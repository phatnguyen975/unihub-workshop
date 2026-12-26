import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  XCircle,
} from "lucide-react-native";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import { Button, Card, StatusBadge, type StatusBadgeTone } from "@/shared/ui";
import { matchesQueueFilter } from "../model/attendanceSyncChunker";
import {
  formatAttendanceSyncErrorMessage,
  type MappedAttendanceSyncError,
} from "../model/attendanceSyncErrorMapper";
import type {
  AttendanceSyncBatchResult,
  AttendanceSyncSummaryCounts,
  QueueFilter,
} from "../model/attendanceSyncTypes";
import type {
  SyncQueueRecord,
  SyncQueueStatus,
} from "../model/ticketCaptureTypes";

export interface AttendanceQueuePanelProps {
  readonly entries: readonly SyncQueueRecord[];
  readonly counts: AttendanceSyncSummaryCounts;
  readonly isOnline: boolean;
  readonly loading: boolean;
  readonly syncing: boolean;
  readonly progress: { readonly done: number; readonly total: number } | null;
  readonly lastResult: AttendanceSyncBatchResult | null;
  readonly syncError: MappedAttendanceSyncError | null;
  readonly onSyncNow: () => void;
  readonly onBackToWorkshops?: () => void;
}

const FILTER_OPTIONS: readonly {
  readonly id: QueueFilter;
  readonly labelKey: TranslationKey;
}[] = [
  { id: "all", labelKey: "attendance.sync.filter.all" },
  { id: "pending", labelKey: "attendance.sync.filter.pending" },
  { id: "synced", labelKey: "attendance.sync.filter.synced" },
  { id: "issues", labelKey: "attendance.sync.filter.issues" },
];

function statusTone(status: SyncQueueStatus): StatusBadgeTone {
  switch (status) {
    case "SUCCESS":
      return "success";
    case "PENDING":
    case "ALREADY_USED":
      return "warning";
    case "INVALID_TICKET":
    case "FAILED":
      return "danger";
  }
}

function statusLabelKey(status: SyncQueueStatus): TranslationKey {
  switch (status) {
    case "PENDING":
      return "attendance.sync.status.PENDING";
    case "SUCCESS":
      return "attendance.sync.status.SUCCESS";
    case "ALREADY_USED":
      return "attendance.sync.status.ALREADY_USED";
    case "INVALID_TICKET":
      return "attendance.sync.status.INVALID_TICKET";
    case "FAILED":
      return "attendance.sync.status.FAILED";
  }
}

function formatScanTime(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    month: "short",
    day: "2-digit",
  }).format(date);
}

function shortRegistrationId(id: string): string {
  return id.length > 8 ? id.slice(0, 8).toUpperCase() : id.toUpperCase();
}

export function AttendanceQueuePanel({
  entries,
  counts,
  isOnline,
  loading,
  syncing,
  progress,
  lastResult,
  syncError,
  onSyncNow,
  onBackToWorkshops,
}: AttendanceQueuePanelProps) {
  const { colors } = useTheme();
  const { locale, t } = useI18n();
  const [filter, setFilter] = useState<QueueFilter>("all");

  const visibleEntries = useMemo(
    () =>
      entries.filter((entry) => matchesQueueFilter(entry.syncStatus, filter)),
    [entries, filter],
  );

  const hasRetryable = counts.pendingSync > 0;
  const ctaLabel =
    counts.failed > 0 && counts.pending === 0
      ? t("attendance.sync.ctaRetryFailed")
      : t("attendance.sync.ctaSyncNow");

  const renderStatusIcon = (status: SyncQueueStatus) => {
    const color =
      status === "SUCCESS"
        ? colors.success
        : status === "PENDING" || status === "ALREADY_USED"
          ? colors.warning
          : colors.danger;
    switch (status) {
      case "SUCCESS":
        return <CheckCircle2 size={18} color={color} />;
      case "PENDING":
        return <Clock size={18} color={color} />;
      case "ALREADY_USED":
        return <AlertTriangle size={18} color={color} />;
      case "INVALID_TICKET":
        return <XCircle size={18} color={color} />;
      case "FAILED":
        return <AlertCircle size={18} color={color} />;
    }
  };

  return (
    <View style={styles.container}>
      <Card style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <View style={styles.metricCell}>
            <Text style={[styles.metricValue, { color: colors.warning }]}>
              {counts.pending}
            </Text>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>
              {t("attendance.sync.summaryPending")}
            </Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.line }]} />
          <View style={styles.metricCell}>
            <Text style={[styles.metricValue, { color: colors.success }]}>
              {counts.synced}
            </Text>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>
              {t("attendance.sync.summarySynced")}
            </Text>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.line }]} />
          <View style={styles.metricCell}>
            <Text style={[styles.metricValue, { color: colors.danger }]}>
              {counts.issues}
            </Text>
            <Text style={[styles.metricLabel, { color: colors.muted }]}>
              {t("attendance.sync.summaryIssues")}
            </Text>
          </View>
        </View>

        <Button
          label={
            syncing && progress
              ? t("attendance.sync.syncingProgress")
                  .replace("{{done}}", String(progress.done))
                  .replace("{{total}}", String(progress.total))
              : ctaLabel
          }
          loading={syncing}
          disabled={!isOnline || syncing || !hasRetryable}
          onPress={onSyncNow}
          accessibilityLabel={ctaLabel}
        />

        {!isOnline ? (
          <Text style={[styles.helperText, { color: colors.muted }]}>
            {t("attendance.sync.offlineHelper")}
          </Text>
        ) : null}
      </Card>

      {syncError ? (
        <Card
          style={[
            styles.noticeCard,
            {
              backgroundColor: colors.dangerSurface,
              borderColor: colors.danger,
            },
          ]}
        >
          <Text style={[styles.noticeText, { color: colors.danger }]}>
            {formatAttendanceSyncErrorMessage(syncError, t)}
          </Text>
          {!syncError.canRetry &&
          onBackToWorkshops &&
          (syncError.kind === "forbidden" ||
            syncError.kind === "not-found" ||
            syncError.kind === "workshop-ineligible") ? (
            <Button
              label={t("workshops.workspace.backToList")}
              variant="secondary"
              onPress={onBackToWorkshops}
            />
          ) : null}
        </Card>
      ) : null}

      {lastResult && !syncError ? (
        <Card
          style={[
            styles.noticeCard,
            {
              backgroundColor:
                lastResult.alreadyUsed > 0 ||
                lastResult.invalidTicket > 0 ||
                lastResult.failed > 0
                  ? colors.warningSurface
                  : colors.successSurface,
              borderColor:
                lastResult.alreadyUsed > 0 ||
                lastResult.invalidTicket > 0 ||
                lastResult.failed > 0
                  ? colors.warning
                  : colors.success,
            },
          ]}
        >
          <Text
            style={[
              styles.noticeText,
              {
                color:
                  lastResult.alreadyUsed > 0 ||
                  lastResult.invalidTicket > 0 ||
                  lastResult.failed > 0
                    ? colors.warning
                    : colors.success,
              },
            ]}
          >
            {lastResult.alreadyUsed > 0 ||
            lastResult.invalidTicket > 0 ||
            lastResult.failed > 0
              ? t("attendance.sync.resultBanner")
                  .replace("{{synced}}", String(lastResult.succeeded))
                  .replace(
                    "{{issues}}",
                    String(
                      lastResult.alreadyUsed +
                        lastResult.invalidTicket +
                        lastResult.failed,
                    ),
                  )
              : t("attendance.sync.resultAllSynced").replace(
                  "{{synced}}",
                  String(lastResult.succeeded),
                )}
          </Text>
        </Card>
      ) : null}

      <View style={styles.filterRow}>
        {FILTER_OPTIONS.map((option) => {
          const selected = filter === option.id;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setFilter(option.id)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: selected ? colors.tint : colors.surface,
                  borderColor: selected ? colors.brand : colors.line,
                },
              ]}
            >
              <Text
                style={[
                  styles.filterChipText,
                  { color: selected ? colors.brand : colors.muted },
                ]}
              >
                {t(option.labelKey)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <Card style={styles.emptyCard}>
          <RefreshCw size={20} color={colors.muted} />
          <Text style={[styles.emptyBody, { color: colors.muted }]}>
            {t("common.loading")}
          </Text>
        </Card>
      ) : entries.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: colors.ink }]}>
            {t("attendance.sync.emptyTitle")}
          </Text>
          <Text style={[styles.emptyBody, { color: colors.muted }]}>
            {t("attendance.sync.emptyBody")}
          </Text>
        </Card>
      ) : visibleEntries.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={[styles.emptyTitle, { color: colors.ink }]}>
            {t("attendance.sync.emptyFilteredTitle")}
          </Text>
          <Button
            label={t("attendance.sync.emptyFilteredReset")}
            variant="secondary"
            onPress={() => setFilter("all")}
          />
        </Card>
      ) : (
        <View style={styles.list}>
          {visibleEntries.map((entry) => (
            <Card key={entry.syncId} style={styles.rowCard}>
              <View style={styles.rowLeft}>
                {renderStatusIcon(entry.syncStatus)}
                <View style={styles.rowMeta}>
                  <Text style={[styles.rowTitle, { color: colors.ink }]}>
                    {t("attendance.sync.ticketLabel").replace(
                      "{{shortId}}",
                      shortRegistrationId(entry.registrationId),
                    )}
                  </Text>
                  <Text style={[styles.rowTime, { color: colors.muted }]}>
                    {formatScanTime(entry.scannedAt, locale)}
                  </Text>
                </View>
              </View>
              <StatusBadge
                label={t(statusLabelKey(entry.syncStatus))}
                tone={statusTone(entry.syncStatus)}
              />
            </Card>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  summaryCard: {
    gap: spacing.md,
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  metricCell: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  metricValue: {
    ...typography.title,
    fontVariant: ["tabular-nums"],
  },
  metricLabel: {
    ...typography.caption,
  },
  divider: {
    width: 1,
    height: 36,
  },
  helperText: {
    ...typography.caption,
    textAlign: "center",
  },
  noticeCard: {
    gap: spacing.sm,
  },
  noticeText: {
    ...typography.meta,
    fontWeight: "600",
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  filterChip: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  filterChipText: {
    ...typography.caption,
    fontWeight: "600",
  },
  list: {
    gap: spacing.sm,
  },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  rowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1,
  },
  rowMeta: {
    gap: 2,
    flex: 1,
  },
  rowTitle: {
    ...typography.bodyStrong,
    fontVariant: ["tabular-nums"],
  },
  rowTime: {
    ...typography.caption,
    fontVariant: ["tabular-nums"],
  },
  emptyCard: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xl,
  },
  emptyTitle: {
    ...typography.sectionTitle,
    textAlign: "center",
  },
  emptyBody: {
    ...typography.meta,
    textAlign: "center",
  },
});
