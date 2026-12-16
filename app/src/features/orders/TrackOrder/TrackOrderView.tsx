// Track Order UI: props in, callbacks out
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, StateView, StatusBadge, StatusTimeline } from '@/components';
import { DriverMarker } from '@/features/orders/TrackOrder/components/DriverMarker/DriverMarker';
import type { TrackOrderStatus } from '@/features/orders/TrackOrder/hooks/useTrackOrder';
import { makeStyles } from '@/features/orders/TrackOrder/TrackOrder.styles';
import { spacing, useTheme } from '@/theme';
import type { DisplayStatus, GeoPoint } from '@/types/models';
import {
  MAX_FONT_SCALE,
  ROUTE_CASING_WIDTH,
  ROUTE_LINE_WIDTH,
  TRACK_MESSAGES,
} from '@/utils/constant';
import { mapStyle } from '@/utils/helper';

interface TrackOrderViewProps {
  status: TrackOrderStatus;
  badgeStatus: DisplayStatus | null;
  driver: GeoPoint | null;
  dropoff: GeoPoint | null;
  stale: boolean;
  chip: string;
  etaLabel: string;
  eta: string;
  driverTitle: string;
  driverInitials: string;
  orderLine: string;
  times: Partial<Record<'confirmed' | 'assigned' | 'picked_up' | 'delivered', string>>;
  onBack: () => void;
  onRetry: () => void;
}

const toLatLng = (point: GeoPoint) => ({ latitude: point.lat, longitude: point.lng });

export function TrackOrderView({
  status,
  badgeStatus,
  driver,
  dropoff,
  stale,
  chip,
  etaLabel,
  eta,
  driverTitle,
  driverInitials,
  orderLine,
  times,
  onBack,
  onRetry,
}: TrackOrderViewProps) {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const googleStyle = useMemo(() => mapStyle(colors), [colors]);
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);
  const [sheetHeight, setSheetHeight] = useState(0);
  // Once the customer moves the map themselves, the camera stops following the driver
  const dragged = useRef(false);

  const driverLat = driver?.lat;
  const driverLng = driver?.lng;
  const dropLat = dropoff?.lat;
  const dropLng = dropoff?.lng;
  useEffect(() => {
    const points = [driver, dropoff].filter((point): point is GeoPoint => point !== null);
    if (dragged.current || points.length === 0 || sheetHeight === 0) {
      return;
    }
    // Leave room for the sheet at the bottom so neither marker hides behind it
    mapRef.current?.fitToCoordinates(points.map(toLatLng), {
      edgePadding: {
        top: insets.top + spacing[10],
        right: spacing[8],
        bottom: sheetHeight + spacing[8],
        left: spacing[8],
      },
      animated: true,
    });
    // The points are read through their coordinates so an identical position does not re-fit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driverLat, driverLng, dropLat, dropLng, sheetHeight, insets.top]);

  const back = (
    <Pressable
      onPress={onBack}
      accessibilityRole="button"
      accessibilityLabel={TRACK_MESSAGES.backToOrder}
      style={[styles.back, { top: insets.top + spacing[2] }]}>
      <Icon name="back" color={colors.primary} size={22} strokeWidth={2.25} />
    </Pressable>
  );

  if (status !== 'ready' || !badgeStatus) {
    return (
      <View style={styles.state}>
        {status === 'loading' ? (
          <StateView kind="loading" rows={3} />
        ) : status === 'notFound' ? (
          <StateView kind="empty" icon="box" title={TRACK_MESSAGES.notFound} />
        ) : (
          <StateView
            kind="error"
            title="We couldn't load this order"
            message="Check your connection and try again."
            actionLabel="Try Again"
            onAction={onRetry}
          />
        )}
        {back}
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <MapView
        ref={mapRef}
        style={styles.map}
        userInterfaceStyle={isDark ? 'dark' : 'light'}
        customMapStyle={googleStyle}
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        onPanDrag={() => {
          dragged.current = true;
        }}>
        {driver && dropoff ? (
          <>
            {/* A straight line, not a road route: a light casing under a coloured line, as in the design */}
            <Polyline
              coordinates={[toLatLng(driver), toLatLng(dropoff)]}
              strokeColor={colors.surface}
              strokeWidth={ROUTE_CASING_WIDTH}
              lineCap="round"
            />
            <Polyline
              coordinates={[toLatLng(driver), toLatLng(dropoff)]}
              strokeColor={stale ? colors.inkSubtle : colors.primary}
              strokeWidth={ROUTE_LINE_WIDTH}
              lineCap="round"
            />
          </>
        ) : null}
        {dropoff ? (
          <Marker
            coordinate={toLatLng(dropoff)}
            anchor={{ x: 0.5, y: 0.5 }}
            accessibilityLabel="Drop-off">
            <View style={styles.destPin}>
              <View style={styles.destDot} />
            </View>
          </Marker>
        ) : null}
        {driver ? <DriverMarker position={driver} stale={stale} /> : null}
      </MapView>

      {back}
      <View style={[styles.chipWrap, { top: insets.top + spacing[3] }]} pointerEvents="none">
        <View style={styles.chip} accessibilityLiveRegion="polite">
          <Text
            style={[styles.chipText, stale && styles.chipTextStale]}
            maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {chip}
          </Text>
        </View>
      </View>

      <View
        style={[styles.sheet, { paddingBottom: insets.bottom + spacing[4] }]}
        onLayout={event => setSheetHeight(event.nativeEvent.layout.height)}>
        <View style={styles.grabber} />
        <View style={styles.etaRow}>
          <View accessible accessibilityLabel={`${etaLabel} ${eta}`}>
            <Text style={styles.etaLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {etaLabel}
            </Text>
            <Text style={styles.eta} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {eta}
            </Text>
          </View>
          <StatusBadge status={badgeStatus} />
        </View>
        <View style={styles.driverRow} accessible accessibilityLabel={`${driverTitle}. ${orderLine}`}>
          <View style={styles.avatar}>
            {driverInitials ? (
              <Text style={styles.avatarText}>{driverInitials}</Text>
            ) : (
              <Icon name="scooter" color={colors.primaryInk} size={20} />
            )}
          </View>
          <View style={styles.driverText}>
            <Text style={styles.driverTitle} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {driverTitle}
            </Text>
            <Text style={styles.orderLine} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {orderLine}
            </Text>
          </View>
        </View>
        <StatusTimeline status={badgeStatus} times={times} />
      </View>
    </View>
  );
}
