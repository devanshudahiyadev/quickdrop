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
import { SessionProvider } from '@/hooks/useSession';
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
      <SessionProvider>
        <RootNavigator />
      </SessionProvider>
    </SafeAreaProvider>
  );
}

export default App;
