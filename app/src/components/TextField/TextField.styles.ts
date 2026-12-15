import { StyleSheet } from 'react-native';
import { radius, size, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    field: { gap: spacing[1] },
    label: { ...type.subheadline, color: colors.inkMuted },
    inputWrap: {
      minHeight: size.input,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.lineStrong,
      backgroundColor: colors.surfaceSunken,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing[3],
      gap: spacing[2],
    },
    focused: { borderColor: colors.primary, borderWidth: 2 },
    errored: { borderColor: colors.danger },
    input: { ...type.body, color: colors.ink, flex: 1, paddingVertical: spacing[2] },
    hint: { ...type.footnote, color: colors.inkMuted },
    errorRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
    error: { ...type.footnote, color: colors.dangerInk, flex: 1 },
  });
