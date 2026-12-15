import { act, create } from 'react-test-renderer';
import type { ReactTestInstance } from 'react-test-renderer';
import { Text } from 'react-native';
import { SignInView } from '@/features/auth/SignIn/SignInView';

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

const base = {
  email: '',
  password: '',
  busy: false,
  showTestAccounts: false,
  onChangeEmail: jest.fn(),
  onChangePassword: jest.fn(),
  onSubmit: jest.fn(),
};

async function render(props: Partial<React.ComponentProps<typeof SignInView>> = {}) {
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(<SignInView {...base} {...props} />);
  });
  const texts = () =>
    renderer.root
      .findAllByType(Text)
      .map((node: ReactTestInstance) => [node.props.children].flat(Infinity).join(''));
  return { renderer, texts };
}

describe('SignInView', () => {
  it('shows the title, both fields and the hint about the code', async () => {
    const { texts } = await render();
    const all = texts().join('|');
    expect(all).toContain('Sign in to QuickDrop');
    expect(all).toContain('Email');
    expect(all).toContain('Password');
    expect(all).toContain('Next we text a 6-digit code to the phone on your account.');
  });

  it('shows the test accounts note only when asked to', async () => {
    expect((await render({ showTestAccounts: false })).texts().join('|')).not.toContain('Test accounts');
    expect((await render({ showTestAccounts: true })).texts().join('|')).toContain('Test accounts');
  });

  it('shows the password error and the form error', async () => {
    const { texts } = await render({
      passwordError: 'Email or password is incorrect.',
      formError: "Couldn't send the code. Try again.",
    });
    const all = texts().join('|');
    expect(all).toContain('Email or password is incorrect.');
    expect(all).toContain("Couldn't send the code. Try again.");
  });

  it('calls onSubmit when Continue is pressed and blocks presses while busy', async () => {
    const onSubmit = jest.fn();
    const idle = await render({ onSubmit });
    const button = idle.renderer.root.findByProps({ accessibilityRole: 'button' });
    await act(async () => button.props.onPress());
    expect(onSubmit).toHaveBeenCalledTimes(1);

    const busy = await render({ busy: true, onSubmit });
    const busyButton = busy.renderer.root.findByProps({ accessibilityRole: 'button' });
    expect(busyButton.props.accessibilityState).toEqual({ disabled: true, busy: true });
  });
});
