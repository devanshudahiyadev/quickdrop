// Deliveries UI: props in, callbacks out
import { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DeliveryCard, InlineAlert, SegmentedControl, StateView } from '@/components';
import { makeStyles } from '@/features/driver/Deliveries/Deliveries.styles';
import type {
  DeliveriesSegment,
  DeliveriesStatus,
  DeliveryCardItem,
} from '@/features/driver/Deliveries/hooks/useDeliveries';
import { spacing, useTheme } from '@/theme';
import type { DeliverySummary } from '@/types/models';
import {
  DELIVERY_LIST_EMPTY,
  DELIVERY_MESSAGES,
  DELIVERY_SEGMENTS,
  MAX_FONT_SCALE,
  PUSH_MESSAGES,
} from '@/utils/constant';

interface DeliveriesViewProps {
  status: DeliveriesStatus;
  segment: DeliveriesSegment;
  cards: DeliveryCardItem[];
  activeCount: number;
  subtitle: string;
  // Order number of the delivery just finished, shown as a success banner
  justDelivered: string | null;
  // Push is off: new deliveries would arrive silently
  notificationsDenied: boolean;
  onOpenSettings: () => void;
  onChangeSegment: (segment: DeliveriesSegment) => void;
  onOpen: (delivery: DeliverySummary) => void;
  onRetry: () => void;
}

export function DeliveriesView({
  status,
  segment,
  cards,
  activeCount,
  subtitle,
  justDelivered,
  notificationsDenied,
  onOpenSettings,
  onChangeSegment,
  onOpen,
  onRetry,
}: DeliveriesViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const options = DELIVERY_SEGMENTS.map(option => ({
    ...option,
    count: option.value === 'active' ? activeCount : undefined,
  }));
  const empty = DELIVERY_LIST_EMPTY[segment];

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing[2] }]}>
        <View style={styles.header}>
          <Text
            style={styles.title}
            accessibilityRole="header"
            maxFontSizeMultiplier={MAX_FONT_SCALE}>
            Deliveries
          </Text>
          <Text style={styles.subtitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {subtitle}
          </Text>
        </View>

        {notificationsDenied ? (
          <InlineAlert
            tone="warning"
            title={PUSH_MESSAGES.deniedTitle}
            actionLabel={PUSH_MESSAGES.openSettings}
            onAction={onOpenSettings}>
            {PUSH_MESSAGES.denied}
          </InlineAlert>
        ) : null}

        {status === 'loading' ? (
          <View style={styles.card}>
            <StateView kind="loading" rows={3} />
          </View>
        ) : status === 'error' ? (
          <View style={styles.card}>
            <StateView
              kind="error"
              title="We couldn't load your deliveries"
              message="Check your connection and try again."
              actionLabel="Try Again"
              onAction={onRetry}
            />
          </View>
        ) : (
          <>
            <SegmentedControl
              label="Deliveries"
              options={options}
              value={segment}
              onChange={onChangeSegment}
            />
            {justDelivered && segment === 'active' ? (
              <InlineAlert tone="success" title={DELIVERY_MESSAGES.deliveredTitle}>
                {`Order ${justDelivered} is marked delivered. The customer has been told.`}
              </InlineAlert>
            ) : null}
            {cards.length === 0 ? (
              <View style={styles.card}>
                <StateView kind="empty" icon="scooter" title={empty.title} message={empty.message} />
              </View>
            ) : (
              cards.map(item => (
                <DeliveryCard
                  key={item.delivery.id}
                  delivery={item.delivery}
                  isNew={item.isNew}
                  showAction={item.primary}
                  onAction={onOpen}
                  onOpen={onOpen}
                />
              ))
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
