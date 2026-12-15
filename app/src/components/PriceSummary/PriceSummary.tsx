// Checkout breakdown; every amount comes back from the server, never from the cart
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Icon } from '@/components/Icon/Icon';
import { makeStyles } from '@/components/PriceSummary/PriceSummary.styles';
import { useTheme } from '@/theme';
import type { Cents } from '@/types/models';
import { MAX_FONT_SCALE } from '@/utils/constant';
import { money } from '@/utils/helper';

interface PriceSummaryProps {
  lines: { label: string; amountCents: Cents }[];
  totalCents: Cents;
  totalLabel?: string;
  note?: string;
}

export function PriceSummary({
  lines,
  totalCents,
  totalLabel = 'Total',
  note,
}: PriceSummaryProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <View style={styles.wrap}>
      {lines.map(line => (
        <View
          key={line.label}
          style={styles.line}
          accessible
          accessibilityLabel={`${line.label}, ${money(line.amountCents)}`}>
          <Text style={styles.label} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {line.label}
          </Text>
          <Text style={styles.amount} maxFontSizeMultiplier={MAX_FONT_SCALE}>
            {money(line.amountCents)}
          </Text>
        </View>
      ))}
      <View
        style={[styles.line, styles.total]}
        accessible
        accessibilityLabel={`${totalLabel}, ${money(totalCents)}`}>
        <Text style={styles.totalLabel} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {totalLabel}
        </Text>
        <Text style={styles.totalAmount} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {money(totalCents)}
        </Text>
      </View>
      {note ? (
        <View style={styles.noteRow}>
          <Icon name="lock" color={colors.inkMuted} size={14} />
          <Text style={styles.note}>{note}</Text>
        </View>
      ) : null}
    </View>
  );
}
