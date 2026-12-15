import { StyleSheet } from 'react-native';
import { radius, size, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    list: { gap: spacing[2] },
    skelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing[3],
      paddingVertical: spacing[3],
      paddingHorizontal: spacing[4],
    },
    skel: { backgroundColor: colors.surfaceSunken },
    thumb: { width: size.thumb, height: size.thumb, borderRadius: radius.md },
    lines: { flex: 1, gap: spacing[2] },
    line: { height: spacing[3], borderRadius: radius.sm },
    lineShort: { width: '35%' },
    state: { alignItems: 'center', gap: spacing[3], padding: spacing[8] },
    iconCircle: {
      width: size.thumb,
      height: size.thumb,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surfaceSunken,
    },
    iconCircleError: { backgroundColor: colors.dangerSoft },
    title: { ...type.title3, color: colors.ink, textAlign: 'center' },
    message: { ...type.callout, color: colors.inkMuted, textAlign: 'center' },
  });
