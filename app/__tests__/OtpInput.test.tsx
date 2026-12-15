import { act, create } from 'react-test-renderer';
import { Text, TextInput } from 'react-native';
import { OtpInput } from '@/components/OtpInput/OtpInput';

async function render(props: Partial<React.ComponentProps<typeof OtpInput>> = {}) {
  let renderer!: ReturnType<typeof create>;
  await act(async () => {
    renderer = create(<OtpInput value="" onChange={jest.fn()} {...props} />);
  });
  const input = () => renderer.root.findByType(TextInput);
  // In Jest, TextInput is a mock class whose focus() is a jest.fn
  const focus = () => input().instance.focus as jest.Mock;
  // The cells row is the outermost element that handles presses and is not an accessibility stop
  const cells = () =>
    renderer.root.findAll(n => typeof n.props.onPress === 'function' && n.props.accessible === false)[0];
  const texts = () =>
    renderer.root.findAllByType(Text).map(n => [n.props.children].flat().join(''));
  return { renderer, focus, input, cells, texts };
}

describe('OtpInput', () => {
  it('opens the keyboard when the cells are tapped (iOS never delivers that tap to the invisible input)', async () => {
    const { focus, cells } = await render();
    await act(async () => cells().props.onPress());
    expect(focus()).toHaveBeenCalledTimes(1);
  });

  it('keeps the cells out of the accessibility tree; the input carries the label', async () => {
    const { input, cells } = await render({ label: 'Verification code' });
    expect(cells().props.accessible).toBe(false);
    expect(input().props.accessibilityLabel).toBe('Verification code');
  });

  it('only auto-focuses when asked to', async () => {
    expect((await render()).input().props.autoFocus).toBe(false);
    expect((await render({ autoFocus: true })).input().props.autoFocus).toBe(true);
  });

  it('is a number pad that supports autofill of the SMS code', async () => {
    const { input } = await render();
    expect(input().props).toMatchObject({
      keyboardType: 'number-pad',
      textContentType: 'oneTimeCode',
      autoComplete: 'sms-otp',
      maxLength: 6,
    });
  });

  it('passes on only digits, at most six', async () => {
    const onChange = jest.fn();
    const { input } = await render({ onChange });
    await act(async () => input().props.onChangeText('12a3-45'));
    expect(onChange).toHaveBeenLastCalledWith('12345');
    await act(async () => input().props.onChangeText('1234567890'));
    expect(onChange).toHaveBeenLastCalledWith('123456');
  });

  it('shows each typed digit in its own cell', async () => {
    const { texts } = await render({ value: '123' });
    expect(texts().slice(0, 6)).toEqual(['1', '2', '3', '', '', '']);
  });

  it('shows the error under the cells', async () => {
    const { texts } = await render({ error: 'That code is wrong or has expired.' });
    expect(texts()).toContain('That code is wrong or has expired.');
  });
});
