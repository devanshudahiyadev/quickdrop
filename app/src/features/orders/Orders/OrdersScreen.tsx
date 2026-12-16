// Orders container: data from the hook, navigation to Order Detail
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useOrders } from '@/features/orders/Orders/hooks/useOrders';
import { OrdersView } from '@/features/orders/Orders/OrdersView';
import type { CustomerStackParamList, CustomerTabParamList } from '@/navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'Orders'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

export function OrdersScreen({ navigation }: Props) {
  const orders = useOrders();

  return (
    <OrdersView
      status={orders.status}
      segment={orders.segment}
      rows={orders.rows}
      counts={orders.counts}
      onChangeSegment={orders.setSegment}
      onOpenOrder={order => navigation.navigate('OrderDetail', { id: order.id })}
      onRetry={orders.retry}
    />
  );
}
