// Delivery Detail UI: props in, callbacks out
import { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, InlineAlert, StateView, StatusBadge } from '@/components';
import { makeStyles } from '@/features/driver/DeliveryDetail/DeliveryDetail.styles';
import type { DeliveryDetailStatus } from '@/features/driver/DeliveryDetail/hooks/useDeliveryDetail';
import { spacing, useTheme } from '@/theme';
import type { DeliveryItem, DeliveryStatus, GeoPoint, IconName } from '@/types/models';
import { DELIVERY_MESSAGES, DROPOFF_MAP_DELTA, MAX_FONT_SCALE } from '@/utils/constant';

interface DeliveryDetailViewProps {
  status: DeliveryDetailStatus;
  badgeStatus?: DeliveryStatus;
  address: string;
  sub: string;
  items: DeliveryItem[];
  // Null when the server gives no position (delivered or cancelled): no map is drawn
  dropoff: GeoPoint | null;
  alert: { tone: 'danger' | 'warning'; title: string; message: string } | null;
  action: { label: string; icon: IconName } | null;
  advancing: boolean;
  onAdvance: () => void;
  onRetry: () => void;
}

export function DeliveryDetailView({
  status,
  badgeStatus,
  address,
  sub,
  items,
  dropoff,
  alert,
  action,
  advancing,
  onAdvance,
  onRetry,
}: DeliveryDetailViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();

  if (status !== 'ready' || !badgeStatus) {
    return (
      <View style={styles.screen}>
        {status === 'loading' ? (
          <StateView kind="loading" rows={4} />
        ) : status === 'notFound' ? (
          <StateView kind="empty" icon="box" title={DELIVERY_MESSAGES.notFound} />
        ) : (
          <StateView
            kind="error"
            title="We couldn't load this delivery"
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
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {dropoff ? (
          <View
            style={styles.map}
            accessible
            accessibilityLabel={`Map showing the drop-off at ${address}`}>
            <MapView
              style={styles.map}
              initialRegion={{
                latitude: dropoff.lat,
                longitude: dropoff.lng,
                latitudeDelta: DROPOFF_MAP_DELTA,
                longitudeDelta: DROPOFF_MAP_DELTA,
              }}
              scrollEnabled={false}
              zoomEnabled={false}
              rotateEnabled={false}
              pitchEnabled={false}
              importantForAccessibility="no-hide-descendants">
              <Marker coordinate={{ latitude: dropoff.lat, longitude: dropoff.lng }} />
            </MapView>
          </View>
        ) : null}

        <View style={styles.body}>
          <View style={styles.drop}>
            <View style={styles.dropHead}>
              <Text style={styles.label} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                DROP-OFF
              </Text>
              <StatusBadge status={badgeStatus} />
            </View>
            <Text
              style={styles.address}
              accessibilityRole="header"
              maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {address}
            </Text>
            <Text style={styles.sub} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {sub}
            </Text>
          </View>

          {alert ? (
            <InlineAlert tone={alert.tone} title={alert.title}>
              {alert.message}
            </InlineAlert>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.cardLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              ITEMS
            </Text>
            {items.map(item => (
              <View
                key={item.name}
                style={styles.itemRow}
                accessible
                accessibilityLabel={`${item.name}, quantity ${item.quantity}`}>
                <Text style={styles.itemName} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {item.name}
                </Text>
                <Text style={styles.itemQty} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                  {`× ${item.quantity}`}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {action ? (
        <View style={[styles.bar, { paddingBottom: insets.bottom + spacing[3] }]}>
          <Button block icon={action.icon} loading={advancing} onPress={onAdvance}>
            {action.label}
          </Button>
        </View>
      ) : null}
    </View>
  );
}
