// Item count and subtotal with the checkout button; the screen decides where it floats
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Button } from '@/components/Button/Button';
import { makeStyles } from '@/components/CartBar/CartBar.styles';
import { useTheme } from '@/theme';
import type { Cents } from '@/types/models';
import { MAX_FONT_SCALE } from '@/utils/constant';
import { itemsLabel, money } from '@/utils/helper';

interface CartBarProps {
  count: number;
  // Display only: the server recomputes every amount
  totalCents: Cents;
  label?: string;
  note?: string;
  onPress?: () => void;
  loading?: boolean;
  disabled?: boolean;
}

export function CartBar({
  count,
  totalCents,
  label = 'Checkout',
  note,
  onPress,
  loading,
  disabled,
}: CartBarProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={styles.bar}>
      <View
        style={styles.info}
        accessible
        accessibilityLabel={`${itemsLabel(count)}, ${money(totalCents)}${note ? `, ${note}` : ''}`}>
        <Text style={styles.count} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {itemsLabel(count)}
        </Text>
        <Text style={styles.total} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {money(totalCents)}
          {note ? <Text style={styles.note}>{` ${note}`}</Text> : null}
        </Text>
      </View>
      <Button onPress={onPress} loading={loading} disabled={disabled}>
        {label}
      </Button>
    </View>
  );
}
