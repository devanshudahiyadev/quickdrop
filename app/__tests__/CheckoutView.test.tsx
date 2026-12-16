import { act, create } from 'react-test-renderer';
import type { ReactTestInstance } from 'react-test-renderer';
import { Text } from 'react-native';
import { CheckoutView } from '@/features/shop/Checkout/CheckoutView';

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const base = {
  status: 'ready' as const,
  lines: [{ id: 'p-1', name: 'Oat Milk', qty: 2, amountCents: 998 }],
  totals: { subtotalCents: 998, deliveryFeeCents: 399, taxCents: 182, totalCents: 1579 },
  address: '88 Queen St W, Toronto',
  payLabel: 'Pay $15.79',
  busy: false,
  payDisabled: false,
  onPress: jest.fn(),
};
const mounted: ReturnType<typeof create>[] = [];
afterEach(async () => { await act(async () => { mounted.splice(0).forEach(r => r.unmount()); }); });

async function render(props: Partial<React.ComponentProps<typeof CheckoutView>> = {}) {
  let r!: ReturnType<typeof create>;
  await act(async () => { r = create(<CheckoutView {...base} {...props} />); });
  mounted.push(r);
  const texts = () => r.root.findAllByType(Text).map((n: ReactTestInstance) => [n.props.children].flat(Infinity).join('')).join('|');
  return { r, texts };
}

describe('CheckoutView', () => {
  it('shows the address, the items, the server totals and the Pay button with the server total', async () => {
    const { texts } = await render();
    expect(texts()).toContain('DELIVER TO');
    expect(texts()).toContain('88 Queen St W, Toronto');
    expect(texts()).toContain('2 × Oat Milk');
    expect(texts()).toContain('Items (2)');
    expect(texts()).toContain('$3.99');
    expect(texts()).toContain('$15.79');
    expect(texts()).toContain('Tax (13% HST)');
    expect(texts()).toContain('Pay $15.79');
    expect(texts()).toContain('Test mode: no real money moves.');
  });

  it('shows the alert above the order, with its title and message', async () => {
    const { texts } = await render({ alert: { tone: 'danger', title: "Payment didn't go through", message: 'Your card was declined. No money was taken.' } });
    expect(texts()).toContain("Payment didn't go through");
    expect(texts()).toContain('Your card was declined. No money was taken.');
  });

  it('while creating, shows a skeleton and a disabled Pay button', async () => {
    const { r } = await render({ status: 'creating', totals: null, lines: [], payDisabled: true, payLabel: 'Pay $0.00' });
    expect(r.root.findAllByProps({ accessibilityLabel: 'Loading' }).length).toBeGreaterThan(0);
    const btn = r.root.findAllByProps({ accessibilityRole: 'button' })[0];
    expect(btn.props.accessibilityState.disabled).toBe(true);
  });

  it('blocks the Pay button with a busy state while paying or waiting', async () => {
    const { r } = await render({ busy: true, payDisabled: true });
    const btn = r.root.findAllByProps({ accessibilityRole: 'button' })[0];
    expect(btn.props.accessibilityState).toEqual({ disabled: true, busy: true });
  });

  it('calls onPress from the Pay button', async () => {
    const onPress = jest.fn();
    const { r } = await render({ onPress });
    await act(async () => r.root.findAllByProps({ accessibilityRole: 'button' })[0].props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('shows an empty cart message', async () => {
    const { texts } = await render({ status: 'empty', totals: null, lines: [], payDisabled: true });
    expect(texts()).toContain('Your cart is empty');
  });
});
