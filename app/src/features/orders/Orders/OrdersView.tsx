// Orders UI: props in, callbacks out
import { Fragment, useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { OrderRow, SegmentedControl, StateView } from '@/components';
import { makeStyles } from '@/features/orders/Orders/Orders.styles';
import type { OrdersSegment, OrdersStatus } from '@/features/orders/Orders/hooks/useOrders';
import { spacing, useTheme } from '@/theme';
import type { OrderSummary } from '@/types/models';
import { MAX_FONT_SCALE, ORDER_LIST_EMPTY, ORDER_SEGMENTS } from '@/utils/constant';

interface OrdersViewProps {
  status: OrdersStatus;
  segment: OrdersSegment;
  rows: OrderSummary[];
  counts: Record<OrdersSegment, number>;
  onChangeSegment: (segment: OrdersSegment) => void;
  onOpenOrder: (order: OrderSummary) => void;
  onRetry: () => void;
}

export function OrdersView({
  status,
  segment,
  rows,
  counts,
  onChangeSegment,
  onOpenOrder,
  onRetry,
}: OrdersViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const options = ORDER_SEGMENTS.map(option => ({ ...option, count: counts[option.value] }));
  const empty = ORDER_LIST_EMPTY[segment];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing[2] }]}>
        <View style={styles.header}>
          <Text
            style={styles.title}
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Orders
          </Text>
        </View>

        {status === 'loading' ? (
          <View style={styles.card}>
            <StateView kind="loading" rows={4} />
          </View>
        ) : status === 'error' ? (
          <View style={styles.card}>
            <StateView
              kind="error"
              title="We couldn't load your orders"
              message="Check your connection and try again."
              actionLabel="Try Again"
              onAction={onRetry}
            />
          </View>
        ) : (
          <>
            <SegmentedControl
              label="Orders"
              options={options}
              value={segment}
              onChange={onChangeSegment}
            />
            <View style={styles.card}>
              {rows.length === 0 ? (
                <StateView kind="empty" icon="list" title={empty.title} message={empty.message} />
              ) : (
                rows.map((order, index) => (
                  <Fragment key={order.id}>
                    {index > 0 ? <View style={styles.divider} /> : null}
                    <OrderRow order={order} onPress={onOpenOrder} />
                  </Fragment>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
