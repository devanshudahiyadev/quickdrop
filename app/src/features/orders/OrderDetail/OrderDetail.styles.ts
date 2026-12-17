import { StyleSheet } from 'react-native';
import { radius, shadow, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: {
      padding: spacing[4],
      paddingBottom: spacing[6],
      gap: spacing[4],
    },
    head: { gap: spacing[2], paddingHorizontal: spacing[1] },
    headRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing[3],
    },
    headline: { ...type.title2, flexShrink: 1, color: colors.ink },
    subline: { ...type.subheadline, color: colors.inkMuted },
    card: {
      ...shadow.card,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      overflow: 'hidden',
    },
    cardPad: { padding: spacing[4] },
    timeline: { padding: spacing[4] },
    itemRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing[3],
      paddingVertical: spacing[3],
      paddingHorizontal: spacing[4],
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.line,
    },
    itemLabel: { ...type.subheadline, flexShrink: 1, color: colors.ink },
    itemAmount: {
      ...type.subheadline,
      color: colors.ink,
      fontVariant: ['tabular-nums'],
    },
    hint: {
      ...type.footnote,
      color: colors.inkMuted,
      paddingHorizontal: spacing[1],
    },
  });
