import { StyleSheet } from 'react-native';
import { radius, spacing, type } from '@/theme';

export const makeStyles = () =>
  StyleSheet.create({
    alert: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing[3],
      padding: spacing[4],
      borderRadius: radius.lg,
    },
    body: { flex: 1, gap: spacing[1] },
    title: { ...type.headline },
    text: { ...type.callout },
    listText: { flex: 1 },
    listItem: { flexDirection: 'row', gap: spacing[2] },
    actions: { flexDirection: 'row', gap: spacing[2], marginTop: spacing[2], flexWrap: 'wrap' },
  });
