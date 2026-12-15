// One delivery on the driver's list with its next action
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/components/Button/Button';
import { makeStyles } from '@/components/DeliveryCard/DeliveryCard.styles';
import { Icon } from '@/components/Icon/Icon';
import { StatusBadge } from '@/components/StatusBadge/StatusBadge';
import { useTheme } from '@/theme';
import type { DeliverySummary } from '@/types/models';
import { DELIVERY_NEXT_ACTION, MAX_FONT_SCALE } from '@/utils/constant';
import { itemsLabel } from '@/utils/helper';

interface DeliveryCardProps {
  delivery: DeliverySummary;
  isNew?: boolean;
  loading?: boolean;
  // Only the next delivery in the queue shows the primary action
  showAction?: boolean;
  onAction?: (delivery: DeliverySummary) => void;
  onOpen?: (delivery: DeliverySummary) => void;
}

export function DeliveryCard({
  delivery,
  isNew,
  loading,
  showAction = true,
  onAction,
  onOpen,
}: DeliveryCardProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const action =
    delivery.status === 'delivered' ? null : DELIVERY_NEXT_ACTION[delivery.status];

  return (
    <View style={[styles.card, isNew && styles.isNew]}>
      <View style={styles.head}>
        <View style={styles.idRow}>
          <Text style={styles.number} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {`Order ${delivery.number}`}
          </Text>
          {isNew ? <Text style={styles.newTag}>New</Text> : null}
        </View>
        <StatusBadge status={delivery.status} />
      </View>
      <View
        style={styles.address}
        accessible
        accessibilityLabel={`${delivery.address}, ${delivery.customer}, ${itemsLabel(delivery.itemCount)}`}>
        <Icon name="pin" color={colors.primary} size={18} />
        <View style={styles.addressText}>
          <Text style={styles.street} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {delivery.address}
          </Text>
          <Text style={styles.sub} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {`${delivery.customer} · ${itemsLabel(delivery.itemCount)}`}
          </Text>
        </View>
      </View>
      {action && showAction ? (
        <View style={styles.actions}>
          <Button
            block
            loading={loading}
            icon={action.icon}
            onPress={() => onAction?.(delivery)}>
            {action.label}
          </Button>
          {onOpen ? (
            <Button variant="secondary" block onPress={() => onOpen(delivery)}>
              Details
            </Button>
          ) : null}
        </View>
      ) : onOpen ? (
        <View style={styles.actions}>
          <Button variant="secondary" block onPress={() => onOpen(delivery)}>
            View Details
          </Button>
        </View>
      ) : null}
    </View>
  );
}
