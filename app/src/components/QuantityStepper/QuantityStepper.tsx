// Add pill at 0, then a - n + stepper
import { useMemo } from 'react';
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import { Icon } from '@/components/Icon/Icon';
import {
  STEP_HIT_SLOP,
  makeStyles,
} from '@/components/QuantityStepper/QuantityStepper.styles';
import { useTheme } from '@/theme';
import { MAX_QTY } from '@/utils/constant';

interface QuantityStepperProps {
  value: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  itemName?: string;
}

export function QuantityStepper({
  value,
  onChange,
  min = 0,
  max = MAX_QTY,
  itemName = 'item',
}: QuantityStepperProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const hitSlop = STEP_HIT_SLOP;

  const set = (next: number) => {
    const clamped = Math.max(min, Math.min(max, next));
    onChange?.(clamped);
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(`${itemName}, ${clamped}`);
    }
  };

  if (value <= 0) {
    return (
      <Pressable
        onPress={() => set(1)}
        hitSlop={hitSlop}
        accessibilityRole="button"
        accessibilityLabel={`Add one ${itemName}`}
        style={styles.add}>
        <Icon name="plus" color={colors.primaryInk} size={18} strokeWidth={2.5} />
        <Text style={styles.addText}>Add</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.stepper} accessibilityRole="none">
      <Pressable
        onPress={() => set(value - 1)}
        hitSlop={hitSlop}
        accessibilityRole="button"
        accessibilityLabel={`Remove one ${itemName}`}
        style={styles.step}>
        <Icon name="minus" color={colors.ink} size={16} strokeWidth={2.5} />
      </Pressable>
      <Text style={styles.value} accessibilityLiveRegion="polite">
        {value}
      </Text>
      <Pressable
        onPress={() => set(value + 1)}
        disabled={value >= max}
        hitSlop={hitSlop}
        accessibilityRole="button"
        accessibilityLabel={`Add one ${itemName}`}
        accessibilityState={{ disabled: value >= max }}
        style={[styles.step, value >= max && styles.stepDisabled]}>
        <Icon name="plus" color={colors.ink} size={16} strokeWidth={2.5} />
      </Pressable>
    </View>
  );
}
