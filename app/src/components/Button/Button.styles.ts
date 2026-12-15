import { StyleSheet } from 'react-native';
import { radius, size, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    base: {
      minHeight: size.input,
      paddingHorizontal: spacing[5],
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: 'transparent',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing[2],
    },
    small: { minHeight: size.hit, paddingHorizontal: spacing[4] },
    block: { alignSelf: 'stretch' },
    primary: { backgroundColor: colors.primary },
    primaryPressed: { backgroundColor: colors.primaryPressed },
    secondary: { backgroundColor: colors.surface, borderColor: colors.lineStrong },
    secondaryPressed: { backgroundColor: colors.surfaceSunken },
    ghost: { backgroundColor: 'transparent' },
    ghostPressed: { backgroundColor: colors.primarySoft },
    danger: { backgroundColor: colors.surface, borderColor: colors.danger },
    dangerPressed: { backgroundColor: colors.dangerSoft },
    disabled: { backgroundColor: colors.surfaceSunken, borderColor: colors.line },
    text: { ...type.headline },
    textSmall: { ...type.subheadline, fontWeight: '600' },
    textPrimary: { color: colors.onPrimary },
    textSecondary: { color: colors.ink },
    textGhost: { color: colors.primary },
    textDanger: { color: colors.danger },
    textDisabled: { color: colors.inkSubtle },
  });
