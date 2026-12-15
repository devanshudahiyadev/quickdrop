// Customer tree: Shop, Orders, Account tabs, plus Order Detail (reachable by deep link)
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AccountScreen } from '@/features/account/Account/AccountScreen';
import { OrderDetailScreen } from '@/features/orders/OrderDetail/OrderDetailScreen';
import { OrdersScreen } from '@/features/orders/Orders/OrdersScreen';
import { ShopScreen } from '@/features/shop/Shop/ShopScreen';
import { tabIcon, useStackOptions, useTabOptions } from '@/navigation/options';
import type { CustomerStackParamList, CustomerTabParamList } from '@/navigation/types';

const Tab = createBottomTabNavigator<CustomerTabParamList>();
const Stack = createNativeStackNavigator<CustomerStackParamList>();

function Tabs() {
  const options = useTabOptions();

  return (
    <Tab.Navigator screenOptions={options}>
      <Tab.Screen name="Shop" component={ShopScreen} options={{ tabBarIcon: tabIcon('bag') }} />
      <Tab.Screen name="Orders" component={OrdersScreen} options={{ tabBarIcon: tabIcon('list') }} />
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
    </Stack.Navigator>
  );
}
