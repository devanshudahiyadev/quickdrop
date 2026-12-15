// Checkout UI: props in, callbacks out
import { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, InlineAlert, PriceSummary, StateView } from '@/components';
import { makeStyles } from '@/features/shop/Checkout/Checkout.styles';
import type {
  CheckoutAlert,
  CheckoutLine,
  CheckoutStatus,
} from '@/features/shop/Checkout/hooks/useCheckout';
import { spacing, useTheme } from '@/theme';
import type { Cents } from '@/types/models';
import { MAX_FONT_SCALE } from '@/utils/constant';
import { money } from '@/utils/helper';

interface CheckoutViewProps {
  status: CheckoutStatus;
  lines: CheckoutLine[];
  // The server's numbers: the screen shows exactly what Stripe will charge
  totals: {
    subtotalCents: Cents;
    deliveryFeeCents: Cents;
    taxCents: Cents;
    totalCents: Cents;
  } | null;
  address: string;
  alert?: CheckoutAlert;
  payLabel: string;
  busy: boolean;
  payDisabled: boolean;
  onPress: () => void;
}

export function CheckoutView({
  status,
  lines,
  totals,
  address,
  alert,
  payLabel,
  busy,
  payDisabled,
  onPress,
}: CheckoutViewProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const count = lines.reduce((sum, line) => sum + line.qty, 0);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        {alert ? (
          <InlineAlert
            tone={alert.tone}
            title={alert.title}
            actionLabel={status === 'error' ? 'Try Again' : undefined}
            onAction={onPress}>
            {alert.message}
          </InlineAlert>
        ) : null}

        <View style={styles.group}>
          <Text style={styles.groupLabel}>DELIVER TO</Text>
          <View style={[styles.card, styles.address]}>
            <Icon name="pin" color={colors.primary} />
            <Text style={styles.addressText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
              {address}
            </Text>
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.groupLabel}>YOUR ORDER</Text>
          <View style={styles.card}>
            {status === 'creating' ? (
              <StateView kind="loading" rows={3} />
            ) : status === 'empty' ? (
              <StateView kind="empty" icon="bag" title="Your cart is empty" message="Add something from the Shop first." />
            ) : totals ? (
              <>
                {lines.map(line => (
                  <View key={line.id} style={styles.line}>
                    <Text style={styles.lineText} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                      {`${line.qty} × ${line.name}`}
                    </Text>
                    <Text style={styles.lineAmount} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                      {money(line.amountCents)}
                    </Text>
                  </View>
                ))}
                <View style={styles.cardPad}>
                  <PriceSummary
                    lines={[
                      { label: `Items (${count})`, amountCents: totals.subtotalCents },
                      { label: 'Delivery', amountCents: totals.deliveryFeeCents },
                      { label: 'Tax (13% HST)', amountCents: totals.taxCents },
                    ]}
                    totalCents={totals.totalCents}
                    note="Paid securely with Stripe. Test mode: no real money moves."
                  />
                </View>
              </>
            ) : null}
          </View>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing[3] }]}>
        <Button block icon="lock" loading={busy} disabled={payDisabled} onPress={onPress}>
          {payLabel}
        </Button>
        <Text style={styles.footerNote} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          Your card is entered in Stripe’s secure sheet.
        </Text>
      </View>
    </View>
  );
}
