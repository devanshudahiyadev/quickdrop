// App root
import { getMessaging, getToken } from '@react-native-firebase/messaging';
import { useEffect } from 'react';
import {
  PermissionsAndroid,
  Platform,
  StatusBar,
  useColorScheme,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StripeProvider } from '@stripe/stripe-react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import Config from 'react-native-config';
import { SessionProvider } from '@/hooks/useSession';
import { queryClient } from '@/lib/queryClient';
import { stripePublishableKey } from '@/lib/stripe';
import { RootNavigator } from '@/navigation/RootNavigator';

// TEMPORARY: prints the FCM token on Android. Remove after the token is confirmed.
async function logFcmToken() {
  const permission = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
  );
  console.log('[fcm] permission', permission);
  console.log('[fcm] token', await getToken(getMessaging()));
}

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  useEffect(() => {
    if (Platform.OS === 'android') {
      logFcmToken().catch(e => console.log('[fcm] failed', String(e)));
    }
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      {/* Only a test publishable key is accepted; without one Checkout says payments are not set up */}
      <StripeProvider
        publishableKey={stripePublishableKey(Config.STRIPE_PUBLISHABLE_KEY) ?? ''}
        urlScheme="quickdrop">
        <QueryClientProvider client={queryClient}>
          <SessionProvider>
            <RootNavigator />
          </SessionProvider>
        </QueryClientProvider>
      </StripeProvider>
    </SafeAreaProvider>
  );
}

export default App;
