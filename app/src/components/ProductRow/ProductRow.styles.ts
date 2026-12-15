import { StyleSheet } from 'react-native';
import { radius, size, spacing, type } from '@/theme';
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
    disabled: { opacity: 0.5 },
    thumb: {
      width: size.thumb,
      height: size.thumb,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    main: { flex: 1, gap: spacing[1] / 2 },
    name: { ...type.headline, color: colors.ink },
    meta: { ...type.footnote, color: colors.inkMuted },
    price: { ...type.footnote, color: colors.inkMuted, fontVariant: ['tabular-nums'] },
  });
