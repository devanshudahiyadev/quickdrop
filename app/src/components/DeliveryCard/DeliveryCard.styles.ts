import { StyleSheet } from 'react-native';
import { radius, shadow, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    card: {
      ...shadow.card,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: 2,
      borderColor: 'transparent',
      padding: spacing[4],
      gap: spacing[3],
    },
    isNew: { borderColor: colors.primary },
    head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing[2] },
    idRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], flex: 1 },
    number: { ...type.headline, color: colors.ink },
    newTag: {
      ...type.caption1,
      color: colors.primaryInk,
      backgroundColor: colors.primarySoft,
      borderRadius: radius.sm,
      paddingHorizontal: spacing[2],
      paddingVertical: spacing[1] / 2,
      overflow: 'hidden',
    },
    address: { flexDirection: 'row', gap: spacing[3], alignItems: 'flex-start' },
    addressText: { flex: 1, gap: spacing[1] / 2 },
    street: { ...type.body, color: colors.ink },
    sub: { ...type.footnote, color: colors.inkMuted },
    actions: { gap: spacing[2] },
  });
