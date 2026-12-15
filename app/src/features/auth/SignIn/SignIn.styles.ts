import { StyleSheet } from 'react-native';
import { radius, spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: {
      flexGrow: 1,
      paddingHorizontal: spacing[6],
      gap: spacing[8],
    },
    header: { gap: spacing[4] },
    titles: { gap: spacing[2] },
    title: { ...type.largeTitle, color: colors.ink },
    subtitle: { ...type.body, color: colors.inkMuted },
    fields: { gap: spacing[5] },
    actions: { gap: spacing[3] },
    hint: { ...type.footnote, color: colors.inkMuted, textAlign: 'center' },
    spacer: { flexGrow: 1 },
    testAccounts: {
      padding: spacing[3] + spacing[1] / 2,
      borderRadius: radius.lg,
      backgroundColor: colors.surfaceSunken,
    },
    testAccountsText: { ...type.footnote, color: colors.inkMuted },
    testAccountsStrong: { color: colors.ink, fontWeight: '600' },
  });
