// Checkout container: the order is paid, so it is replaced by Order Detail
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useLayoutEffect } from 'react';
import { useCheckout } from '@/features/shop/Checkout/hooks/useCheckout';
import { CheckoutView } from '@/features/shop/Checkout/CheckoutView';
import type { CustomerStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<CustomerStackParamList, 'Checkout'>;

export function CheckoutScreen({ navigation }: Props) {
  const onPaid = useCallback(
    (orderId: string) => navigation.replace('OrderDetail', { id: orderId }),
    [navigation],
  );
  const checkout = useCheckout({ onPaid });

  // No swipe-down while the sheet is open or the payment is being confirmed
  useLayoutEffect(() => {
    navigation.setOptions({ gestureEnabled: !checkout.busy });
  }, [navigation, checkout.busy]);

  return (
    <CheckoutView
      status={checkout.status}
      lines={checkout.lines}
      totals={checkout.totals}
      address={checkout.address}
      alert={checkout.alert}
      payLabel={checkout.payLabel}
      busy={checkout.busy}
      payDisabled={checkout.payDisabled}
      onPress={checkout.onPress}
    />
  );
}
