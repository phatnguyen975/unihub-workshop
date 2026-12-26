import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Camera } from "lucide-react-native";
import { radii, typography, useTheme } from "@/shared/theme";
import { resolveMediaUrl } from "@/shared/transport";

export interface AvatarPickerButtonProps {
  readonly fullName: string;
  readonly avatarUrl?: string;
  readonly loading?: boolean;
  readonly disabled?: boolean;
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
}

export function getInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);
  if (parts.length === 0) {
    return "U";
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AvatarPickerButton({
  fullName,
  avatarUrl,
  loading = false,
  disabled = false,
  accessibilityLabel,
  onPress,
}: AvatarPickerButtonProps) {
  const { colors } = useTheme();
  const initials = getInitials(fullName);
  const resolvedAvatarUrl = resolveMediaUrl(avatarUrl);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(
    resolvedAvatarUrl && failedUrl !== resolvedAvatarUrl,
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.wrapper,
        { opacity: disabled ? 0.6 : pressed ? 0.85 : 1 },
      ]}
    >
      <View
        style={[
          styles.avatar,
          { backgroundColor: colors.brand, borderColor: colors.line },
        ]}
      >
        {showImage ? (
          <Image
            source={{ uri: resolvedAvatarUrl }}
            style={styles.image}
            resizeMode="cover"
            onError={() => setFailedUrl(resolvedAvatarUrl ?? null)}
          />
        ) : (
          <Text style={[styles.initials, { color: colors.onBrand }]}>
            {initials}
          </Text>
        )}
        {loading ? (
          <View
            style={[
              styles.loadingOverlay,
              { backgroundColor: colors.cameraScrim },
            ]}
          >
            <ActivityIndicator color={colors.onBrand} size="small" />
          </View>
        ) : null}
      </View>
      <View
        style={[
          styles.cameraBadge,
          {
            backgroundColor: colors.surface,
            borderColor: colors.line,
          },
        ]}
      >
        <Camera size={14} color={colors.brand} strokeWidth={2} />
      </View>
    </Pressable>
  );
}

const AVATAR_SIZE = 72;

const styles = StyleSheet.create({
  wrapper: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    position: "relative",
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: radii.pill,
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  initials: {
    ...typography.title,
  },
  loadingOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
