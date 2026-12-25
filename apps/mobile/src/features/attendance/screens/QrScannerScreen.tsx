import { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { StatusBar } from "expo-status-bar";
import {
  AlertTriangle,
  CameraOff,
  CheckCircle2,
  Flashlight,
  FlashlightOff,
  X,
  XCircle,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useI18n } from "@/shared/i18n";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import { Button, Card } from "@/shared/ui";
import type { CaptureScanOutcome } from "../model/ticketCaptureTypes";
import { useTicketCapture } from "../services/useTicketCapture";

export interface QrScannerScreenProps {
  readonly ownerUserId: string | null;
  readonly workshopId: string | undefined;
  readonly workshopTitle?: string;
  readonly isOnline: boolean;
  readonly isStale?: boolean;
  readonly onClose: () => void;
  readonly onOpenQueue?: () => void;
}

function formatShortId(id: string): string {
  return id.length > 8 ? id.slice(-8).toUpperCase() : id.toUpperCase();
}

function formatScanTime(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
    timeStyle: "short",
  }).format(date);
}

export function QrScannerScreen({
  ownerUserId,
  workshopId,
  workshopTitle,
  isOnline,
  isStale = false,
  onClose,
  onOpenQueue,
}: QrScannerScreenProps) {
  const { colors } = useTheme();
  const { locale, t } = useI18n();
  const [permission, requestPermission] = useCameraPermissions();
  const [torchEnabled, setTorchEnabled] = useState(false);

  const { counts, lastOutcome, processing, handleBarcodeScanned } =
    useTicketCapture({
      ownerUserId,
      workshopId,
    });

  if (!permission) {
    return (
      <SafeAreaView style={[styles.centeredSafe, { backgroundColor: colors.canvas }]}>
        <StatusBar style="auto" />
        <ActivityIndicator size="large" color={colors.brand} />
      </SafeAreaView>
    );
  }

  if (!permission.granted) {
    const permanentlyDenied = !permission.canAskAgain;
    return (
      <SafeAreaView
        style={[styles.permissionSafe, { backgroundColor: colors.canvas }]}
      >
        <StatusBar style="auto" />
        <Card style={styles.permissionCard}>
          <CameraOff size={40} color={colors.warning} />
          <Text style={[styles.permissionTitle, { color: colors.ink }]}>
            {t("attendance.capture.permission.title")}
          </Text>
          <Text style={[styles.permissionBody, { color: colors.muted }]}>
            {permanentlyDenied
              ? t("attendance.capture.permission.deniedBody")
              : t("attendance.capture.permission.body")}
          </Text>
          <View style={styles.permissionActions}>
            {permanentlyDenied ? (
              <Button
                label={t("attendance.capture.permission.openSettings")}
                onPress={() => void Linking.openSettings()}
              />
            ) : (
              <Button
                label={t("attendance.capture.permission.grant")}
                onPress={() => void requestPermission()}
              />
            )}
            <Button
              label={t("attendance.capture.permission.back")}
              variant="secondary"
              onPress={onClose}
            />
          </View>
        </Card>
      </SafeAreaView>
    );
  }

  const renderBanner = (outcome: CaptureScanOutcome) => {
    const isSuccess = outcome.kind === "recorded";
    const isDuplicate = outcome.kind === "duplicate";

    const bg = isSuccess
      ? colors.successSurface
      : isDuplicate
        ? colors.warningSurface
        : colors.dangerSurface;
    const fg = isSuccess
      ? colors.success
      : isDuplicate
        ? colors.warning
        : colors.danger;

    let title = "";
    let meta: string | null = null;

    switch (outcome.kind) {
      case "recorded":
        title = t("attendance.capture.result.recordedTitle");
        meta = t("attendance.capture.result.recordedMeta").replace(
          "{{shortId}}",
          formatShortId(outcome.registrationId),
        );
        break;
      case "duplicate":
        title = t("attendance.capture.result.duplicateTitle");
        meta = t("attendance.capture.result.duplicateMeta").replace(
          "{{time}}",
          formatScanTime(outcome.originalScannedAt, locale),
        );
        break;
      case "wrong-workshop":
        title = t("attendance.capture.result.wrongWorkshop");
        break;
      case "invalid-signature":
        title = t("attendance.capture.result.invalidSignature");
        break;
      case "invalid-format":
        title = t("attendance.capture.result.invalidFormat");
        break;
      case "missing-key":
        title = t("attendance.capture.result.missingKey");
        break;
      case "storage-error":
        title = t("attendance.capture.result.storageError");
        break;
    }

    return (
      <View
        accessibilityLiveRegion="polite"
        style={[
          styles.resultBanner,
          { backgroundColor: bg, borderColor: fg },
        ]}
      >
        {isSuccess ? (
          <CheckCircle2 size={22} color={fg} />
        ) : isDuplicate ? (
          <AlertTriangle size={22} color={fg} />
        ) : (
          <XCircle size={22} color={fg} />
        )}
        <View style={styles.resultText}>
          <Text style={[styles.resultTitle, { color: fg }]}>{title}</Text>
          {meta ? (
            <Text style={[styles.resultMeta, { color: fg }]}>{meta}</Text>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torchEnabled}
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={
          processing
            ? undefined
            : ({ data }) => {
                void handleBarcodeScanned(data);
              }
        }
      />

      <SafeAreaView style={styles.overlay}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("attendance.capture.close")}
            onPress={onClose}
            style={[
              styles.iconButton,
              { backgroundColor: colors.cameraScrim },
            ]}
          >
            <X size={22} color="#FFFFFF" />
          </Pressable>

          <View
            style={[
              styles.headerBadge,
              { backgroundColor: colors.cameraScrim },
            ]}
          >
            <View
              style={[
                styles.netDot,
                {
                  backgroundColor: isOnline ? colors.accent : colors.warning,
                },
              ]}
            />
            <Text numberOfLines={1} style={styles.headerTitle}>
              {workshopTitle ?? t("attendance.capture.title")}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              torchEnabled
                ? t("attendance.capture.torchOff")
                : t("attendance.capture.torchOn")
            }
            onPress={() => setTorchEnabled((prev) => !prev)}
            style={[
              styles.iconButton,
              {
                backgroundColor: torchEnabled
                  ? colors.accent
                  : colors.cameraScrim,
              },
            ]}
          >
            {torchEnabled ? (
              <FlashlightOff size={20} color={colors.onAccent} />
            ) : (
              <Flashlight size={20} color="#FFFFFF" />
            )}
          </Pressable>
        </View>

        {isStale ? (
          <View
            style={[
              styles.staleStrip,
              { backgroundColor: colors.warningSurface },
            ]}
          >
            <AlertTriangle size={14} color={colors.warning} />
            <Text style={[styles.staleText, { color: colors.warning }]}>
              {t("attendance.capture.staleBanner")}
            </Text>
          </View>
        ) : null}

        <View style={styles.frameArea}>
          <View style={styles.scanFrame}>
            <View
              style={[
                styles.corner,
                styles.cornerTL,
                { borderColor: colors.accent },
              ]}
            />
            <View
              style={[
                styles.corner,
                styles.cornerTR,
                { borderColor: colors.accent },
              ]}
            />
            <View
              style={[
                styles.corner,
                styles.cornerBL,
                { borderColor: colors.accent },
              ]}
            />
            <View
              style={[
                styles.corner,
                styles.cornerBR,
                { borderColor: colors.accent },
              ]}
            />
          </View>
          <Text style={styles.alignHint}>
            {t("attendance.capture.alignHint")}
          </Text>
        </View>

        <View style={styles.bottomArea}>
          {lastOutcome ? renderBanner(lastOutcome) : null}

          <Pressable
            accessibilityRole="button"
            onPress={onOpenQueue ?? onClose}
            style={[
              styles.counterPill,
              { backgroundColor: colors.cameraScrim },
            ]}
          >
            <Text style={styles.counterText}>
              {`${t("attendance.capture.counterRecorded")}: ${counts.locallyRecorded}  |  ${t("attendance.capture.counterPending")}: ${counts.pendingSync}`}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0B1222",
  },
  centeredSafe: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  permissionSafe: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.lg,
  },
  permissionCard: {
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.xl,
  },
  permissionTitle: {
    ...typography.title,
    textAlign: "center",
  },
  permissionBody: {
    ...typography.body,
    textAlign: "center",
  },
  permissionActions: {
    width: "100%",
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  overlay: {
    flex: 1,
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  headerBadge: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: 22,
  },
  netDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  headerTitle: {
    ...typography.bodyStrong,
    color: "#FFFFFF",
    flexShrink: 1,
  },
  staleStrip: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.control,
    marginTop: spacing.sm,
  },
  staleText: {
    ...typography.caption,
    fontWeight: "600",
    flex: 1,
  },
  frameArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.lg,
  },
  scanFrame: {
    width: 240,
    height: 240,
    position: "relative",
  },
  corner: {
    position: "absolute",
    width: 36,
    height: 36,
    borderWidth: 4,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 12,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 12,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 12,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 12,
  },
  alignHint: {
    ...typography.meta,
    color: "#FFFFFF",
    textAlign: "center",
  },
  bottomArea: {
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  resultBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderRadius: radii.card,
    borderWidth: 1,
  },
  resultText: {
    flex: 1,
    gap: 2,
  },
  resultTitle: {
    ...typography.bodyStrong,
  },
  resultMeta: {
    ...typography.caption,
    fontVariant: ["tabular-nums"],
  },
  counterPill: {
    alignSelf: "center",
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    borderRadius: 22,
  },
  counterText: {
    ...typography.caption,
    fontWeight: "600",
    color: "#FFFFFF",
    fontVariant: ["tabular-nums"],
  },
});
