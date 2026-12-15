// Shop container: data from the hook, navigation to the Checkout modal
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useShop } from '@/features/shop/Shop/hooks/useShop';
import { ShopView } from '@/features/shop/Shop/ShopView';
import type { CustomerStackParamList, CustomerTabParamList } from '@/navigation/types';

type Props = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, 'Shop'>,
  NativeStackScreenProps<CustomerStackParamList>
>;

export function ShopScreen({ navigation }: Props) {
  const shop = useShop();

  return (
    <ShopView
      status={shop.status}
      rows={shop.rows}
      itemCount={shop.itemCount}
      subtotalCents={shop.subtotalCents}
      subtitle={shop.subtitle}
      onChangeQty={shop.setQty}
      onRetry={shop.retry}
      onCheckout={() => navigation.navigate('Checkout')}
    />
  );
}
