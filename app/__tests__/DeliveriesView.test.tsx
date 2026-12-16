import { Text } from 'react-native';
import { act, create } from 'react-test-renderer';
import { DeliveriesView } from '@/features/driver/Deliveries/DeliveriesView';
import type { DeliveryCardItem } from '@/features/driver/Deliveries/hooks/useDeliveries';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const card = (id: string, number: string, over: Partial<DeliveryCardItem> = {}): DeliveryCardItem => ({
  delivery: {
    id, number, status: 'assigned', address: `${id} King St W`, customer: 'Maya R.', itemCount: 2,
    assignedAt: '2026-12-16T18:00:00Z', deliveredAt: null,
  },
  isNew: false,
  primary: false,
  ...over,
});
const CARDS = [card('d-1', 'QD-1045', { isNew: true, primary: true }), card('d-2', 'QD-1041')];

const texts = (r: ReturnType<typeof create>) =>
  r.root.findAllByType(Text).map(n => [n.props.children].flat().join('')).join('|');
const radiosOf = (r: ReturnType<typeof create>) =>
  r.root
    .findAllByProps({ accessibilityRole: 'radio' })
    .filter(node => node.parent?.props.accessibilityRole !== 'radio');
const buttonsOf = (r: ReturnType<typeof create>) =>
  r.root
    .findAllByProps({ accessibilityRole: 'button' })
    .filter(node => node.parent?.props.accessibilityRole !== 'button');

const labelOf = (node: { findAllByType: (t: typeof Text) => { props: { children?: unknown } }[] }) =>
  node.findAllByType(Text).map(n => [n.props.children].flat().join('')).join('');

async function render(props: Partial<Parameters<typeof DeliveriesView>[0]> = {}) {
  const fns = { onChangeSegment: jest.fn(), onOpen: jest.fn(), onRetry: jest.fn(), onOpenSettings: jest.fn() };
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(
      <DeliveriesView
        status="ready"
        segment="active"
        cards={CARDS}
        activeCount={2}
        subtitle="Online · Sam T."
        justDelivered={null}
        notificationsDenied={false}
        {...fns}
        {...props}
      />,
    );
  });
  return { renderer, ...fns };
}

describe('DeliveriesView', () => {
  it('shows the title, who is online, the tabs and each delivery', async () => {
    const { renderer } = await render();
    const all = texts(renderer);
    expect(all).toContain('Deliveries');
    expect(all).toContain('Online · Sam T.');
    expect(all).toContain('Active');
    expect(all).toContain('Done');
    expect(all).toContain('Order QD-1045');
    expect(all).toContain('New');
    expect(all).toContain('Order QD-1041');
    await act(async () => renderer.unmount());
  });

  it('shows the primary action on the first card only; the other says View Details', async () => {
    const { renderer } = await render();
    const all = texts(renderer);
    expect(all.match(/Mark Picked Up/g)).toHaveLength(1);
    expect(all).toContain('View Details');
    await act(async () => renderer.unmount());
  });

  it('opens a delivery from its primary action and from View Details', async () => {
    const { renderer, onOpen } = await render();
    const buttons = buttonsOf(renderer);
    const primary = buttons.find(b => labelOf(b).includes('Mark Picked Up'));
    expect(primary).toBeDefined();
    await act(async () => primary?.props.onPress());
    expect(onOpen).toHaveBeenLastCalledWith(CARDS[0].delivery);
    const details = buttons.find(b => labelOf(b).includes('View Details'));
    await act(async () => details?.props.onPress());
    expect(onOpen).toHaveBeenLastCalledWith(CARDS[1].delivery);
    await act(async () => renderer.unmount());
  });

  it('switches tabs', async () => {
    const { renderer, onChangeSegment } = await render();
    const radios = radiosOf(renderer);
    expect(radios.map(r => r.props.accessibilityState.checked)).toEqual([true, false]);
    await act(async () => radios[1].props.onPress());
    expect(onChangeSegment).toHaveBeenCalledWith('done');
    await act(async () => renderer.unmount());
  });

  it('shows the delivered banner on the Active tab', async () => {
    const { renderer } = await render({ justDelivered: 'QD-1045' });
    expect(texts(renderer)).toContain('Order QD-1045 is marked delivered. The customer has been told.');
    await act(async () => renderer.unmount());
  });

  it('hides the delivered banner on the Done tab', async () => {
    const { renderer } = await render({ justDelivered: 'QD-1045', segment: 'done' });
    expect(texts(renderer)).not.toContain('is marked delivered');
    await act(async () => renderer.unmount());
  });

  it('warns when notifications are off, with an Open Settings action', async () => {
    const { renderer, onOpenSettings } = await render({ notificationsDenied: true });
    expect(texts(renderer)).toContain('Notifications are off');
    expect(texts(renderer)).toContain("You won't hear about new deliveries. Turn them on in Settings.");
    const open = buttonsOf(renderer).find(b => labelOf(b).includes('Open Settings'));
    expect(open).toBeDefined();
    await act(async () => open?.props.onPress());
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
    await act(async () => renderer.unmount());
  });

  it('shows no warning while notifications are on', async () => {
    const { renderer } = await render();
    expect(texts(renderer)).not.toContain('Notifications are off');
    await act(async () => renderer.unmount());
  });

  it('shows the right empty message for each tab', async () => {
    const active = await render({ cards: [] });
    expect(texts(active.renderer)).toContain('No active deliveries');
    await act(async () => active.renderer.unmount());
    const done = await render({ cards: [], segment: 'done' });
    expect(texts(done.renderer)).toContain('No deliveries today');
    await act(async () => done.renderer.unmount());
  });

  it('shows an error with Try Again, and no tabs while loading', async () => {
    const failed = await render({ status: 'error', cards: [] });
    expect(texts(failed.renderer)).toContain("We couldn't load your deliveries");
    await act(async () => buttonsOf(failed.renderer)[0].props.onPress());
    expect(failed.onRetry).toHaveBeenCalledTimes(1);
    await act(async () => failed.renderer.unmount());

    const loading = await render({ status: 'loading', cards: [] });
    expect(radiosOf(loading.renderer)).toHaveLength(0);
    await act(async () => loading.renderer.unmount());
  });
});
