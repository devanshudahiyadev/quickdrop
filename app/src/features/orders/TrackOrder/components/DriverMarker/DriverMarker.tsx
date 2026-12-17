// The driver on the map. Each new position is reached by gliding, not jumping.
import { useEffect, useMemo, useRef } from 'react';
import type { ComponentType, ReactNode } from 'react';
import { View } from 'react-native';
import { AnimatedRegion, MarkerAnimated } from 'react-native-maps';
import type { MapMarkerProps } from 'react-native-maps';
import { Icon } from '@/components';
import { makeStyles } from '@/features/orders/TrackOrder/components/DriverMarker/DriverMarker.styles';
import { useTheme } from '@/theme';
import type { GeoPoint } from '@/types/models';
import { DRIVER_MOVE_MS } from '@/utils/constant';

// The library's type for the animated marker leaves out `children` and the animated coordinate
const AnimatedMarker = MarkerAnimated as unknown as ComponentType<
  Omit<MapMarkerProps, 'coordinate'> & { coordinate: AnimatedRegion; children?: ReactNode }
>;

interface DriverMarkerProps {
  position: GeoPoint;
  stale: boolean;
}

export function DriverMarker({ position, stale }: DriverMarkerProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  // Created once: building an AnimatedRegion on every render would allocate a new one each time
  const regionRef = useRef<AnimatedRegion | null>(null);
  if (regionRef.current === null) {
    regionRef.current = new AnimatedRegion({
      latitude: position.lat,
      longitude: position.lng,
      latitudeDelta: 0,
      longitudeDelta: 0,
    });
  }
  const region = regionRef.current;

  useEffect(() => {
    region
      .timing({
        latitude: position.lat,
        longitude: position.lng,
        latitudeDelta: 0,
        longitudeDelta: 0,
        duration: DRIVER_MOVE_MS,
        // Required by the library's type; the library sets each coordinate's own target itself
        toValue: 0,
        useNativeDriver: false,
      })
      .start();
  }, [region, position.lat, position.lng]);

  return (
    <AnimatedMarker
      coordinate={region}
      anchor={{ x: 0.5, y: 0.5 }}
      accessibilityLabel={stale ? 'Driver, last known position' : 'Driver'}>
      <View style={[styles.pin, stale && styles.stale]}>
        <Icon name="scooter" color={colors.onPrimary} size={18} />
      </View>
    </AnimatedMarker>
  );
}
