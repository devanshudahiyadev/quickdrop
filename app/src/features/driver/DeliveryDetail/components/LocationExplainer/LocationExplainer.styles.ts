import { StyleSheet } from 'react-native';
import { radius, shadow, spacing, type } from '@/theme';
import type { Colors } from '@/theme';
import { SHEET_GRABBER } from '@/utils/constant';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.scrim },
    sheet: {
      ...shadow.sheet,
      backgroundColor: colors.surface,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      paddingHorizontal: spacing[5],
      paddingTop: spacing[2],
      gap: spacing[3],
    },
    grabber: {
      alignSelf: 'center',
      width: SHEET_GRABBER.width,
      height: SHEET_GRABBER.height,
      borderRadius: radius.full,
      backgroundColor: colors.lineStrong,
      opacity: 0.5,
    },
    title: { ...type.title2, color: colors.ink },
    body: { ...type.callout, color: colors.inkMuted },
    hint: { ...type.callout, color: colors.ink, fontWeight: '600' },
    actions: { gap: spacing[2], paddingTop: spacing[2] },
  });
