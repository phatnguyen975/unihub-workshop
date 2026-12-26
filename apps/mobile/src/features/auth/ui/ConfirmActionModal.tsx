import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { radii, spacing, typography, useTheme } from "@/shared/theme";
import { Button } from "@/shared/ui";

export interface ConfirmActionModalProps {
  readonly visible: boolean;
  readonly title: string;
  readonly body: string;
  readonly confirmLabel: string;
  readonly confirmVariant?: "primary" | "danger";
  readonly cancelLabel: string;
  readonly secondaryLabel?: string;
  readonly onSecondary?: () => void;
  readonly loading?: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

export function ConfirmActionModal({
  visible,
  title,
  body,
  confirmLabel,
  confirmVariant = "danger",
  cancelLabel,
  secondaryLabel,
  onSecondary,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmActionModalProps) {
  const { colors } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable
        style={[styles.backdrop, { backgroundColor: colors.cameraScrim }]}
        onPress={loading ? undefined : onCancel}
      >
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.line,
            },
          ]}
          onPress={() => undefined}
        >
          <Text style={[styles.title, { color: colors.ink }]}>{title}</Text>
          <Text style={[styles.body, { color: colors.muted }]}>{body}</Text>
          <View style={styles.actions}>
            {secondaryLabel && onSecondary ? (
              <Button
                label={secondaryLabel}
                variant="primary"
                disabled={loading}
                onPress={onSecondary}
              />
            ) : null}
            <Button
              label={confirmLabel}
              variant={confirmVariant}
              loading={loading}
              onPress={onConfirm}
            />
            <Button
              label={cancelLabel}
              variant="secondary"
              disabled={loading}
              onPress={onCancel}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: spacing.xl,
  },
  sheet: {
    borderRadius: radii.sheet,
    borderWidth: 1,
    padding: spacing.xl,
    gap: spacing.md,
  },
  title: {
    ...typography.sectionTitle,
  },
  body: {
    ...typography.meta,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
