// Navigator options built from the theme so light and dark both match the design system
import { DarkTheme, DefaultTheme } from '@react-navigation/native';
import type { Theme } from '@react-navigation/native';
import type { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { useMemo } from 'react';
import { Button, Icon } from '@/components';
import { useTheme } from '@/theme';
import type { IconName } from '@/types/models';

export function useNavigationTheme(): Theme {
  const { colors, isDark } = useTheme();
  return useMemo(
    () => ({
      ...(isDark ? DarkTheme : DefaultTheme),
      colors: {
        primary: colors.primary,
        background: colors.bg,
        card: colors.surface,
        text: colors.ink,
        border: colors.line,
        notification: colors.danger,
      },
    }),
    [colors, isDark],
  );
}

export function useTabOptions(): BottomTabNavigationOptions {
  const { colors } = useTheme();
  return useMemo(
    () => ({
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.inkSubtle,
      tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
      headerStyle: { backgroundColor: colors.surface },
      headerTitleStyle: { color: colors.ink },
      headerShadowVisible: false,
    }),
    [colors],
  );
}

export function tabIcon(name: IconName) {
  return ({ color }: { color: string }) => (
    <Icon name={name} color={color} size={24} />
  );
}

// Left header action of a modal: Close, not a back chevron
export function headerClose(onPress: () => void) {
  return () => (
    <Button size="sm" variant="ghost" onPress={onPress}>
      Close
    </Button>
  );
}

// Right header action of Order Detail: danger Cancel, spinner while the request runs
export function headerCancel(onPress: () => void, loading: boolean) {
  return () => (
    <Button size="sm" variant="danger" loading={loading} onPress={onPress}>
      Cancel
    </Button>
  );
}

export function useStackOptions(): NativeStackNavigationOptions {
  const { colors } = useTheme();
  return useMemo(
    () => ({
      headerTintColor: colors.primary,
      headerStyle: { backgroundColor: colors.bg },
      headerTitleStyle: { color: colors.ink },
      headerShadowVisible: false,
    }),
    [colors],
  );
}
