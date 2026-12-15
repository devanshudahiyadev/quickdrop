import { StyleSheet } from 'react-native';
import { spacing } from '@/theme';
import type { Colors } from '@/theme';

export const makeStyles = (colors: Colors) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: spacing[4], gap: spacing[2] },
  });
