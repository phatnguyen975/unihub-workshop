import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import { AlertTriangle, BellOff, CloudOff } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import { Button, Card } from "@/shared/ui";
import {
  formatNotificationErrorMessage,
  type MappedNotificationError,
} from "../model/notificationErrorMapper";
import { formatNotificationTimestamp } from "../model/notificationFormatter";
import type {
  NotificationFilter,
  NotificationItem,
} from "../model/notificationTypes";
import { NotificationFilterChips } from "../ui/NotificationFilterChips";
import { NotificationRow } from "../ui/NotificationRow";

export interface NotificationsInboxScreenProps {
  readonly items: readonly NotificationItem[];
  readonly unreadCount: number;
  readonly filter: NotificationFilter;
  readonly isOnline: boolean;
  readonly hasMore: boolean;
  readonly lastSyncedAt: string | null;
  readonly loading: boolean;
  readonly refreshing: boolean;
  readonly loadingMore: boolean;
  readonly markingAll: boolean;
  readonly error: MappedNotificationError | null;
  readonly noticeKey: TranslationKey | null;
  readonly onFilterChange: (next: NotificationFilter) => void;
  readonly onRefresh: () => void;
  readonly onLoadMore: () => void;
  readonly onMarkAllRead: () => void;
  readonly onItemPress: (
    item: NotificationItem,
    workshopId: string | null,
  ) => void;
  readonly onDismissNotice: () => void;
}

function triggerLightHaptic(): void {
  try {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Ignore haptic failures on unsupported devices or tests
  }
}

