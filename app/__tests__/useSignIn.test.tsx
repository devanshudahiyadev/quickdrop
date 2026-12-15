import { act } from 'react-test-renderer';
import { useSignIn } from '@/features/auth/SignIn/hooks/useSignIn';
import { AUTH_MESSAGES } from '@/utils/constant';
import { renderHook } from './support/renderHook';

const mockSignInWithPassword = jest.fn();
const mockSignInWithOtp = jest.fn();
const mockRpc = jest.fn();
const mockSessionSignOut = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: (...a: unknown[]) => mockSignInWithPassword(...a),
      signInWithOtp: (...a: unknown[]) => mockSignInWithOtp(...a),
    },
    rpc: (...a: unknown[]) => mockRpc(...a),
  },
}));
jest.mock('@/hooks/useSession', () => ({
  useSession: () => ({ signOut: mockSessionSignOut }),
}));

const ROW = { phone: '+15550100001', masked: '+1 •••• •••• 0001' };
const onCodeSent = jest.fn();

async function setup() {
  const hook = await renderHook(() => useSignIn({ onCodeSent }));
  const fill = async (email: string, password: string) =>
    act(async () => {
      hook.result.current.setEmail(email);
      hook.result.current.setPassword(password);
    });
  const submit = async () =>
    act(async () => {
      await hook.result.current.submit();
    });
  return { ...hook, fill, submit };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSignInWithPassword.mockResolvedValue({ error: null });
  mockRpc.mockResolvedValue({ data: [ROW], error: null });
  mockSignInWithOtp.mockResolvedValue({ error: null });
  mockSessionSignOut.mockResolvedValue(undefined);
});

describe('useSignIn', () => {
  it('signs in, marks the password step, sends the code, then hands over phone and masked', async () => {
    const order: string[] = [];
    mockSignInWithPassword.mockImplementation(async () => {
      order.push('password');
      return { error: null };
    });
    mockRpc.mockImplementation(async (name: string) => {
      order.push(name);
      return { data: [ROW], error: null };
    });
    mockSignInWithOtp.mockImplementation(async () => {
      order.push('otp');
      return { error: null };
    });
    const { result, fill, submit } = await setup();
    await fill('  customer1@quickdrop.test ', 'secret');
    await submit();

    expect(order).toEqual(['password', 'mark_password_step', 'otp']);
    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: 'customer1@quickdrop.test',
      password: 'secret',
    });
    expect(mockSignInWithOtp).toHaveBeenCalledWith({
      phone: ROW.phone,
      options: { shouldCreateUser: false },
    });
    expect(onCodeSent).toHaveBeenCalledWith(ROW);
    expect(result.current.passwordError).toBeUndefined();
    expect(result.current.formError).toBeUndefined();
    expect(result.current.busy).toBe(false);
    expect(mockSessionSignOut).not.toHaveBeenCalled();
  });

  it.each([
    ['empty email', '', 'secret'],
    ['empty password', 'a@b.c', ''],
    ['whitespace email', '   ', 'secret'],
  ])('rejects %s locally with the generic message and no network call', async (_n, email, password) => {
    const { result, fill, submit } = await setup();
    await fill(email, password);
    await submit();
    expect(result.current.passwordError).toBe(AUTH_MESSAGES.invalidCredentials);
    expect(mockSignInWithPassword).not.toHaveBeenCalled();
    expect(onCodeSent).not.toHaveBeenCalled();
  });

  it('shows the generic credentials message when the password is wrong, and goes no further', async () => {
    mockSignInWithPassword.mockResolvedValue({
      error: { name: 'AuthApiError', message: 'Invalid login credentials', status: 400 },
    });
    const { result, fill, submit } = await setup();
    await fill('a@b.c', 'wrong');
    await submit();
    expect(result.current.passwordError).toBe('Email or password is incorrect.');
    expect(result.current.formError).toBeUndefined();
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockSignInWithOtp).not.toHaveBeenCalled();
    expect(onCodeSent).not.toHaveBeenCalled();
    expect(result.current.busy).toBe(false);
  });

  it('says it cannot reach the server (not "wrong password") when offline', async () => {
    mockSignInWithPassword.mockResolvedValue({
      error: { __isAuthError: true, name: 'AuthRetryableFetchError', message: 'fetch failed', status: 0 },
    });
    const { result, fill, submit } = await setup();
    await fill('a@b.c', 'secret');
    await submit();
    expect(result.current.passwordError).toBe(AUTH_MESSAGES.offline);
  });

  it('signs out the half session and says the code could not be sent when mark_password_step fails', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'password session required' } });
    const { result, fill, submit } = await setup();
    await fill('a@b.c', 'secret');
    await submit();
    expect(result.current.formError).toBe("Couldn't send the code. Try again.");
    expect(result.current.passwordError).toBeUndefined();
    expect(mockSessionSignOut).toHaveBeenCalledTimes(1);
    expect(mockSignInWithOtp).not.toHaveBeenCalled();
    expect(onCodeSent).not.toHaveBeenCalled();
  });

  it('treats an empty profile row (no phone on the account) as a code failure', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    const { result, fill, submit } = await setup();
    await fill('a@b.c', 'secret');
    await submit();
    expect(result.current.formError).toBe(AUTH_MESSAGES.codeNotSent);
    expect(mockSessionSignOut).toHaveBeenCalledTimes(1);
    expect(mockSignInWithOtp).not.toHaveBeenCalled();
  });

  it('signs out the half session and says the code could not be sent when sending the code fails', async () => {
    mockSignInWithOtp.mockResolvedValue({ error: { message: 'sms provider down' } });
    const { result, fill, submit } = await setup();
    await fill('a@b.c', 'secret');
    await submit();
    expect(result.current.formError).toBe(AUTH_MESSAGES.codeNotSent);
    expect(mockSessionSignOut).toHaveBeenCalledTimes(1);
    expect(onCodeSent).not.toHaveBeenCalled();
    expect(result.current.busy).toBe(false);
  });

  it('ignores a second tap while the first is in flight', async () => {
    let release!: () => void;
    mockSignInWithPassword.mockImplementation(
      () => new Promise(resolve => (release = () => resolve({ error: null }))),
    );
    const { result, fill } = await setup();
    await fill('a@b.c', 'secret');
    let first!: Promise<void>;
    await act(async () => {
      first = result.current.submit();
      await result.current.submit();
    });
    expect(mockSignInWithPassword).toHaveBeenCalledTimes(1);
    expect(result.current.busy).toBe(true);
    await act(async () => {
      release();
      await first;
    });
    expect(result.current.busy).toBe(false);
    expect(onCodeSent).toHaveBeenCalledTimes(1);
  });

  it('clears the errors as soon as the user types again', async () => {
    mockSignInWithPassword.mockResolvedValue({
      error: { name: 'AuthApiError', message: 'Invalid login credentials', status: 400 },
    });
    const { result, fill, submit } = await setup();
    await fill('a@b.c', 'wrong');
    await submit();
    expect(result.current.passwordError).toBeDefined();
    await act(async () => result.current.setPassword('w'));
    expect(result.current.passwordError).toBeUndefined();
  });

  it('can retry after a failure', async () => {
    mockSignInWithOtp.mockResolvedValueOnce({ error: { message: 'down' } });
    const { result, fill, submit } = await setup();
    await fill('a@b.c', 'secret');
    await submit();
    expect(result.current.formError).toBeDefined();
    await submit();
    expect(result.current.formError).toBeUndefined();
    expect(onCodeSent).toHaveBeenCalledWith(ROW);
  });
});
