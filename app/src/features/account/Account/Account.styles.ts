import { StyleSheet } from 'react-native';
import { radius, shadow, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg, padding: spacing[4], gap: spacing[6] },
    card: {
      ...shadow.card,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: spacing[4],
      gap: spacing[1],
    },
    name: { ...type.title2, color: colors.ink },
    meta: { ...type.subheadline, color: colors.inkMuted },
  });
