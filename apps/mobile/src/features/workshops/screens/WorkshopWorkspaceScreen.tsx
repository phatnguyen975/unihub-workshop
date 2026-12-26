import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  Building2,
  Calendar,
  ChevronLeft,
  MapPin,
  Users,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/shared/i18n";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import { resolveMediaUrl } from "@/shared/transport";
import {
  Button,
  BrandLogo,
  Card,
  MarkdownText,
  StatusBadge,
} from "@/shared/ui";
import { formatWorkshopSchedule } from "../model/workshopDateFormat";
import {
  formatWorkshopErrorMessage,
  mapWorkshopError,
} from "../model/workshopErrorMapper";
import { useAssignedWorkshopDetail } from "../services/useAssignedWorkshopDetail";

type WorkspaceTab = "overview" | "queue" | "status";

export interface WorkshopWorkspaceScreenProps {
  readonly ownerUserId: string | null;
  readonly workshopId: string | undefined;
  readonly onBack: () => void;
  readonly activeTab?: WorkspaceTab;
  readonly onTabChange?: (tab: WorkspaceTab) => void;
  readonly readinessSlot?: ReactNode;
  readonly queueSlot?: ReactNode;
  readonly statusSlot?: ReactNode;
  readonly statusBannerSlot?: ReactNode;
}

