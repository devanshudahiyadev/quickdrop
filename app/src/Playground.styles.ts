// TEMPORARY: styles for the component Playground
import { StyleSheet } from 'react-native';
import { radius, shadow, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { padding: spacing[4], gap: spacing[6] },
    title: { ...type.largeTitle, color: colors.ink },
    subtitle: { ...type.subheadline, color: colors.inkMuted },
    section: { gap: spacing[2] },
    sectionTitle: {
      ...type.caption2,
      color: colors.inkSubtle,
      textTransform: 'uppercase',
    },
    card: {
      ...shadow.card,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      overflow: 'hidden',
    },
    cardPad: { padding: spacing[4], gap: spacing[4] },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], alignItems: 'center' },
    stack: { gap: spacing[3] },
  });
