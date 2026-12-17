import { StyleSheet } from 'react-native';
import { radius, shadow, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { paddingHorizontal: spacing[4], paddingBottom: spacing[6], gap: spacing[3] },
    header: { gap: spacing[1], paddingHorizontal: spacing[1], paddingBottom: spacing[2] },
    title: { ...type.largeTitle, color: colors.ink },
    subtitle: { ...type.subheadline, color: colors.inkMuted },
    card: {
      ...shadow.card,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      overflow: 'hidden',
    },
  });
