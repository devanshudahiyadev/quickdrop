import { act, create } from 'react-test-renderer';
import type { ReactTestInstance } from 'react-test-renderer';
import { Text } from 'react-native';
import { VerifyPhoneView } from '@/features/auth/VerifyPhone/VerifyPhoneView';

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

const base = {
  masked: '+1 •••• •••• 0001',
  code: '',
  busy: false,
  canVerify: false,
  canResend: false,
  resendLabel: 'Resend code in 0:24',
  timedOut: false,
  showTestNote: false,
  onChangeCode: jest.fn(),
  onVerify: jest.fn(),
  onResend: jest.fn(),
  onBackToSignIn: jest.fn(),
};

async function render(props: Partial<React.ComponentProps<typeof VerifyPhoneView>> = {}) {
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(<VerifyPhoneView {...base} {...props} />);
  });
  const texts = () =>
    renderer.root
      .findAllByType(Text)
      .map((node: ReactTestInstance) => [node.props.children].flat(Infinity).join(''))
      .join('|');
  return { renderer, texts };
}

describe('VerifyPhoneView', () => {
  it('shows only the masked phone, never a full number', async () => {
    const { texts } = await render();
    expect(texts()).toContain('We sent a 6-digit code to +1 •••• •••• 0001. It expires in 5 minutes.');
    expect(texts()).not.toMatch(/\d{10}/);
  });

  it('shows the countdown label and disables Verify and Resend until allowed', async () => {
    const { renderer, texts } = await render();
    expect(texts()).toContain('Resend code in 0:24');
    const states = renderer.root
      .findAll(n => n.props.accessibilityRole === 'button' && n.props.accessibilityState)
      .map(n => n.props.accessibilityState.disabled);
    expect(states.every(Boolean)).toBe(true);
  });

  it('enables Verify and Resend when the hook says so', async () => {
    const { renderer } = await render({ canVerify: true, canResend: true, resendLabel: 'Resend code' });
    const states = renderer.root
      .findAll(n => n.props.accessibilityRole === 'button' && n.props.accessibilityState)
      .map(n => n.props.accessibilityState.disabled);
    expect(states.some(Boolean)).toBe(false);
  });

  it('shows the error under the code field', async () => {
    const { texts } = await render({ error: 'That code is wrong or has expired.' });
    expect(texts()).toContain('That code is wrong or has expired.');
  });

  it('after a time out offers Back to Sign In instead of Resend', async () => {
    const onBackToSignIn = jest.fn();
    const { renderer, texts } = await render({ timedOut: true, onBackToSignIn });
    expect(texts()).toContain('Back to Sign In');
    expect(texts()).not.toContain('Resend code');
    const back = renderer.root.findAll(
      n => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function'
        && n.findAllByType(Text).some(t => [t.props.children].flat().join('') === 'Back to Sign In'),
    )[0];
    await act(async () => back.props.onPress());
    expect(onBackToSignIn).toHaveBeenCalledTimes(1);
  });

  it('shows the test note only when asked to', async () => {
    expect((await render({ showTestNote: false })).texts()).not.toContain('Test phone numbers');
    expect((await render({ showTestNote: true })).texts()).toContain('Test phone numbers');
  });
});
