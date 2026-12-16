// One tree per state, so a role's screens do not exist for anyone else:
// splash while loading, AuthStack when signed out or half signed in, CustomerTabs, DriverTabs, or an error screen.
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useOpenPendingLink } from '@/hooks/useOpenPendingLink';
import { useSession } from '@/hooks/useSession';
import { AuthStack } from '@/navigation/AuthStack';
import { CustomerTabs } from '@/navigation/CustomerTabs';
import { DriverTabs } from '@/navigation/DriverTabs';
import { linking } from '@/navigation/linking';
import { navigationRef } from '@/navigation/navigationRef';
import { useNavigationTheme } from '@/navigation/options';
import { SessionErrorScreen } from '@/navigation/SessionError/SessionErrorScreen';
import { SplashScreen } from '@/navigation/SplashScreen';
import type { RootStackParamList } from '@/navigation/types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { status, profile } = useSession();
  const theme = useNavigationTheme();
  const openPendingLink = useOpenPendingLink();

  // The container mounts only once the session is known, so a link that starts the app
  // is matched against the right tree
  if (status === 'loading') {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
      theme={theme}
      onReady={openPendingLink}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {status === 'ready' && profile?.role === 'customer' ? (
          <Stack.Screen name="CustomerApp" component={CustomerTabs} />
        ) : status === 'ready' && profile?.role === 'driver' ? (
          <Stack.Screen name="DriverApp" component={DriverTabs} />
        ) : status === 'error' || status === 'ready' ? (
          <Stack.Screen name="SessionError" component={SessionErrorScreen} />
        ) : (
          <Stack.Screen name="Auth" component={AuthStack} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
