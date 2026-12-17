// Order Detail UI: props in, callbacks out
import { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  Button,
  InlineAlert,
  PriceSummary,
  StateView,
  StatusBadge,
  StatusTimeline,
} from '@/components';
import { makeStyles } from '@/features/orders/OrderDetail/OrderDetail.styles';
import type {
  OrderDetailAlert,
  OrderDetailStatus,
} from '@/features/orders/OrderDetail/hooks/useOrderDetail';
import { useTheme } from '@/theme';
import type { Cents, DisplayStatus } from '@/types/models';
import { MAX_FONT_SCALE, ORDER_MESSAGES } from '@/utils/constant';
import { money } from '@/utils/helper';

interface OrderDetailViewProps {
  status: OrderDetailStatus;
  badgeStatus: DisplayStatus | null;
  headline: string;
  subline: string;
  alert: OrderDetailAlert | null;
  canTrack: boolean;
  canCancel: boolean;
  times: Partial<
    Record<'confirmed' | 'assigned' | 'picked_up' | 'delivered', string>
  >;
  cancelNote?: string;
  items: { id: string; label: string; amountCents: Cents }[];
  summaryLines: { label: string; amountCents: Cents }[];
  totalCents: Cents;
  totalLabel: string;
  onTrack: () => void;
  onRetry: () => void;
}

export function OrderDetailView({
  status,
  badgeStatus,
  headline,
  subline,
  alert,
  canTrack,
  canCancel,
  times,
  cancelNote,
  items,
  summaryLines,
  totalCents,
  totalLabel,
  onTrack,
  onRetry,
}: OrderDetailViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  if (status !== 'ready' || !badgeStatus) {
    return (
      <View style={styles.screen}>
        {status === 'loading' ? (
          <StateView kind="loading" rows={4} />
        ) : status === 'notFound' ? (
          <StateView kind="empty" icon="box" title={ORDER_MESSAGES.notFound} />
        ) : (
          <StateView
            kind="error"
            title="We couldn't load this order"
            message="Check your connection and try again."
            actionLabel="Try Again"
            onAction={onRetry}
          />
        )}
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.head}>
          <View style={styles.headRow}>
            <Text
              style={styles.headline}
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SCALE}
            >
              {headline}
            </Text>
            <StatusBadge status={badgeStatus} />
          </View>
          <Text style={styles.subline} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {subline}
          </Text>
        </View>

        {alert ? (
          <InlineAlert tone={alert.tone} title={alert.title}>
            {alert.message}
          </InlineAlert>
        ) : null}

        {canTrack ? (
          <Button variant="primary" icon="pin" block onPress={onTrack}>
            Track Driver
          </Button>
        ) : null}

        <View style={[styles.card, styles.timeline]}>
          <StatusTimeline
            status={badgeStatus}
            times={times}
            cancelNote={cancelNote}
          />
        </View>

        <View style={styles.card}>
          {items.map(item => (
            <View
              key={item.id}
              style={styles.itemRow}
              accessible
              accessibilityLabel={`${item.label}, ${money(item.amountCents)}`}
            >
              <Text
                style={styles.itemLabel}
                maxFontSizeMultiplier={MAX_FONT_SCALE}
              >
                {item.label}
              </Text>
              <Text
                style={styles.itemAmount}
                maxFontSizeMultiplier={MAX_FONT_SCALE}
              >
                {money(item.amountCents)}
              </Text>
            </View>
          ))}
          <View style={styles.cardPad}>
            <PriceSummary
              lines={summaryLines}
              totalCents={totalCents}
              totalLabel={totalLabel}
            />
          </View>
        </View>

        {canCancel ? (
          <Text style={styles.hint} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {ORDER_MESSAGES.cancelHint}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}
