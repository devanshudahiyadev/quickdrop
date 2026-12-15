// The one status vocabulary both roles see; always shows its word
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { makeStyles } from '@/components/StatusBadge/StatusBadge.styles';
import { useTheme } from '@/theme';
import type { DisplayStatus } from '@/types/models';
import { MAX_FONT_SCALE, STATUS_META } from '@/utils/constant';
import { toneColors } from '@/utils/helper';

interface StatusBadgeProps {
  status: DisplayStatus;
  label?: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(), []);
  const meta = STATUS_META[status];
  const tone = toneColors(colors, meta.tone);

  return (
    <View
      style={[styles.badge, { backgroundColor: tone.background }]}
      accessible
      accessibilityLabel={`Status: ${label ?? meta.label}`}>
      {meta.tone === 'warning' ? (
        <View style={[styles.dot, { backgroundColor: tone.accent }]} />
      ) : null}
      <Text
        style={[styles.text, { color: tone.text }]}
        maxFontSizeMultiplier={MAX_FONT_SCALE}>
        {label ?? meta.label}
      </Text>
    </View>
  );
}
