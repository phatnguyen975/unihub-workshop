import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Haptics from "expo-haptics";
import { StatusBar } from "expo-status-bar";
import { ChevronLeft, MonitorSmartphone } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/shared/i18n";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import { ApiError } from "@/shared/transport";
import { Button, Card, StatusBadge } from "@/shared/ui";
import { mapAccountError } from "../model/accountErrorMapper";
import type {
  ActiveSession,
  ListSessionsParams,
  SessionsPage,
} from "../model/accountTypes";
import { ConfirmActionModal } from "../ui/ConfirmActionModal";
import { InlineNotice } from "../ui/InlineNotice";

export interface ActiveSessionsScreenProps {
  readonly isOnline: boolean;
  readonly onListSessions: (
    params?: ListSessionsParams,
  ) => Promise<SessionsPage>;
  readonly onRevokeSession: (sessionId: string) => Promise<void>;
  readonly onRevokeOtherSessions: () => Promise<void>;
  readonly onBack: () => void;
}

function formatTimestamp(iso: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ActiveSessionsScreen({
  isOnline,
  onListSessions,
  onRevokeSession,
  onRevokeOtherSessions,
  onBack,
}: ActiveSessionsScreenProps) {
  const { colors, mode } = useTheme();
  const { t, locale } = useI18n();
  const [sessions, setSessions] = useState<ActiveSession[]>([]);
  const [nextCursor, setNextCursor] = useState<string | undefined>();
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(isOnline);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [targetSession, setTargetSession] = useState<ActiveSession | null>(
    null,
  );
  const [showRevokeAllModal, setShowRevokeAllModal] = useState(false);
  const [notice, setNotice] = useState<{
    readonly tone: "success" | "danger" | "warning";
    readonly message: string;
  } | null>(null);

  const loadPage = useCallback(
    async (cursor?: string): Promise<void> => {
      try {
        let page: SessionsPage;
        try {
          page = await onListSessions({ size: 20, cursor });
        } catch (error) {
          if (cursor && error instanceof ApiError && error.status === 400) {
            page = await onListSessions({ size: 20 });
            setSessions([...page.items]);
            setNextCursor(page.cursor.nextCursor);
            setHasMore(page.cursor.hasMore);
            return;
          }
          throw error;
        }
        setSessions((prev) => {
          if (!cursor) {
            return [...page.items];
          }
          const seen = new Set(prev.map((item) => item.id));
          return [...prev, ...page.items.filter((item) => !seen.has(item.id))];
        });
        setNextCursor(page.cursor.nextCursor);
        setHasMore(page.cursor.hasMore);
      } catch (error) {
        const mapped = mapAccountError(error);
        const base = t(mapped.messageKey);
        const message = mapped.retryAfterSeconds
          ? `${base} ${t("account.error.retryAfter").replace(
              "{{seconds}}",
              String(mapped.retryAfterSeconds),
            )}`
          : base;
        setNotice({ tone: "danger", message });
      }
    },
    [onListSessions, t],
  );

  useEffect(() => {
    if (!isOnline) {
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      void loadPage().finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [isOnline, loadPage]);

  async function handleRefresh() {
    if (!isOnline) {
      return;
    }
    setRefreshing(true);
    setNotice(null);
    await loadPage();
    setRefreshing(false);
  }

  async function handleLoadMore() {
    if (!isOnline || !hasMore || !nextCursor || loadingMore) {
      return;
    }
    setLoadingMore(true);
    await loadPage(nextCursor);
    setLoadingMore(false);
  }

  async function handleConfirmRevokeOne() {
    if (!targetSession) {
      return;
    }
    const id = targetSession.id;
    setMutating(true);
    setNotice(null);
    try {
      await onRevokeSession(id);
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
      setSessions((prev) => prev.filter((item) => item.id !== id));
      setNotice({ tone: "success", message: t("account.sessions.revokedOne") });
    } catch (error) {
      const mapped = mapAccountError(error);
      if (mapped.isNotFound) {
        setSessions((prev) => prev.filter((item) => item.id !== id));
        setNotice({
          tone: "warning",
          message: t("account.sessions.alreadyRevoked"),
        });
      } else {
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Error,
        ).catch(() => undefined);
        const base = t(mapped.messageKey);
        const message = mapped.retryAfterSeconds
          ? `${base} ${t("account.error.retryAfter").replace(
              "{{seconds}}",
              String(mapped.retryAfterSeconds),
            )}`
          : base;
        setNotice({ tone: "danger", message });
      }
    } finally {
      setMutating(false);
      setTargetSession(null);
    }
  }

  async function handleConfirmRevokeAll() {
    setMutating(true);
    setNotice(null);
    try {
      await onRevokeOtherSessions();
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
      setSessions((prev) => prev.filter((item) => item.isCurrentSession));
      setHasMore(false);
      setNextCursor(undefined);
      setNotice({ tone: "success", message: t("account.sessions.revokedAll") });
    } catch (error) {
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => undefined);
      const mapped = mapAccountError(error);
      const base = t(mapped.messageKey);
      const message = mapped.retryAfterSeconds
        ? `${base} ${t("account.error.retryAfter").replace(
            "{{seconds}}",
            String(mapped.retryAfterSeconds),
          )}`
        : base;
      setNotice({ tone: "danger", message });
    } finally {
      setMutating(false);
      setShowRevokeAllModal(false);
    }
  }

  const hasRemoteSessions = sessions.some((item) => !item.isCurrentSession);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.close")}
          onPress={onBack}
          style={styles.backBtn}
        >
          <ChevronLeft size={24} color={colors.ink} />
        </Pressable>
        <Text style={[styles.title, { color: colors.ink }]}>
          {t("account.sessions.title")}
        </Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.brand} size="large" />
        </View>
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void handleRefresh()}
              enabled={isOnline}
              tintColor={colors.brand}
            />
          }
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <Text style={[styles.subtitle, { color: colors.muted }]}>
                {t("account.sessions.subtitle")}
              </Text>
              {!isOnline ? (
                <InlineNotice
                  tone="warning"
                  message={t("account.offlineNotice")}
                />
              ) : null}
              {notice ? (
                <InlineNotice tone={notice.tone} message={notice.message} />
              ) : null}
            </View>
          }
          renderItem={({ item }) => {
            const deviceLabel =
              item.deviceInfo ?? t("account.sessions.unknownDevice");
            return (
              <Card style={styles.sessionCard}>
                <View style={styles.sessionRow}>
                  <View
                    style={[styles.iconBox, { backgroundColor: colors.tint }]}
                  >
                    <MonitorSmartphone
                      size={18}
                      color={colors.brand}
                      strokeWidth={2}
                    />
                  </View>
                  <View style={styles.sessionInfo}>
                    <Text
                      numberOfLines={1}
                      style={[styles.deviceTitle, { color: colors.ink }]}
                    >
                      {deviceLabel}
                    </Text>
                    {item.ipAddress ? (
                      <Text
                        style={[styles.sessionMeta, { color: colors.muted }]}
                      >
                        {item.ipAddress}
                      </Text>
                    ) : null}
                    <Text style={[styles.sessionMeta, { color: colors.muted }]}>
                      {t("account.sessions.signedInAt").replace(
                        "{{time}}",
                        formatTimestamp(item.createdAt, locale),
                      )}
                    </Text>
                  </View>
                  {item.isCurrentSession ? (
                    <StatusBadge
                      label={t("account.sessions.currentBadge")}
                      tone="success"
                    />
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t(
                        "account.accessibility.revokeSession",
                      ).replace("{{device}}", deviceLabel)}
                      disabled={!isOnline || mutating}
                      onPress={() => setTargetSession(item)}
                      style={({ pressed }) => [
                        styles.revokeBtn,
                        {
                          borderColor: colors.danger,
                          backgroundColor: colors.dangerSurface,
                          opacity:
                            !isOnline || mutating ? 0.55 : pressed ? 0.8 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[styles.revokeText, { color: colors.danger }]}
                      >
                        {t("account.sessions.revoke")}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </Card>
            );
          }}
          ListFooterComponent={
            <View style={styles.footer}>
              {!hasRemoteSessions && isOnline ? (
                <Text style={[styles.emptyText, { color: colors.muted }]}>
                  {t("account.sessions.emptyOthers")}
                </Text>
              ) : null}
              {hasMore ? (
                <Button
                  label={t("account.sessions.loadMore")}
                  variant="secondary"
                  loading={loadingMore}
                  disabled={!isOnline}
                  onPress={() => void handleLoadMore()}
                />
              ) : null}
              {hasRemoteSessions ? (
                <Button
                  label={t("account.sessions.revokeAll")}
                  variant="danger"
                  disabled={!isOnline || mutating}
                  onPress={() => setShowRevokeAllModal(true)}
                />
              ) : null}
            </View>
          }
        />
      )}

      <ConfirmActionModal
        visible={targetSession !== null}
        title={t("account.sessions.revokeTitle")}
        body={t("account.sessions.revokeBody")}
        confirmLabel={t("account.sessions.revoke")}
        confirmVariant="danger"
        cancelLabel={t("common.cancel")}
        loading={mutating}
        onConfirm={() => void handleConfirmRevokeOne()}
        onCancel={() => setTargetSession(null)}
      />

      <ConfirmActionModal
        visible={showRevokeAllModal}
        title={t("account.sessions.revokeAllTitle")}
        body={t("account.sessions.revokeAllBody")}
        confirmLabel={t("account.sessions.revokeAll")}
        confirmVariant="danger"
        cancelLabel={t("common.cancel")}
        loading={mutating}
        onConfirm={() => void handleConfirmRevokeAll()}
        onCancel={() => setShowRevokeAllModal(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    ...typography.sectionTitle,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  listHeader: {
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  subtitle: {
    ...typography.meta,
  },
  sessionCard: {
    padding: spacing.md,
  },
  sessionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: radii.control,
    alignItems: "center",
    justifyContent: "center",
  },
  sessionInfo: {
    flex: 1,
    gap: 2,
  },
  deviceTitle: {
    ...typography.bodyStrong,
  },
  sessionMeta: {
    ...typography.caption,
    fontVariant: ["tabular-nums"],
  },
  revokeBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  revokeText: {
    ...typography.caption,
    fontWeight: "600",
  },
  footer: {
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  emptyText: {
    ...typography.meta,
    textAlign: "center",
    paddingVertical: spacing.md,
  },
});
