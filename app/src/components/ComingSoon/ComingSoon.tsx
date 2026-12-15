// Stand-in body for a screen whose feature is not built yet; each feature replaces it with its own screen
import { useMemo } from 'react';
import { View } from 'react-native';
import { makeStyles } from '@/components/ComingSoon/ComingSoon.styles';
import { StateView } from '@/components/StateView/StateView';
import { useTheme } from '@/theme';
import type { IconName } from '@/types/models';

interface ComingSoonProps {
  title: string;
  message?: string;
  icon?: IconName;
}

export function ComingSoon({ title, message, icon }: ComingSoonProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={styles.screen}>
      <StateView kind="empty" title={title} message={message} icon={icon} />
    </View>
  );
}
