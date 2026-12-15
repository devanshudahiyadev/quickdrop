// Placeholder until the Order Detail feature is built; shows the id the deep link carried
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ComingSoon } from '@/components';
import type { CustomerStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<CustomerStackParamList, 'OrderDetail'>;

export function OrderDetailScreen({ route }: Props) {
  return (
    <ComingSoon
      title={`Order ${route.params.id}`}
      message="Order details will appear here."
      icon="box"
    />
  );
}
