import { StyleSheet } from 'react-native';
import { spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    wrap: { gap: spacing[2] },
    line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
    label: { ...type.body, color: colors.inkMuted },
    amount: { ...type.price, color: colors.ink },
    total: {
      marginTop: spacing[2],
      paddingTop: spacing[3],
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.line,
    },
    totalLabel: { ...type.headline, color: colors.ink },
    totalAmount: { ...type.title1, color: colors.ink },
    noteRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
    note: { ...type.footnote, color: colors.inkMuted, flex: 1 },
  });
