import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import { Platform, StyleSheet, type ColorValue } from 'react-native';

import type { IconName } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { C, F, useIsDesktop } from '@/lib/theme';

/** Room under the tab bar for the home-screen swipe bar. */
const HOME_BAR = 22;
/** Height of the tab bar itself: tall enough to hit without aiming. */
const BAR = 68;

/** Filled icon for the open tab, outline for the others. */
const tabIcon =
  (on: IconName, off: IconName) =>
  ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Ionicons name={focused ? on : off} size={25} color={color as string} />
  );

export default function TabsLayout() {
  // On desktop the sidebar (root layout) replaces the bottom tab bar.
  const desktop = useIsDesktop();
  return (
    <Tabs
      screenListeners={{ tabPress: () => haptic.tap() }}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: C.bg },
        tabBarStyle: desktop
          ? { display: 'none' }
          : {
              backgroundColor: '#121214',
              borderTopColor: C.sep,
              borderTopWidth: StyleSheet.hairlineWidth,
              paddingTop: 4,
              // Web app on the phone: keep the tabs clear of the iPhone's swipe-home bar.
              ...(Platform.OS === 'web' ? { height: BAR + HOME_BAR, paddingBottom: HOME_BAR } : { height: BAR }),
            },
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.textFaint,
        tabBarLabelStyle: { fontFamily: F.medium, fontSize: 11 },
        // The whole column of each tab is tappable, not just the icon.
        tabBarItemStyle: { height: BAR - 4, paddingVertical: 4 },
        tabBarIconStyle: { marginBottom: -2 },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: tabIcon('today', 'today-outline') }} />
      <Tabs.Screen
        name="history"
        options={{ title: 'History', tabBarIcon: tabIcon('stats-chart', 'stats-chart-outline') }}
      />
      <Tabs.Screen name="food" options={{ title: 'Food', tabBarIcon: tabIcon('nutrition', 'nutrition-outline') }} />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: tabIcon('person-circle', 'person-circle-outline') }}
      />
    </Tabs>
  );
}
