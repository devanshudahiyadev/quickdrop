import { StyleSheet } from 'react-native';
import { spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing[3],
      paddingVertical: spacing[3],
      paddingHorizontal: spacing[4],
    },
    pressed: { backgroundColor: colors.surfaceSunken },
    main: { flex: 1, gap: spacing[2] },
    top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
    title: { ...type.headline, color: colors.ink },
    total: { ...type.price, color: colors.ink },
    meta: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], flexWrap: 'wrap' },
    sub: { ...type.footnote, color: colors.inkMuted },
  });
