// One order in the customer's Orders list
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/Icon/Icon';
import { makeStyles } from '@/components/OrderRow/OrderRow.styles';
import { StatusBadge } from '@/components/StatusBadge/StatusBadge';
import { useTheme } from '@/theme';
import type { OrderSummary } from '@/types/models';
import { MAX_FONT_SCALE, STATUS_META } from '@/utils/constant';
import { itemsLabel, money } from '@/utils/helper';

interface OrderRowProps {
  order: OrderSummary;
  onPress?: (order: OrderSummary) => void;
}

export function OrderRow({ order, onPress }: OrderRowProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <Pressable
      onPress={() => onPress?.(order)}
      accessibilityRole="button"
      accessibilityLabel={`Order ${order.number}, ${STATUS_META[order.status].label}, ${money(order.totalCents)}, ${itemsLabel(order.itemCount)}, ${order.placedAt}`}
      accessibilityHint="Opens order details"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.main}>
        <View style={styles.top}>
          <Text style={styles.title} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {`Order ${order.number}`}
          </Text>
          <Text style={styles.total} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {money(order.totalCents)}
          </Text>
        </View>
        <View style={styles.meta}>
          <StatusBadge status={order.status} />
          <Text style={styles.sub} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {`${itemsLabel(order.itemCount)} · ${order.placedAt}`}
          </Text>
        </View>
      </View>
      <Icon name="chevron" color={colors.inkSubtle} size={18} />
    </Pressable>
  );
}
