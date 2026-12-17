// App root
import { useEffect } from 'react';
import { StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StripeProvider } from '@stripe/stripe-react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import Config from 'react-native-config';
import { SessionProvider } from '@/hooks/useSession';
import { handleInitialPush } from '@/lib/push';
import { queryClient } from '@/lib/queryClient';
import { stripePublishableKey } from '@/lib/stripe';
import { RootNavigator } from '@/navigation/RootNavigator';

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  useEffect(() => {
    // A tap on a push launched the app from a killed state: keep the delivery until the session is ready
    handleInitialPush();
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
