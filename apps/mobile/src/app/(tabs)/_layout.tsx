import { Tabs } from "expo-router";
import { Bell, CalendarCheck, User } from "lucide-react-native";
import { useI18n } from "@/shared/i18n";
import { useNetworkStatus } from "@/shared/platform";
import { useTheme } from "@/shared/theme";
import { useAuth } from "@/features/auth";
import { useNotificationsUnreadCount } from "@/features/notifications";

export default function TabsLayout() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { state } = useAuth();
  const { isOnline } = useNetworkStatus();
  const ownerUserId = state.status === "authenticated" ? state.user.id : null;
  const { unreadCount } = useNotificationsUnreadCount({
    ownerUserId,
    isOnline,
  });

  const badgeText =
    unreadCount > 0
      ? unreadCount > 99
        ? "99+"
        : String(unreadCount)
      : undefined;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
        },
      }}
    >
      <Tabs.Screen
        name="workshops"
        options={{
          title: t("tabs.workshops"),
          tabBarIcon: ({ color, size }) => (
            <CalendarCheck color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="notifications"
        options={{
          title: t("tabs.notifications"),
          tabBarBadge: badgeText,
          tabBarBadgeStyle: {
            backgroundColor: colors.brand,
            color: colors.onBrand,
          },
          tabBarIcon: ({ color, size }) => <Bell color={color} size={size} />,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: t("tabs.account"),
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
        }}
      />
    </Tabs>
  );
}