export function NotificationsInboxScreen({
  items,
  unreadCount,
  filter,
  isOnline,
  hasMore,
  lastSyncedAt,
  loading,
  refreshing,
  loadingMore,
  markingAll,
  error,
  noticeKey,
  onFilterChange,
  onRefresh,
  onLoadMore,
  onMarkAllRead,
  onItemPress,
  onDismissNotice,
}: NotificationsInboxScreenProps) {
  const { colors, mode } = useTheme();
  const { locale, t } = useI18n();

  const markAllDisabled = !isOnline || markingAll || unreadCount === 0;

  const handleFilterChange = (next: NotificationFilter) => {
    if (next !== filter) {
      triggerLightHaptic();
      onFilterChange(next);
    }
  };

  const handleMarkAll = () => {
    if (markAllDisabled) {
      return;
    }
    triggerLightHaptic();
    onMarkAllRead();
  };

  const renderEmpty = () => {
    if (loading) {
      return (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.brand} />
          <Text style={[styles.mutedText, { color: colors.muted }]}>
            {t("common.loading")}
          </Text>
        </View>
      );
    }

    if (!isOnline && items.length === 0) {
      return (
        <Card style={styles.emptyCard}>
          <CloudOff size={28} color={colors.warning} />
          <Text style={[styles.emptyTitle, { color: colors.ink }]}>
            {t("notifications.offlineNoCache")}
          </Text>
        </Card>
      );
    }

    if (error && items.length === 0) {
      return (
        <Card style={styles.emptyCard}>
          <AlertTriangle size={28} color={colors.danger} />
          <Text style={[styles.emptyTitle, { color: colors.ink }]}>
            {formatNotificationErrorMessage(error, t)}
          </Text>
          {error.canRetry && isOnline ? (
            <Button
              label={t("common.retry")}
              variant="secondary"
              onPress={onRefresh}
            />
          ) : null}
        </Card>
      );
    }

    return (
      <Card style={styles.emptyCard}>
        <BellOff size={28} color={colors.muted} />
        <Text style={[styles.emptyTitle, { color: colors.ink }]}>
          {filter === "unread"
            ? t("notifications.empty.unread")
            : t("notifications.empty.all")}
        </Text>
        {filter === "unread" ? (
          <Button
            label={t("notifications.empty.clearFilter")}
            variant="secondary"
            onPress={() => handleFilterChange("all")}
          />
        ) : null}
      </Card>
    );
  };

  const renderFooter = () => {
    if (!hasMore || items.length === 0) {
      return null;
    }
    return (
      <View style={styles.footer}>
        <Button
          label={
            loadingMore
              ? t("notifications.loadingMore")
              : t("notifications.loadMore")
          }
          variant="secondary"
          loading={loadingMore}
          disabled={!isOnline || loadingMore}
          onPress={onLoadMore}
        />
      </View>
    );
  };

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={[styles.safe, { backgroundColor: colors.canvas }]}
    >
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.ink }]}>
            {t("notifications.title")}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("notifications.accessibility.markAllRead")}
            accessibilityState={{ disabled: markAllDisabled }}
            disabled={markAllDisabled}
            onPress={handleMarkAll}
            style={({ pressed }) => [
              styles.markAllButton,
              {
                opacity: markAllDisabled ? 0.45 : pressed ? 0.75 : 1,
              },
            ]}
          >
            <Text style={[styles.markAllLabel, { color: colors.brand }]}>
              {markingAll
                ? t("notifications.markingAllRead")
                : t("notifications.markAllRead")}
            </Text>
          </Pressable>
        </View>

        <View style={styles.filterRow}>
          <NotificationFilterChips
            filter={filter}
            unreadCount={unreadCount}
            onChange={handleFilterChange}
          />
          {lastSyncedAt ? (
            <Text style={[styles.syncedAt, { color: colors.muted }]}>
              {t("notifications.updatedAt").replace(
                "{{time}}",
                formatNotificationTimestamp(lastSyncedAt, locale),
              )}
            </Text>
          ) : null}
        </View>

        {!isOnline ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: colors.warningSurface,
                borderColor: colors.warning,
              },
            ]}
          >
            <CloudOff size={16} color={colors.warning} />
            <Text style={[styles.bannerText, { color: colors.warning }]}>
              {t("notifications.offlineBanner")}
            </Text>
          </View>
        ) : null}

        {error && items.length > 0 ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: colors.dangerSurface,
                borderColor: colors.danger,
              },
            ]}
          >
            <AlertTriangle size={16} color={colors.danger} />
            <Text style={[styles.bannerText, { color: colors.danger }]}>
              {formatNotificationErrorMessage(error, t)}
            </Text>
            {error.canRetry && isOnline ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("common.retry")}
                onPress={onRefresh}
                style={styles.inlineAction}
              >
                <Text
                  style={[styles.inlineActionText, { color: colors.danger }]}
                >
                  {t("common.retry")}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {noticeKey ? (
          <View
            style={[
              styles.banner,
              styles.noticeBanner,
              {
                backgroundColor: colors.tint,
                borderColor: colors.brand,
              },
            ]}
          >
            <Text style={[styles.bannerText, { color: colors.ink }]}>
              {t(noticeKey)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.close")}
              hitSlop={12}
              onPress={onDismissNotice}
              style={styles.inlineAction}
            >
              <Text style={[styles.inlineActionText, { color: colors.brand }]}>
                {t("common.close")}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        renderItem={({ item }) => (
          <NotificationRow item={item} onPress={onItemPress} />
        )}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={renderFooter}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brand}
            colors={[colors.brand]}
            enabled={isOnline}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  title: {
    ...typography.title,
    flex: 1,
  },
  markAllButton: {
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    justifyContent: "center",
    alignItems: "flex-end",
  },
  markAllLabel: {
    ...typography.meta,
    fontWeight: "600",
  },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  syncedAt: {
    ...typography.caption,
    fontVariant: ["tabular-nums"],
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  noticeBanner: {
    paddingVertical: spacing.xs,
  },
  bannerText: {
    ...typography.caption,
    flex: 1,
  },
  inlineAction: {
    justifyContent: "center",
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  inlineActionText: {
    ...typography.caption,
    fontWeight: "700",
  },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
  },
  separator: {
    height: spacing.sm,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  mutedText: {
    ...typography.meta,
  },
  emptyCard: {
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.xl,
    marginTop: spacing.lg,
  },
  emptyTitle: {
    ...typography.body,
    textAlign: "center",
  },
  footer: {
    paddingTop: spacing.md,
  },
});
