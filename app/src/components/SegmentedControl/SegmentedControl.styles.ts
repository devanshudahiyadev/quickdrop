import { StyleSheet } from 'react-native';
import { radius, shadow, size, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    track: {
      flexDirection: 'row',
      padding: spacing[1],
      gap: spacing[1],
      borderRadius: radius.md,
      backgroundColor: colors.surfaceSunken,
    },
    item: {
      flex: 1,
      minHeight: size.hit,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing[1],
      borderRadius: radius.sm,
    },
    selected: { ...shadow.card, backgroundColor: colors.surface },
    label: { ...type.subheadline, fontWeight: '600', color: colors.inkMuted },
    labelSelected: { color: colors.ink },
    count: { ...type.caption1, color: colors.inkSubtle },
  });
