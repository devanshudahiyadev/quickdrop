import { StyleSheet } from 'react-native';
import { spacing, type } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: {
      flexGrow: 1,
      paddingHorizontal: spacing[6],
      paddingTop: spacing[6],
      gap: spacing[8],
    },
    titles: { gap: spacing[2] },
    title: { ...type.largeTitle, color: colors.ink },
    subtitle: { ...type.body, color: colors.inkMuted },
    actions: { gap: spacing[2] },
    spacer: { flexGrow: 1 },
  });
