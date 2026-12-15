import { StyleSheet } from 'react-native';
import { radius, size, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    wrap: { gap: spacing[2] },
    cells: { flexDirection: 'row', justifyContent: 'center', gap: spacing[3] },
    cell: {
      // Cells shrink on narrow screens (six cells plus gaps would overflow) but never grow past the design width
      flex: 1,
      maxWidth: size.otp,
      height: size.input + 6,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.lineStrong,
      backgroundColor: colors.surfaceSunken,
      alignItems: 'center',
      justifyContent: 'center',
    },
    active: { borderColor: colors.primary, borderWidth: 2 },
    errored: { borderColor: colors.danger },
    digit: { ...type.title2, color: colors.ink },
    // The real input sits invisibly over the cells so paste and SMS autofill keep working
    nativeInput: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0 },
    errorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing[1],
    },
    error: { ...type.footnote, color: colors.dangerInk },
  });
