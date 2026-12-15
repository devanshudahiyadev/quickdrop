import { StyleSheet } from 'react-native';
import { radius, shadow, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { padding: spacing[4], gap: spacing[4] },
    group: { gap: spacing[2] },
    groupLabel: {
      ...type.caption2,
      color: colors.inkSubtle,
      marginHorizontal: spacing[1],
    },
    card: {
      ...shadow.card,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      overflow: 'hidden',
    },
    cardPad: { padding: spacing[4] },
    address: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[3], padding: spacing[4] },
    addressText: { ...type.body, color: colors.ink, flex: 1 },
    line: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing[3],
      paddingVertical: spacing[3],
      paddingHorizontal: spacing[4],
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.line,
    },
    lineText: { ...type.subheadline, color: colors.ink, flexShrink: 1 },
    lineAmount: { ...type.subheadline, color: colors.ink, fontVariant: ['tabular-nums'] },
    footer: {
      backgroundColor: colors.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.line,
      paddingHorizontal: spacing[4],
      paddingTop: spacing[3],
      gap: spacing[2],
    },
    footerNote: { ...type.footnote, color: colors.inkSubtle, textAlign: 'center' },
  });