export function WorkshopWorkspaceScreen({
  ownerUserId,
  workshopId,
  onBack,
  activeTab: controlledTab,
  onTabChange,
  readinessSlot,
  queueSlot,
  statusSlot,
  statusBannerSlot,
}: WorkshopWorkspaceScreenProps) {
  const { colors, mode } = useTheme();
  const { locale, t } = useI18n();
  const [internalTab, setInternalTab] = useState<WorkspaceTab>("overview");
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (next: WorkspaceTab) => {
    setInternalTab(next);
    onTabChange?.(next);
  };
  const [imageFailed, setImageFailed] = useState(false);

  const { summary, detail, loading, error, reload } = useAssignedWorkshopDetail(
    ownerUserId,
    workshopId,
  );

  const display = detail ?? summary;
  const mappedError = error ? mapWorkshopError(error, "detail") : null;

  const tabs: readonly { readonly id: WorkspaceTab; readonly label: string }[] =
    [
      { id: "overview", label: t("workshops.workspace.tabOverview") },
      { id: "queue", label: t("workshops.workspace.tabQueue") },
      { id: "status", label: t("workshops.workspace.tabStatus") },
    ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("workshops.workspace.backToList")}
            onPress={onBack}
            style={styles.backBtn}
          >
            <ChevronLeft size={24} color={colors.ink} />
          </Pressable>
          <Text
            numberOfLines={1}
            style={[styles.headerTitle, { color: colors.ink }]}
          >
            {display?.title ?? t("workshops.title")}
          </Text>
          <View style={styles.backBtnSpacer} />
        </View>

        {statusBannerSlot}

        {mappedError && !display ? (
          <Card style={styles.stateCard}>
            <Text style={[styles.stateText, { color: colors.danger }]}>
              {formatWorkshopErrorMessage(mappedError, t)}
            </Text>
            <Button
              label={
                mappedError.action === "back-to-list"
                  ? t("workshops.workspace.backToList")
                  : t("common.retry")
              }
              variant="secondary"
              onPress={() => {
                if (mappedError.action === "back-to-list") {
                  onBack();
                } else {
                  void reload();
                }
              }}
            />
          </Card>
        ) : !display && loading ? (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.brand} size="large" />
          </View>
        ) : display ? (
          <>
            <View
              style={[
                styles.segmentBar,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              {tabs.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <Pressable
                    key={tab.id}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    onPress={() => setActiveTab(tab.id)}
                    style={[
                      styles.segmentItem,
                      selected ? { backgroundColor: colors.tint } : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentLabel,
                        { color: selected ? colors.brand : colors.muted },
                      ]}
                    >
                      {tab.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {activeTab === "overview" ? (
              <View style={styles.sectionStack}>
                {resolveMediaUrl(display.coverImageUrl) && !imageFailed ? (
                  <Image
                    source={{ uri: resolveMediaUrl(display.coverImageUrl) }}
                    resizeMode="cover"
                    onError={() => setImageFailed(true)}
                    style={[styles.banner, { borderColor: colors.line }]}
                  />
                ) : (
                  <View
                    style={[
                      styles.bannerPlaceholder,
                      {
                        backgroundColor: colors.tint,
                        borderColor: colors.line,
                      },
                    ]}
                  >
                    <BrandLogo size={40} />
                  </View>
                )}

                {readinessSlot}

                <Card style={styles.card}>
                  <View style={styles.badgeRow}>
                    <StatusBadge
                      label={
                        display.status === "PUBLISHED"
                          ? t("workshops.status.published")
                          : t("workshops.status.completed")
                      }
                      tone={
                        display.status === "PUBLISHED" ? "brand" : "neutral"
                      }
                    />
                  </View>
                  <Text style={[styles.workshopTitle, { color: colors.ink }]}>
                    {display.title}
                  </Text>
                  <View style={styles.metaRow}>
                    <Calendar size={16} color={colors.muted} />
                    <Text style={[styles.metaText, { color: colors.muted }]}>
                      {formatWorkshopSchedule(
                        display.startsAt,
                        display.endsAt,
                        display.timezone,
                        locale,
                      )}
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <MapPin size={16} color={colors.muted} />
                    <Text style={[styles.metaText, { color: colors.muted }]}>
                      {display.location}
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Building2 size={16} color={colors.muted} />
                    <Text style={[styles.metaText, { color: colors.muted }]}>
                      {display.organizationName}
                    </Text>
                  </View>
                  {detail ? (
                    <View style={styles.metaRow}>
                      <Users size={16} color={colors.muted} />
                      <Text style={[styles.metaText, { color: colors.muted }]}>
                        {t("workshops.workspace.capacity").replace(
                          "{{count}}",
                          String(detail.capacity),
                        )}
                      </Text>
                    </View>
                  ) : null}
                </Card>

                {display.description ? (
                  <Card style={styles.card}>
                    <Text style={[styles.sectionTitle, { color: colors.ink }]}>
                      {t("workshops.workspace.description")}
                    </Text>
                    <MarkdownText content={display.description} />
                  </Card>
                ) : null}

                {detail ? (
                  <Card style={styles.card}>
                    <Text style={[styles.sectionTitle, { color: colors.ink }]}>
                      {t("workshops.workspace.speakers")}
                    </Text>
                    {detail.speakers.length === 0 ? (
                      <Text style={[styles.metaText, { color: colors.muted }]}>
                        {t("workshops.workspace.noSpeakers")}
                      </Text>
                    ) : (
                      detail.speakers.map((speaker) => (
                        <View key={speaker.id} style={styles.speakerRow}>
                          <Text
                            style={[styles.speakerName, { color: colors.ink }]}
                          >
                            {speaker.name}
                          </Text>
                          <Text
                            style={[styles.metaText, { color: colors.muted }]}
                          >
                            {speaker.email}
                          </Text>
                        </View>
                      ))
                    )}
                  </Card>
                ) : null}

                {!readinessSlot ? (
                  <Card style={styles.card}>
                    <Text style={[styles.sectionTitle, { color: colors.ink }]}>
                      {t("workshops.workspace.prepPlaceholderTitle")}
                    </Text>
                    <Text style={[styles.metaText, { color: colors.muted }]}>
                      {t("workshops.workspace.prepPlaceholderBody")}
                    </Text>
                  </Card>
                ) : null}
              </View>
            ) : activeTab === "queue" ? (
              (queueSlot ?? (
                <Card style={styles.card}>
                  <Text style={[styles.metaText, { color: colors.muted }]}>
                    {t("workshops.workspace.queuePlaceholderBody")}
                  </Text>
                </Card>
              ))
            ) : (
              (statusSlot ?? (
                <Card style={styles.card}>
                  <Text style={[styles.metaText, { color: colors.muted }]}>
                    {t("workshops.workspace.statusPlaceholderBody")}
                  </Text>
                </Card>
              ))
            )}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -spacing.sm,
  },
  backBtnSpacer: {
    width: 44,
    marginRight: -spacing.sm,
  },
  headerTitle: {
    ...typography.sectionTitle,
    flex: 1,
    textAlign: "center",
  },
  segmentBar: {
    flexDirection: "row",
    borderRadius: radii.control,
    borderWidth: 1,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  segmentItem: {
    flex: 1,
    minHeight: 44,
    borderRadius: radii.control - 2,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentLabel: {
    ...typography.caption,
    fontWeight: "600",
  },
  sectionStack: {
    gap: spacing.md,
  },
  banner: {
    width: "100%",
    height: 160,
    borderRadius: radii.card,
    borderWidth: 1,
  },
  bannerPlaceholder: {
    width: "100%",
    height: 160,
    borderRadius: radii.card,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    gap: spacing.sm,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  workshopTitle: {
    ...typography.title,
  },
  sectionTitle: {
    ...typography.sectionTitle,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  metaText: {
    ...typography.meta,
    flex: 1,
    fontVariant: ["tabular-nums"],
  },
  bodyText: {
    ...typography.body,
  },
  speakerRow: {
    paddingTop: spacing.xs,
    gap: 2,
  },
  speakerName: {
    ...typography.bodyStrong,
  },
  centered: {
    paddingVertical: spacing.xxl,
    alignItems: "center",
  },
  stateCard: {
    gap: spacing.md,
  },
  stateText: {
    ...typography.meta,
  },
});
