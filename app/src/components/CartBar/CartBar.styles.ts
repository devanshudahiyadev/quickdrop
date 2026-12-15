import { StyleSheet } from 'react-native';
import { radius, shadow, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    bar: {
      ...shadow.bar,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      paddingVertical: spacing[3],
      paddingHorizontal: spacing[4],
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing[3],
    },
    info: { flex: 1, gap: spacing[1] / 2 },
    count: { ...type.footnote, color: colors.inkMuted },
    total: { ...type.price, color: colors.ink },
    note: { ...type.footnote, color: colors.inkMuted, fontWeight: '400' },
  });
