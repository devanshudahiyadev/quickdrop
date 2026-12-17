// Deliveries container: data from the hook, navigation to Delivery Detail
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useDeliveries } from '@/features/driver/Deliveries/hooks/useDeliveries';
import { DeliveriesView } from '@/features/driver/Deliveries/DeliveriesView';
import type { DriverStackParamList, DriverTabParamList } from '@/navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<DriverTabParamList, 'Deliveries'>,
  NativeStackScreenProps<DriverStackParamList>
>;

export function DeliveriesScreen({ navigation, route }: Props) {
  const deliveries = useDeliveries({ deliveredNumber: route.params?.delivered });

  return (
    <DeliveriesView
      status={deliveries.status}
      segment={deliveries.segment}
      cards={deliveries.cards}
      activeCount={deliveries.counts.active}
      subtitle={deliveries.subtitle}
      justDelivered={deliveries.justDelivered}
      notificationsDenied={deliveries.notificationsDenied}
      onOpenSettings={deliveries.openSettings}
      onChangeSegment={segment => {
        deliveries.dismissDelivered();
        deliveries.setSegment(segment);
      }}
      onOpen={delivery => navigation.navigate('DeliveryDetail', { id: delivery.id })}
      onRetry={deliveries.retry}
    />
  );
}
