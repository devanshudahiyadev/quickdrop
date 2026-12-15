import { StyleSheet } from 'react-native';
import { radius, shadow, size, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

// Room under the list for the floating cart bar (button height, its padding and the gap above it)
export const CART_BAR_SPACE = size.input + spacing[3] * 2 + spacing[2];

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { paddingHorizontal: spacing[4], gap: spacing[3] },
    header: { gap: spacing[1], paddingHorizontal: spacing[1], paddingBottom: spacing[2] },
    title: { ...type.largeTitle, color: colors.ink },
    subtitle: { ...type.subheadline, color: colors.inkMuted },
    meta: { ...type.footnote, color: colors.inkMuted, marginHorizontal: spacing[1] },
    card: {
      ...shadow.card,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      overflow: 'hidden',
    },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line },
    // The screen already ends at the tab bar, so only the small gap above it is needed
    cartBar: { position: 'absolute', left: spacing[3], right: spacing[3], bottom: spacing[2] },
  });
