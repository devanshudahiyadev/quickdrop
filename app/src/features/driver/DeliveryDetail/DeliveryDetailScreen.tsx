// Placeholder until the Delivery Detail feature is built; shows the id the deep link carried
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ComingSoon } from '@/components';
import type { DriverStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<DriverStackParamList, 'DeliveryDetail'>;

export function DeliveryDetailScreen({ route }: Props) {
  return (
    <ComingSoon
      title={`Delivery ${route.params.id}`}
      message="Delivery details will appear here."
      icon="pin"
    />
  );
}
