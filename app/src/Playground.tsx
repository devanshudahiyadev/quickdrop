// TEMPORARY: renders every shared component in each state, in light and dark. Remove once real screens exist.
import { Fragment, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BatteryBanner,
  Button,
  CartBar,
  DeliveryCard,
  InlineAlert,
  OrderRow,
  OtpInput,
  PriceSummary,
  ProductRow,
  StateView,
  StatusBadge,
  StatusTimeline,
  TextField,
} from '@/components';
import { makeStyles } from '@/Playground.styles';
import { useTheme } from '@/theme';
import type {
  DeliverySummary,
  DisplayStatus,
  OrderSummary,
  Product,
} from '@/types/models';
import { DELIVERY_FEE_CENTS } from '@/utils/constant';

const PRODUCTS: Product[] = [
  { id: 'p-1', name: 'Bananas', unit: '1 lb', priceCents: 199, icon: 'bag' },
  { id: 'p-2', name: 'Oat Milk', unit: '1 L', priceCents: 449, icon: 'box' },
  { id: 'p-3', name: 'Sourdough Loaf', unit: 'each', priceCents: 699, icon: 'bag' },
  { id: 'p-4', name: 'Free-Range Eggs', unit: '12 ct', priceCents: 599, icon: 'box' },
];

const STATUSES: DisplayStatus[] = [
  'awaiting_payment',
  'confirmed',
  'assigned',
  'picked_up',
  'delivered',
  'cancelled',
  'payment_failed',
];

const ORDERS: OrderSummary[] = [
  { id: 'o-1', number: '#QD-1042', status: 'picked_up', totalCents: 2878, itemCount: 3, placedAt: '6:12 pm' },
  { id: 'o-2', number: '#QD-1041', status: 'delivered', totalCents: 1850, itemCount: 1, placedAt: 'Yesterday' },
];

const DELIVERIES: DeliverySummary[] = [
  { id: 'd-1', number: '#QD-1043', status: 'assigned', address: '14 Queen St W, Toronto', customer: 'Aisha K.', itemCount: 3 },
  { id: 'd-2', number: '#QD-1042', status: 'picked_up', address: '220 King St E, Toronto', customer: 'Sam P.', itemCount: 1 },
  { id: 'd-3', number: '#QD-1040', status: 'delivered', address: '8 Spadina Ave, Toronto', customer: 'Lee M.', itemCount: 2 },
];

const noop = () => undefined;

const usePlaygroundStyles = () => {
  const { colors } = useTheme();
  return useMemo(() => makeStyles(colors), [colors]);
};

// Defined at module level so their identity is stable across renders (inputs keep focus)
function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = usePlaygroundStyles();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Card({ children, padded }: { children: ReactNode; padded?: boolean }) {
  const styles = usePlaygroundStyles();
  return <View style={[styles.card, padded && styles.cardPad]}>{children}</View>;
}

function Divided({ items }: { items: ReactNode[] }) {
  const styles = usePlaygroundStyles();
  return (
    <Card>
      {items.map((item, i) => (
        <Fragment key={i}>
          {i > 0 ? <View style={styles.divider} /> : null}
          {item}
        </Fragment>
      ))}
    </Card>
  );
}

