import { StyleSheet, Text, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { useTheme } from "../theme";

export interface BrandLogoProps {
  readonly size?: number;
  readonly showWordmark?: boolean;
  readonly badgeText?: string;
}

/**
 * Vector UniHub logo matching docs/client/web/foundation-prototype/assets/unihub-symbol.svg.
 * Symbol cobalt (#234BEB) and lime diamond (#DBF76A) remain fixed across light and dark themes.
 */
export function BrandLogo({
  size = 44,
  showWordmark = true,
  badgeText,
}: BrandLogoProps) {
  const { colors } = useTheme();

  return (
    <View
      style={styles.row}
      accessibilityRole="image"
      accessibilityLabel="UniHub"
    >
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Rect width={64} height={64} rx={18} fill="#234BEB" />
        <Path
          d="M16 17h10v23a6 6 0 0 0 12 0V28h10v12a16 16 0 0 1-32 0V17Z"
          fill="#FFFFFF"
        />
        <Path d="m43 9 9 9-9 9-9-9 9-9Z" fill="#DBF76A" />
      </Svg>
      {showWordmark ? (
        <Text
          style={[
            styles.wordmark,
            { color: colors.ink, fontSize: Math.round(size * 0.64) },
          ]}
        >
          UniHub
        </Text>
      ) : null}
      {badgeText ? (
        <View style={[styles.badge, { backgroundColor: colors.accent }]}>
          <Text style={[styles.badgeText, { color: colors.onAccent }]}>
            {badgeText}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  wordmark: {
    fontWeight: "700",
    letterSpacing: -0.8,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
});
