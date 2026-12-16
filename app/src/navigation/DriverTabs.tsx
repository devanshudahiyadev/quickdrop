// Driver tree: Deliveries and Account tabs, plus Delivery Detail (reachable by deep link)
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useDriverPush } from '@/hooks/useDriverPush';
import { useLocationSharing } from '@/hooks/useLocationSharing';
import { AccountScreen } from '@/features/account/Account/AccountScreen';
import { DeliveriesScreen } from '@/features/driver/Deliveries/DeliveriesScreen';
import { DeliveryDetailScreen } from '@/features/driver/DeliveryDetail/DeliveryDetailScreen';
import { tabIcon, useStackOptions, useTabOptions } from '@/navigation/options';
import type { DriverStackParamList, DriverTabParamList } from '@/navigation/types';

const Tab = createBottomTabNavigator<DriverTabParamList>();
const Stack = createNativeStackNavigator<DriverStackParamList>();

function Tabs() {
  const options = useTabOptions();

  return (
    <Tab.Navigator screenOptions={options}>
      {/* The Deliveries view draws its own large title, so its tab header is hidden */}
      <Tab.Screen
        name="Deliveries"
        component={DeliveriesScreen}
        options={{ headerShown: false, tabBarIcon: tabIcon('scooter') }}
      />
      <Tab.Screen name="Account" component={AccountScreen} options={{ tabBarIcon: tabIcon('user') }} />
    </Tab.Navigator>
  );
}

export function DriverTabs() {
  const options = useStackOptions();
  // This tree exists only for a signed-in driver, so push is set up for drivers and no one else
  useDriverPush();
  // Keeps location sharing in step with the picked-up deliveries (resumes after a restart, stops when none is left)
  useLocationSharing();

  return (
    <Stack.Navigator screenOptions={options}>
      <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
      <Stack.Screen
        name="DeliveryDetail"
        component={DeliveryDetailScreen}
        options={{ title: 'Delivery', headerBackTitle: 'Deliveries' }}
      />
    </Stack.Navigator>
  );
}
