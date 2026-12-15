import { StyleSheet } from 'react-native';
import { radius, spacing } from '@/theme';
import type { Colors } from '@/theme';

const MARK = spacing[10] + spacing[2];

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    mark: {
      width: MARK,
      height: MARK,
      borderRadius: radius.lg,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // The drop: a round shape with one square corner, turned to point down
    drop: {
      width: spacing[5],
      height: spacing[5],
      borderRadius: radius.full,
      borderBottomLeftRadius: 0,
      backgroundColor: colors.accent,
      transform: [{ rotate: '-45deg' }],
    },
  });
