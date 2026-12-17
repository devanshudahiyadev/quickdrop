// Customer tree: Shop, Orders, Account tabs, plus Order Detail and Track Order (Order Detail is reachable by deep link)
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AccountScreen } from '@/features/account/Account/AccountScreen';
import { OrderDetailScreen } from '@/features/orders/OrderDetail/OrderDetailScreen';
import { TrackOrderScreen } from '@/features/orders/TrackOrder/TrackOrderScreen';
import { OrdersScreen } from '@/features/orders/Orders/OrdersScreen';
import { CheckoutScreen } from '@/features/shop/Checkout/CheckoutScreen';
import { ShopScreen } from '@/features/shop/Shop/ShopScreen';
import { headerClose, tabIcon, useStackOptions, useTabOptions } from '@/navigation/options';
import type { CustomerStackParamList, CustomerTabParamList } from '@/navigation/types';

const Tab = createBottomTabNavigator<CustomerTabParamList>();
const Stack = createNativeStackNavigator<CustomerStackParamList>();

function Tabs() {
  const options = useTabOptions();

  return (
    <Tab.Navigator screenOptions={options}>
      {/* Shop and Orders draw their own large titles, so their tab headers are hidden */}
      <Tab.Screen
        name="Shop"
        component={ShopScreen}
        options={{ headerShown: false, tabBarIcon: tabIcon('bag') }}
      />
      <Tab.Screen
        name="Orders"
        component={OrdersScreen}
        options={{ headerShown: false, tabBarIcon: tabIcon('list') }}
      />
      <Tab.Screen name="Account" component={AccountScreen} options={{ tabBarIcon: tabIcon('user') }} />
    </Tab.Navigator>
  );
}

export function CustomerTabs() {
  const options = useStackOptions();

  return (
    <Stack.Navigator screenOptions={options}>
      <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
      <Stack.Screen
        name="OrderDetail"
        component={OrderDetailScreen}
        options={{ title: 'Order', headerBackTitle: 'Orders' }}
      />
      <Stack.Screen
        name="TrackOrder"
        component={TrackOrderScreen}
        // The map fills the screen and draws its own back button
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Checkout"
        component={CheckoutScreen}
        options={({ navigation }) => ({
          presentation: 'modal',
          title: 'Checkout',
          headerLeft: headerClose(navigation.goBack),
        })}
      />
    </Stack.Navigator>
  );
}
