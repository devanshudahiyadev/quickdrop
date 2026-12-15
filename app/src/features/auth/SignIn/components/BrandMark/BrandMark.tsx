// The QuickDrop mark: a yellow drop on a cobalt square
import { useMemo } from 'react';
import { View } from 'react-native';
import { makeStyles } from '@/features/auth/SignIn/components/BrandMark/BrandMark.styles';
import { useTheme } from '@/theme';

export function BrandMark() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View
      style={styles.mark}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View style={styles.drop} />
    </View>
  );
}