export function Playground() {
  const { isDark } = useTheme();
  const styles = usePlaygroundStyles();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('customer1@quickdrop.test');
  const [code, setCode] = useState('123');
  const [qty, setQty] = useState<Record<string, number>>({ 'p-1': 0, 'p-2': 2, 'p-3': 10 });

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 32 }]}>
      <View>
        <Text style={styles.title}>Playground</Text>
        <Text style={styles.subtitle}>{`Shared components · ${isDark ? 'Dark' : 'Light'}`}</Text>
      </View>

      <Section title="Button">
        <Card padded>
          <Button block>Pay $28.78</Button>
          <Button block variant="secondary">Details</Button>
          <Button block variant="ghost">Resend code</Button>
          <Button block variant="danger">Cancel Order</Button>
          <Button block loading>Pay $28.78</Button>
          <Button block disabled>Mark Delivered</Button>
          <View style={styles.row}>
            <Button size="sm" icon="refresh">Retry</Button>
            <Button size="sm" variant="secondary">Not Now</Button>
          </View>
        </Card>
      </Section>

      <Section title="TextField and OtpInput">
        <Card padded>
          <TextField label="Email" icon="mail" type="email" value={email} onChangeText={setEmail} hint="Use the email you signed up with." />
          <TextField label="Password" icon="lock" type="password" value="hunter2" error="Email or password is incorrect." />
          <OtpInput value={code} onChange={setCode} />
          <OtpInput value="123456" error="That code is not right. Try again." />
        </Card>
      </Section>

      <Section title="ProductRow and QuantityStepper">
        <Divided
          items={PRODUCTS.map(product => (
            <ProductRow
              key={product.id}
              product={product}
              qty={qty[product.id] ?? 0}
              onChange={n => setQty(prev => ({ ...prev, [product.id]: n }))}
              disabled={product.id === 'p-4'}
            />
          ))}
        />
      </Section>

      <Section title="CartBar and PriceSummary">
        <CartBar count={3} totalCents={1347} note="+ delivery" onPress={noop} />
        <Card padded>
          <PriceSummary
            lines={[
              { label: 'Items', amountCents: 1347 },
              { label: 'Delivery fee', amountCents: DELIVERY_FEE_CENTS },
              { label: 'Tax (13%)', amountCents: 226 },
            ]}
            totalCents={1972}
            note="Amounts are calculated by the server."
          />
        </Card>
      </Section>

      <Section title="StatusBadge">
        <View style={styles.row}>
          {STATUSES.map(status => (
            <StatusBadge key={status} status={status} />
          ))}
        </View>
      </Section>

      <Section title="OrderRow">
        <Divided items={ORDERS.map(order => <OrderRow key={order.id} order={order} onPress={noop} />)} />
      </Section>

      <Section title="StatusTimeline">
        <Card padded>
          <StatusTimeline
            status="picked_up"
            times={{ confirmed: '6:12 pm', assigned: '6:13 pm', picked_up: '6:24 pm' }}
          />
        </Card>
        <Card padded>
          <StatusTimeline status="delivered" times={{ confirmed: '6:12 pm', assigned: '6:13 pm', picked_up: '6:24 pm', delivered: '6:41 pm' }} />
        </Card>
        <Card padded>
          <StatusTimeline status="cancelled" />
        </Card>
      </Section>

      <Section title="DeliveryCard">
        <View style={styles.stack}>
          <DeliveryCard delivery={DELIVERIES[0]} isNew onAction={noop} onOpen={noop} />
          <DeliveryCard delivery={DELIVERIES[1]} loading onAction={noop} />
          <DeliveryCard delivery={DELIVERIES[2]} onOpen={noop} />
        </View>
      </Section>

      <Section title="BatteryBanner">
        <View style={styles.stack}>
          <BatteryBanner status={{ level: 14, isLowPowerMode: false }} onContinue={noop} onCancel={noop} />
          <BatteryBanner status={{ level: 14, isLowPowerMode: true }} />
          <BatteryBanner status={{ level: 80, isLowPowerMode: true }} />
        </View>
      </Section>

      <Section title="InlineAlert">
        <View style={styles.stack}>
          <InlineAlert tone="danger" title="Payment failed">Your card was declined. No money was taken.</InlineAlert>
          <InlineAlert tone="success" title="Order cancelled">$28.78 is on its way back to your card.</InlineAlert>
          <InlineAlert tone="info">Waiting for payment confirmation…</InlineAlert>
          <InlineAlert tone="warning" title="Notifications are off" actionLabel="Open Settings" onAction={noop} messages={['New deliveries will not alert you.', 'Turn them on in Settings.']} />
        </View>
      </Section>

      <Section title="StateView">
        <Card>
          <StateView kind="loading" rows={3} />
        </Card>
        <Card>
          <StateView kind="error" message="We could not load your orders. Check your connection and try again." actionLabel="Retry" onAction={noop} />
        </Card>
        <Card>
          <StateView kind="empty" title="No deliveries yet" message="New deliveries appear here and arrive as a notification." icon="scooter" />
        </Card>
      </Section>
    </ScrollView>
  );
}
