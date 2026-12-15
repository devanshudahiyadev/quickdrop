import { StyleSheet } from 'react-native';
import { radius, spacing, type } from '@/theme';

const DOT = spacing[2];

export const makeStyles = () =>
  StyleSheet.create({
    badge: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing[1] + spacing[1] / 2,
      paddingVertical: spacing[1] / 2,
      paddingHorizontal: spacing[2],
      borderRadius: radius.sm,
    },
    dot: { width: DOT, height: DOT, borderRadius: radius.full },
    text: { ...type.caption1 },
  });
