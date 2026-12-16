import { StyleSheet } from 'react-native';
import { radius, shadow, size } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    pin: {
      ...shadow.pin,
      width: size.pin,
      height: size.pin,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 3,
      borderColor: colors.surface,
      backgroundColor: colors.primary,
    },
    // A position that stopped updating: grey and flat, so it does not look live
    stale: { backgroundColor: colors.inkSubtle, shadowOpacity: 0, elevation: 0 },
  });
