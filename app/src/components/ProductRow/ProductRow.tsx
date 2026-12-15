// One product on the Shop screen: tinted tile, name, unit and price, add stepper
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Icon } from '@/components/Icon/Icon';
import { makeStyles } from '@/components/ProductRow/ProductRow.styles';
import { QuantityStepper } from '@/components/QuantityStepper/QuantityStepper';
import { useTheme } from '@/theme';
import type { Product } from '@/types/models';
import { MAX_FONT_SCALE, MAX_QTY } from '@/utils/constant';
import { money, thumbToneFor, toneColors } from '@/utils/helper';

interface ProductRowProps {
  product: Product;
  qty: number;
  onChange?: (qty: number) => void;
  max?: number;
  disabled?: boolean;
}

export function ProductRow({
  product,
  qty,
  onChange,
  max = MAX_QTY,
  disabled,
}: ProductRowProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const tone = toneColors(colors, thumbToneFor(product.id));

  return (
    <View
      style={[styles.row, disabled && styles.disabled]}
      pointerEvents={disabled ? 'none' : 'auto'}>
      <View
        style={[styles.thumb, { backgroundColor: tone.background }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <Icon name={product.icon ?? 'bag'} color={tone.text} size={22} />
      </View>
      <View style={styles.main}>
        <Text style={styles.name} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {product.name}
        </Text>
        <Text style={styles.meta} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {product.unit ? `${product.unit} · ` : ''}
          <Text style={styles.price}>{money(product.priceCents)}</Text>
        </Text>
      </View>
      <QuantityStepper
        value={qty}
        onChange={onChange}
        itemName={product.name}
        max={max}
      />
    </View>
  );
}
