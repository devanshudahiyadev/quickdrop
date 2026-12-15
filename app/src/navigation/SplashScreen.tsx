// Shown while the stored session is read and checked, before any tree is chosen
import { useMemo } from 'react';
import { View } from 'react-native';
import { StateView } from '@/components';
import { useTheme } from '@/theme';
import { makeStyles } from '@/navigation/SplashScreen.styles';

export function SplashScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={styles.screen}>
      <StateView kind="loading" rows={3} />
    </View>
  );
}
