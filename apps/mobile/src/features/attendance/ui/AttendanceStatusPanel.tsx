import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  CheckCircle2,
  Clock,
  CloudOff,
  RefreshCw,
  Wifi,
} from "lucide-react-native";
import { useI18n } from "@/shared/i18n";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import { Button, Card, StatusBadge } from "@/shared/ui";
import {
  formatAttendanceMonitoringErrorMessage,
  type MappedAttendanceMonitoringError,
} from "../model/attendanceMonitoringErrorMapper";
import type {
  AttendanceDisplayMetrics,
  MonitoringConnectionState,
  RecentScan,
} from "../model/attendanceMonitoringTypes";

export interface AttendanceStatusPanelProps {
  readonly metrics: AttendanceDisplayMetrics | null;
  readonly recentScans: readonly RecentScan[];
  readonly pendingSyncCount: number;
  readonly isOnline: boolean;
  readonly connectionState: MonitoringConnectionState;
  readonly loading: boolean;
  readonly refreshing: boolean;
  readonly error: MappedAttendanceMonitoringError | null;
  readonly onRefresh: () => void;
  readonly onOpenQueue: () => void;
  readonly onBackToWorkshops: () => void;
}

function formatTime(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

function shortId(id: string): string {
  return id.slice(0, 8);
}

export function AttendanceStatusPanel({
  metrics,
  recentScans,
  pendingSyncCount,
  isOnline,
  connectionState,
  loading,
  refreshing,
  error,
  onRefresh,
  onOpenQueue,
  onBackToWorkshops,
}: AttendanceStatusPanelProps) {
  const { colors } = useTheme();
  const { locale, t } = useI18n();

  const connectionBadge = (() => {
    if (!isOnline || connectionState === "offline") {
      return {
        label: t("attendance.monitoring.offlineBadge"),
        tone: "warning" as const,
      };
    }
    if (connectionState === "connected") {
      return {
        label: t("attendance.monitoring.liveBadge"),
        tone: "success" as const,
      };
    }
    if (
      connectionState === "connecting" ||
      connectionState === "reconnecting"
    ) {
      return {
        label: t("attendance.monitoring.reconnectingBadge"),
        tone: "warning" as const,
      };
    }
    return null;
  })();

  const isBlockingAccessError =
    error !== null &&
    (error.kind === "forbidden" ||
      error.kind === "not-found" ||
      error.kind === "bad-request" ||
      error.kind === "session-expired");

  return (
    <View style={styles.container}>
      <View style={styles.statusStrip}>
        <View style={styles.statusMeta}>
          {connectionBadge ? (
            <StatusBadge
              label={connectionBadge.label}
              tone={connectionBadge.tone}
            />
          ) : (
            <Wifi size={16} color={colors.muted} />
          )}
          {metrics?.lastSyncedAt ? (
            <Text style={[styles.metaText, { color: colors.muted }]}>
              {t("attendance.monitoring.updatedAt").replace(
                "{{time}}",
                formatTime(metrics.lastSyncedAt, locale),
              )}
            </Text>
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            refreshing
              ? t("attendance.monitoring.refreshing")
              : t("attendance.monitoring.refresh")
          }
          accessibilityState={{ disabled: !isOnline || refreshing }}
          disabled={!isOnline || refreshing}
          onPress={onRefresh}
          style={({ pressed }) => [
            styles.refreshBtn,
            {
              backgroundColor: colors.surface,
              borderColor: colors.line,
              opacity: !isOnline || refreshing ? 0.5 : pressed ? 0.8 : 1,
            },
          ]}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={colors.brand} />
          ) : (
            <RefreshCw size={15} color={colors.brand} />
          )}
          <Text style={[styles.refreshLabel, { color: colors.brand }]}>
            {refreshing
              ? t("attendance.monitoring.refreshing")
              : t("attendance.monitoring.refresh")}
          </Text>
        </Pressable>
      </View>

      {!isOnline ? (
        <View
          style={[
            styles.noticeBanner,
            {
              backgroundColor: colors.warningSurface,
              borderColor: colors.warning,
            },
          ]}
        >
          <CloudOff size={16} color={colors.warning} />
          <Text style={[styles.noticeText, { color: colors.warning }]}>
            {metrics
              ? t("attendance.monitoring.offlineBanner")
              : t("attendance.monitoring.offlineNoCache")}
          </Text>
        </View>
      ) : null}

      {error ? (
        <Card
          style={[
            styles.errorCard,
            {
              backgroundColor: colors.dangerSurface,
              borderColor: colors.danger,
            },
          ]}
        >
          <Text style={[styles.errorText, { color: colors.danger }]}>
            {formatAttendanceMonitoringErrorMessage(error, t)}
          </Text>
          <Button
            label={
              isBlockingAccessError
                ? t("workshops.workspace.backToList")
                : t("common.retry")
            }
            variant="secondary"
            onPress={isBlockingAccessError ? onBackToWorkshops : onRefresh}
          />
        </Card>
      ) : null}

      <View style={styles.kpiRow}>
        <Card style={styles.kpiCard}>
          <View style={styles.kpiHeader}>
            <CheckCircle2 size={16} color={colors.success} />
            <Text style={[styles.kpiTitle, { color: colors.muted }]}>
              {t("attendance.monitoring.serverConfirmed")}
            </Text>
          </View>

          {loading && !metrics ? (
            <View style={styles.kpiLoading}>
              <ActivityIndicator color={colors.brand} />
            </View>
          ) : metrics ? (
            <>
              <Text style={[styles.kpiValue, { color: colors.ink }]}>
                {metrics.checkedInCount}
              </Text>
              {metrics.confirmedCount !== null &&
              metrics.checkInPercentage !== null ? (
                <Text style={[styles.kpiMeta, { color: colors.success }]}>
                  {t("attendance.monitoring.percentage").replace(
                    "{{value}}",
                    String(metrics.checkInPercentage),
                  )}
                </Text>
              ) : null}
              <Text style={[styles.kpiSub, { color: colors.muted }]}>
                {metrics.confirmedCount !== null
                  ? t("attendance.monitoring.confirmedRatio").replace(
                      "{{confirmed}}",
                      String(metrics.confirmedCount),
                    )
                  : t("attendance.monitoring.capacityRatio").replace(
                      "{{capacity}}",
                      String(metrics.capacity),
                    )}
              </Text>
              {metrics.isLiveOverride ? (
                <Text style={[styles.liveHint, { color: colors.brand }]}>
                  {t("attendance.monitoring.liveOverrideHint")}
                </Text>
              ) : null}
            </>
          ) : (
            <Text style={[styles.kpiEmpty, { color: colors.muted }]}>—</Text>
          )}
        </Card>

        <Card style={styles.kpiCard}>
          <View style={styles.kpiHeader}>
            <Clock
              size={16}
              color={pendingSyncCount > 0 ? colors.warning : colors.muted}
            />
            <Text style={[styles.kpiTitle, { color: colors.muted }]}>
              {t("attendance.monitoring.localPending")}
            </Text>
          </View>
          <Text
            style={[
              styles.kpiValue,
              { color: pendingSyncCount > 0 ? colors.warning : colors.ink },
            ]}
          >
            {pendingSyncCount}
          </Text>
          <Text style={[styles.kpiSub, { color: colors.muted }]}>
            {t("attendance.monitoring.localPendingDisclaimer")}
          </Text>
          {pendingSyncCount > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("attendance.monitoring.viewQueue")}
              onPress={onOpenQueue}
              style={styles.queueLinkBtn}
            >
              <Text style={[styles.queueLinkLabel, { color: colors.brand }]}>
                {t("attendance.monitoring.viewQueue")}
              </Text>
            </Pressable>
          ) : null}
        </Card>
      </View>

      <Card style={styles.recentCard}>
        <Text style={[styles.sectionTitle, { color: colors.ink }]}>
          {t("attendance.monitoring.recentTitle")}
        </Text>
        {recentScans.length === 0 ? (
          <Text style={[styles.metaText, { color: colors.muted }]}>
            {t("attendance.monitoring.recentEmpty")}
          </Text>
        ) : (
          recentScans.map((scan, index) => {
            const primaryLabel = scan.student?.fullName
              ? scan.student.fullName
              : t("attendance.monitoring.ticketFallback").replace(
                  "{{shortId}}",
                  shortId(scan.registrationId),
                );
            return (
              <View
                key={scan.id}
                style={[
                  styles.scanRow,
                  index > 0
                    ? {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: colors.line,
                      }
                    : null,
                ]}
              >
                <View style={styles.scanIdentity}>
                  <Text
                    numberOfLines={1}
                    style={[styles.scanName, { color: colors.ink }]}
                  >
                    {primaryLabel}
                  </Text>
                  {scan.student?.studentNumber ? (
                    <Text style={[styles.scanSub, { color: colors.muted }]}>
                      {scan.student.studentNumber}
                    </Text>
                  ) : null}
                </View>
                <Text style={[styles.scanTime, { color: colors.muted }]}>
                  {formatTime(scan.checkedInAt, locale)}
                </Text>
              </View>
            );
          })
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  statusStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  statusMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flex: 1,
    flexWrap: "wrap",
  },
  metaText: {
    ...typography.caption,
    fontVariant: ["tabular-nums"],
  },
  refreshBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
  },
  refreshLabel: {
    ...typography.caption,
    fontWeight: "600",
  },
  noticeBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.control,
    borderWidth: 1,
  },
  noticeText: {
    ...typography.caption,
    fontWeight: "600",
    flex: 1,
  },
  errorCard: {
    gap: spacing.sm,
  },
  errorText: {
    ...typography.meta,
  },
  kpiRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  kpiCard: {
    flex: 1,
    gap: spacing.xs,
  },
  kpiHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  kpiTitle: {
    ...typography.caption,
    fontWeight: "600",
    flex: 1,
  },
  kpiLoading: {
    paddingVertical: spacing.md,
    alignItems: "flex-start",
  },
  kpiValue: {
    ...typography.display,
    fontVariant: ["tabular-nums"],
  },
  kpiEmpty: {
    ...typography.display,
  },
  kpiMeta: {
    ...typography.caption,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  kpiSub: {
    ...typography.caption,
    fontVariant: ["tabular-nums"],
  },
  liveHint: {
    ...typography.caption,
    marginTop: 2,
  },
  queueLinkBtn: {
    minHeight: 44,
    justifyContent: "center",
    alignSelf: "flex-start",
    marginTop: spacing.xs,
  },
  queueLinkLabel: {
    ...typography.caption,
    fontWeight: "700",
  },
  recentCard: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.sectionTitle,
  },
  scanRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  scanIdentity: {
    flex: 1,
    gap: 2,
  },
  scanName: {
    ...typography.bodyStrong,
  },
  scanSub: {
    ...typography.caption,
    fontVariant: ["tabular-nums"],
  },
  scanTime: {
    ...typography.caption,
    fontVariant: ["tabular-nums"],
  },
});
