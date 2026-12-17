import { Platform, Text } from 'react-native';
import { act, create } from 'react-test-renderer';
import { LocationExplainer } from '@/features/driver/DeliveryDetail/components/LocationExplainer/LocationExplainer';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const texts = (r: ReturnType<typeof create>) =>
  r.root.findAllByType(Text).map(n => [n.props.children].flat().join('')).join('|');
const labelOf = (node: { findAllByType: (t: typeof Text) => { props: { children?: unknown } }[] }) =>
  node.findAllByType(Text).map(n => [n.props.children].flat().join('')).join('');
const buttonsOf = (r: ReturnType<typeof create>) =>
  r.root.findAllByProps({ accessibilityRole: 'button' }).filter(n => n.parent?.props.accessibilityRole !== 'button');

async function render(visible = true) {
  const onAnswer = jest.fn();
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(<LocationExplainer visible={visible} onAnswer={onAnswer} />);
  });
  return { renderer, onAnswer };
}
afterEach(() => jest.restoreAllMocks());

describe('LocationExplainer', () => {
  it('says what is shared, when, and which option to pick', async () => {
    const { renderer } = await render();
    const all = texts(renderer);
    expect(all).toContain('Share your location with the customer');
    expect(all).toContain('starts when you mark an order picked up and stops when it is delivered');
    await act(async () => renderer.unmount());
  });

  it('names "While using the app" on Android and "Always" on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const android = await render();
    expect(texts(android.renderer)).toContain('While using the app');
    await act(async () => android.renderer.unmount());
    jest.replaceProperty(Platform, 'OS', 'ios');
    const ios = await render();
    expect(texts(ios.renderer)).toContain('"Always"');
    expect(texts(ios.renderer)).not.toContain('While using the app');
    await act(async () => ios.renderer.unmount());
  });

  it('answers yes with Continue and no with Not Now', async () => {
    const { renderer, onAnswer } = await render();
    const buttons = buttonsOf(renderer);
    await act(async () => buttons.find(b => labelOf(b) === 'Continue')?.props.onPress());
    expect(onAnswer).toHaveBeenLastCalledWith(true);
    await act(async () => buttons.find(b => labelOf(b) === 'Not Now')?.props.onPress());
    expect(onAnswer).toHaveBeenLastCalledWith(false);
    await act(async () => renderer.unmount());
  });

  it('counts closing the sheet as Not Now', async () => {
    const { renderer, onAnswer } = await render();
    await act(async () => renderer.root.findByType(require('react-native').Modal).props.onRequestClose());
    expect(onAnswer).toHaveBeenCalledWith(false);
    await act(async () => renderer.unmount());
  });

  it('shows nothing while hidden', async () => {
    const { renderer } = await render(false);
    expect(texts(renderer)).not.toContain('Share your location');
    await act(async () => renderer.unmount());
  });
});
