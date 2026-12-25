import { StyleSheet, Text, View } from "react-native";
import { AlertCircle, AlertTriangle, CheckCircle2 } from "lucide-react-native";
import { radii, spacing, typography, useTheme } from "@/shared/theme";

export interface InlineNoticeProps {
  readonly message: string;
  readonly tone: "success" | "warning" | "danger";
}

export function InlineNotice({ message, tone }: InlineNoticeProps) {
  const { colors } = useTheme();
  const fg =
    tone === "danger"
      ? colors.danger
      : tone === "success"
        ? colors.success
        : colors.warning;
  const bg =
    tone === "danger"
      ? colors.dangerSurface
      : tone === "success"
        ? colors.successSurface
        : colors.warningSurface;
  const Icon =
    tone === "danger"
      ? AlertCircle
      : tone === "success"
        ? CheckCircle2
        : AlertTriangle;

  return (
    <View
      accessibilityRole="alert"
      style={[styles.container, { backgroundColor: bg, borderColor: fg }]}
    >
      <Icon size={18} color={fg} style={styles.icon} />
      <Text style={[styles.text, { color: fg }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    borderRadius: radii.control,
    borderWidth: 1,
    padding: spacing.md,
  },
  icon: {
    marginTop: 2,
  },
  text: {
    ...typography.meta,
    flex: 1,
  },
});
