import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { Search, X } from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/shared/i18n";
import { useNetworkStatus } from "@/shared/platform";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import { Button, Card, StatusBadge } from "@/shared/ui";
import { formatSyncTimestamp } from "../model/workshopDateFormat";
import {
  formatWorkshopErrorMessage,
  mapWorkshopError,
} from "../model/workshopErrorMapper";
import { MAX_WORKSHOP_SEARCH_LENGTH } from "../model/workshopFilters";
import type {
  AssignedWorkshopSummary,
  WorkshopFilterPreset,
  WorkshopFilterState,
} from "../model/workshopTypes";
import { useAssignedWorkshops } from "../services/useAssignedWorkshops";
import { FilterChips } from "../ui/FilterChips";
import { WorkshopCard } from "../ui/WorkshopCard";

export interface AssignedWorkshopsScreenProps {
  readonly ownerUserId: string | null;
  readonly isOfflineRestored: boolean;
  readonly onSelectWorkshop: (workshop: AssignedWorkshopSummary) => void;
}

export function AssignedWorkshopsScreen({
  ownerUserId,
  isOfflineRestored,
  onSelectWorkshop,
}: AssignedWorkshopsScreenProps) {
  const { colors, mode } = useTheme();
  const { locale, t } = useI18n();
  const { isOnline } = useNetworkStatus();

  const [preset, setPreset] = useState<WorkshopFilterPreset>("upcoming");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const filters = useMemo<WorkshopFilterState>(
    () => ({ preset, search: debouncedSearch }),
    [debouncedSearch, preset],
  );

  const {
    items,
    loading,
    refreshing,
    loadingMore,
    isUsingCache,
    lastSyncedAt,
    hasMore,
    error,
    refresh,
    loadMore,
  } = useAssignedWorkshops(ownerUserId, filters);

  const isOffline = !isOnline || isOfflineRestored || isUsingCache;
  const hasActiveFilter = preset !== "all" || searchInput.trim().length > 0;
  const mappedError = error ? mapWorkshopError(error, "list") : null;

  function handleClearFilters() {
    setPreset("all");
    setSearchInput("");
    setDebouncedSearch("");
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh()}
            tintColor={colors.brand}
            colors={[colors.brand]}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (hasMore && !loadingMore && !loading) {
            void loadMore();
          }
        }}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.headerRow}>
              <Text style={[styles.title, { color: colors.ink }]}>
                {t("workshops.title")}
              </Text>
              {isOffline ? (
                <StatusBadge label={t("auth.offlineRestored")} tone="warning" />
              ) : null}
            </View>

            {isUsingCache && lastSyncedAt ? (
              <Text style={[styles.cacheNote, { color: colors.warning }]}>
                {t("workshops.cache.banner").replace(
                  "{{time}}",
                  formatSyncTimestamp(lastSyncedAt, locale),
                )}
              </Text>
            ) : null}

            <View
              style={[
                styles.searchWrap,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.fieldLine,
                },
              ]}
            >
              <Search size={18} color={colors.muted} />
              <TextInput
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder={t("workshops.searchPlaceholder")}
                placeholderTextColor={colors.muted}
                maxLength={MAX_WORKSHOP_SEARCH_LENGTH}
                autoCorrect={false}
                returnKeyType="search"
                style={[styles.searchInput, { color: colors.ink }]}
              />
              {searchInput.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("workshops.clearSearch")}
                  onPress={() => {
                    setSearchInput("");
                    setDebouncedSearch("");
                  }}
                  style={styles.clearBtn}
                >
                  <X size={18} color={colors.muted} />
                </Pressable>
              ) : null}
            </View>

            <FilterChips value={preset} onChange={setPreset} />
          </View>
        }
        renderItem={({ item }) => (
          <WorkshopCard workshop={item} onPress={onSelectWorkshop} />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          loading ? (
            <View style={styles.centered}>
              <ActivityIndicator color={colors.brand} size="large" />
            </View>
          ) : mappedError ? (
            <Card style={styles.stateCard}>
              <Text style={[styles.stateText, { color: colors.danger }]}>
                {formatWorkshopErrorMessage(mappedError, t)}
              </Text>
              {mappedError.canRetry ? (
                <Button
                  label={t("common.retry")}
                  variant="secondary"
                  onPress={() => void refresh()}
                />
              ) : null}
            </Card>
          ) : (
            <Card style={styles.stateCard}>
              <Text style={[styles.stateText, { color: colors.muted }]}>
                {isUsingCache
                  ? t("workshops.cache.emptyOffline")
                  : hasActiveFilter
                    ? t("workshops.empty.noMatches")
                    : t("workshops.empty.noAssignments")}
              </Text>
              {hasActiveFilter ? (
                <Button
                  label={t("workshops.empty.clearFilters")}
                  variant="secondary"
                  onPress={handleClearFilters}
                />
              ) : (
                <Button
                  label={t("common.retry")}
                  variant="secondary"
                  onPress={() => void refresh()}
                />
              )}
            </Card>
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoader}>
              <ActivityIndicator color={colors.brand} />
            </View>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
  },
  header: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  title: {
    ...typography.title,
    flex: 1,
  },
  cacheNote: {
    ...typography.caption,
    fontVariant: ["tabular-nums"],
  },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    borderRadius: radii.control,
    borderWidth: 1,
    paddingLeft: spacing.md,
    paddingRight: 0,
    gap: spacing.sm,
  },
  searchInput: {
    ...typography.body,
    flex: 1,
    paddingVertical: 0,
    paddingRight: spacing.md,
  },
  clearBtn: {
    width: 44,
    height: 44,
    paddingRight: spacing.sm,
    alignItems: "flex-end",
    justifyContent: "center",
  },
  separator: {
    height: spacing.md,
  },
  centered: {
    paddingVertical: spacing.xxl,
    alignItems: "center",
  },
  stateCard: {
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  stateText: {
    ...typography.meta,
  },
  footerLoader: {
    paddingVertical: spacing.lg,
    alignItems: "center",
  },
});
