import { StyleSheet } from 'react-native';
import { radius, shadow, spacing, type } from '@/theme';
import type { Colors } from '@/theme';
import { DROPOFF_MAP_HEIGHT } from '@/utils/constant';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    scroll: { flex: 1 },
    content: { paddingBottom: spacing[6], gap: spacing[4] },
    map: { height: DROPOFF_MAP_HEIGHT },
    body: { paddingHorizontal: spacing[4], gap: spacing[4] },
    drop: { gap: spacing[2] },
    dropHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing[3],
    },
    label: { ...type.caption2, color: colors.inkSubtle },
    address: { ...type.title2, color: colors.ink },
    sub: { ...type.subheadline, color: colors.inkMuted },
    card: {
      ...shadow.card,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      overflow: 'hidden',
      paddingBottom: spacing[2],
    },
    cardLabel: {
      ...type.caption2,
      color: colors.inkSubtle,
      paddingHorizontal: spacing[4],
      paddingTop: spacing[3],
      paddingBottom: spacing[2],
    },
    itemRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing[3],
      paddingHorizontal: spacing[4],
      paddingVertical: spacing[2],
    },
    itemName: { ...type.body, flexShrink: 1, color: colors.ink },
    itemQty: { ...type.body, color: colors.inkMuted },
    bar: {
      paddingHorizontal: spacing[4],
      paddingTop: spacing[3],
      backgroundColor: colors.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.line,
    },
  });
