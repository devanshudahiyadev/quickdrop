import { act, create } from 'react-test-renderer';
import { Text } from 'react-native';
import { AccountView } from '@/features/account/Account/AccountView';

describe('AccountView', () => {
  it('shows who is signed in and calls onSignOut', async () => {
    const onSignOut = jest.fn();
    let renderer!: ReturnType<typeof create>;
    await act(async () => {
      renderer = create(
        <AccountView name="Maya R." email="customer1@quickdrop.test" roleLabel="Customer" busy={false} onSignOut={onSignOut} />,
      );
    });
    const all = renderer.root.findAllByType(Text).map(n => [n.props.children].flat().join('')).join('|');
    expect(all).toContain('Maya R.');
    expect(all).toContain('Customer');
    expect(all).toContain('customer1@quickdrop.test');
    expect(all).toContain('Sign Out');
    const button = renderer.root.findByProps({ accessibilityRole: 'button' });
    await act(async () => button.props.onPress());
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it('blocks the button while signing out', async () => {
    let renderer!: ReturnType<typeof create>;
    await act(async () => {
      renderer = create(<AccountView name="" email="" roleLabel="" busy onSignOut={jest.fn()} />);
    });
    const button = renderer.root.findByProps({ accessibilityRole: 'button' });
    expect(button.props.accessibilityState).toEqual({ disabled: true, busy: true });
  });
});
