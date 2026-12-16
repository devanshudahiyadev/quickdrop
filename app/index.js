/**
 * @format
 */

import notifee from '@notifee/react-native';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import { AppRegistry } from 'react-native';
import App from '@/App';
import { onNotificationEvent } from '@/lib/push';
import { name as appName } from './app.json';

// Both must be registered here, at module level, so they exist when Android starts the app in the
// background to deliver a message. Android shows the push by itself; there is nothing more to do.
setBackgroundMessageHandler(getMessaging(), async () => {});
// A tap on a banner the app displayed earlier, after the app went to the background
notifee.onBackgroundEvent(onNotificationEvent);

AppRegistry.registerComponent(appName, () => App);
