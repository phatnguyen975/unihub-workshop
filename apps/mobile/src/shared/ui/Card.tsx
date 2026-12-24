import { StyleSheet, View, type ViewProps } from "react-native";
import { radii, spacing, useTheme } from "../theme";

export interface CardProps extends ViewProps {
  readonly elevated?: boolean;
}

export function Card({
  elevated = false,
  style,
  children,
  ...rest
}: CardProps) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: elevated ? colors.surfaceElevated : colors.surface,
          borderColor: colors.line,
        },
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.card,
    borderWidth: 1,
    padding: spacing.lg,
  },
});
