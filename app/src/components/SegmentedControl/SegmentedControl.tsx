// Two or three mutually exclusive views of one list (e.g. Current / Past)
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { makeStyles } from '@/components/SegmentedControl/SegmentedControl.styles';
import { useTheme } from '@/theme';
import { MAX_FONT_SCALE } from '@/utils/constant';

interface SegmentedControlProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={
              option.count != null ? `${option.label}, ${option.count}` : option.label
            }
            accessibilityState={{ checked: selected }}
            style={[styles.item, selected && styles.selected]}>
            <Text
              style={[styles.label, selected && styles.labelSelected]}
              maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {option.label}
            </Text>
            {option.count != null ? (
              <Text style={styles.count} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {option.count}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
