import { StyleSheet } from 'react-native';
import { radius, size, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

// Visible circle is smaller than the 44 pt target; hitSlop makes up the difference
export const STEP_HIT_SLOP = 5;
const STEP_SIZE = size.hit - STEP_HIT_SLOP * 2;

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    add: {
      height: STEP_SIZE,
      paddingHorizontal: spacing[3],
      borderRadius: radius.full,
      backgroundColor: colors.primarySoft,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing[1],
    },
    addText: { ...type.subheadline, fontWeight: '600', color: colors.primaryInk },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing[2],
      borderRadius: radius.full,
      backgroundColor: colors.surfaceSunken,
      padding: spacing[1] / 2,
    },
    step: {
      width: STEP_SIZE,
      height: STEP_SIZE,
      borderRadius: radius.full,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepDisabled: { opacity: 0.4 },
    value: {
      ...type.headline,
      color: colors.ink,
      minWidth: spacing[5],
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    },
  });
