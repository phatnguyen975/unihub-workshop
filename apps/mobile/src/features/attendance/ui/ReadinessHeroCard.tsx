import { StyleSheet, Text, View } from "react-native";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  ShieldAlert,
} from "lucide-react-native";
import { useI18n } from "@/shared/i18n";
import { spacing, typography, useTheme } from "@/shared/theme";
import { Button, Card, StatusBadge } from "@/shared/ui";
import { formatPublicKeyErrorMessage } from "../model/publicKeyErrorMapper";
import type { OfflineReadinessEvaluation } from "../model/readiness";

export interface ReadinessHeroCardProps {
  readonly readiness: OfflineReadinessEvaluation;
  readonly isOnline: boolean;
  readonly preparing: boolean;
  readonly onPrepare: () => void;
  readonly onStartScan?: () => void;
}

function formatTimestamp(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function ReadinessHeroCard({
  readiness,
  isOnline,
  preparing,
  onPrepare,
  onStartScan,
}: ReadinessHeroCardProps) {
  const { colors } = useTheme();
  const { locale, t } = useI18n();

  if (readiness.status === "completed-readonly") {
    return (
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <CheckCircle2 size={20} color={colors.muted} />
          <Text style={[styles.title, { color: colors.ink }]}>
            {t("attendance.prep.completedTitle")}
          </Text>
        </View>
        <Text style={[styles.body, { color: colors.muted }]}>
          {t("attendance.prep.completedBody")}
        </Text>
      </Card>
    );
  }

  const isReady = readiness.status === "ready";
  const isFailed = readiness.status === "failed";
  const isStale = readiness.status === "stale";

  const titleKey = isReady
    ? "attendance.prep.readyTitle"
    : isFailed
      ? "attendance.prep.failedTitle"
      : isStale
        ? "attendance.prep.staleTitle"
        : "attendance.prep.needsPrepTitle";

  const bodyKey = isReady
    ? "attendance.prep.readyBody"
    : isStale
      ? "attendance.prep.staleBody"
      : "attendance.prep.needsPrepBody";

  const failureStepsKey =
    readiness.lastFailure?.failedSteps.length === 2
      ? "attendance.prep.failedStepBoth"
      : readiness.lastFailure?.failedSteps[0] === "public-key"
        ? "attendance.prep.failedStepKey"
        : "attendance.prep.failedStepWorkshop";

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        {isReady ? (
          <CheckCircle2 size={20} color={colors.success} />
        ) : isFailed ? (
          <ShieldAlert size={20} color={colors.danger} />
        ) : (
          <AlertTriangle size={20} color={colors.warning} />
        )}
        <Text style={[styles.title, { color: colors.ink }]}>{t(titleKey)}</Text>
        <StatusBadge
          label={isOnline ? t("common.online") : t("common.offline")}
          tone={isOnline ? "success" : "warning"}
        />
      </View>

      {isFailed && readiness.lastFailure ? (
        <View style={styles.metaBlock}>
          <Text style={[styles.body, { color: colors.danger }]}>
            {formatPublicKeyErrorMessage(
              {
                messageKey: readiness.lastFailure.messageKey,
                canRetry: true,
                ...(readiness.lastFailure.retryAfterSeconds !== undefined
                  ? {
                      retryAfterSeconds:
                        readiness.lastFailure.retryAfterSeconds,
                    }
                  : {}),
              },
              t,
            )}
          </Text>
          <Text style={[styles.metaText, { color: colors.muted }]}>
            {t(failureStepsKey)}
          </Text>
          {readiness.hasRetainedCache ? (
            <Text style={[styles.metaText, { color: colors.muted }]}>
              {t("attendance.prep.retainedCacheNotice")}
            </Text>
          ) : null}
        </View>
      ) : (
        <Text style={[styles.body, { color: colors.muted }]}>{t(bodyKey)}</Text>
      )}

      {!isReady && !isFailed ? (
        <View style={styles.metaBlock}>
          {readiness.missingKey ? (
            <Text style={[styles.metaText, { color: colors.warning }]}>
              {t("attendance.prep.missingKey")}
            </Text>
          ) : null}
          {readiness.missingWorkshop ? (
            <Text style={[styles.metaText, { color: colors.warning }]}>
              {t("attendance.prep.missingWorkshop")}
            </Text>
          ) : null}
        </View>
      ) : null}

      {readiness.keyFingerprint || readiness.workshopSyncedAt ? (
        <View
          style={[
            styles.detailsBox,
            { backgroundColor: colors.canvas, borderColor: colors.line },
          ]}
        >
          {readiness.keyFingerprint ? (
            <View style={styles.detailRow}>
              <KeyRound size={14} color={colors.muted} />
              <Text style={[styles.metaText, { color: colors.muted }]}>
                {t("attendance.prep.keyFingerprint")}:{" "}
                <Text style={{ color: colors.ink }}>
                  {readiness.keyFingerprint}
                </Text>
              </Text>
            </View>
          ) : null}
          {readiness.keyFetchedAt ? (
            <Text style={[styles.metaText, { color: colors.muted }]}>
              {t("attendance.prep.keyFetchedAt")}:{" "}
              {formatTimestamp(readiness.keyFetchedAt, locale)}
            </Text>
          ) : null}
          {readiness.workshopSyncedAt ? (
            <Text style={[styles.metaText, { color: colors.muted }]}>
              {t("attendance.prep.workshopSyncedAt")}:{" "}
              {formatTimestamp(readiness.workshopSyncedAt, locale)}
            </Text>
          ) : null}
        </View>
      ) : null}

      <View style={styles.actions}>
        {isReady ? (
          <>
            <Button
              label={t("attendance.prep.ctaStartScan")}
              disabled={!onStartScan}
              onPress={() => onStartScan?.()}
            />
            {!onStartScan ? (
              <Text style={[styles.helperText, { color: colors.muted }]}>
                {t("attendance.prep.scanComingSoon")}
              </Text>
            ) : null}
            <Button
              label={t("attendance.prep.ctaRefresh")}
              variant="secondary"
              loading={preparing}
              disabled={!isOnline}
              onPress={onPrepare}
            />
            {!isOnline ? (
              <Text style={[styles.helperText, { color: colors.warning }]}>
                {t("attendance.prep.offlineDisabledNotice")}
              </Text>
            ) : null}
          </>
        ) : (
          <>
            {isStale && onStartScan ? (
              <Button
                label={t("attendance.prep.ctaStartScan")}
                onPress={onStartScan}
              />
            ) : null}
            <Button
              label={
                isFailed
                  ? t("attendance.prep.ctaRetry")
                  : t("attendance.prep.ctaPrepare")
              }
              variant={isStale && onStartScan ? "secondary" : "primary"}
              loading={preparing}
              disabled={!isOnline}
              onPress={onPrepare}
            />
            {!isOnline ? (
              <Text style={[styles.helperText, { color: colors.warning }]}>
                {t("attendance.prep.offlineDisabledNotice")}
              </Text>
            ) : null}
          </>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  title: {
    ...typography.sectionTitle,
    flex: 1,
  },
  body: {
    ...typography.meta,
  },
  metaBlock: {
    gap: spacing.xs,
  },
  detailsBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  metaText: {
    ...typography.caption,
    fontVariant: ["tabular-nums"],
  },
  helperText: {
    ...typography.caption,
    textAlign: "center",
  },
  actions: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
});
