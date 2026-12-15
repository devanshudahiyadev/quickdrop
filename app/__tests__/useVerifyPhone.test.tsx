import { act } from 'react-test-renderer';
import { useVerifyPhone } from '@/features/auth/VerifyPhone/hooks/useVerifyPhone';
import { AUTH_MESSAGES, RESEND_SECONDS } from '@/utils/constant';
import { renderHook } from './support/renderHook';

const mockVerifyOtp = jest.fn();
const mockSignInWithOtp = jest.fn();
const mockRefresh = jest.fn();
const mockSignOut = jest.fn();

jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      verifyOtp: (...a: unknown[]) => mockVerifyOtp(...a),
      signInWithOtp: (...a: unknown[]) => mockSignInWithOtp(...a),
    },
  },
}));
jest.mock('@/hooks/useSession', () => ({
  useSession: () => ({ refresh: mockRefresh, signOut: mockSignOut }),
}));

const PHONE = '+15550100001';
const offlineError = {
  __isAuthError: true,
  name: 'AuthRetryableFetchError',
  message: 'fetch failed',
  status: 0,
};

async function setup() {
  const hook = await renderHook(() => useVerifyPhone({ phone: PHONE }));
  const type = (value: string) => act(async () => hook.result.current.setCode(value));
  const tick = (ms: number) =>
    act(async () => {
      jest.advanceTimersByTime(ms);
    });
  return { ...hook, type, tick };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockVerifyOtp.mockResolvedValue({ error: null });
  mockSignInWithOtp.mockResolvedValue({ error: null });
  mockRefresh.mockResolvedValue(true);
  mockSignOut.mockResolvedValue(undefined);
});
afterEach(() => jest.useRealTimers());

describe('useVerifyPhone: verifying', () => {
  it('verifies the code as an sms token for the phone, then asks the server if sign in is complete', async () => {
    const { result, type } = await setup();
    await type('123456');
    expect(mockVerifyOtp).toHaveBeenCalledWith({ phone: PHONE, token: '123456', type: 'sms' });
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(result.current.error).toBeUndefined();
    expect(result.current.timedOut).toBe(false);
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('submits by itself when the sixth digit arrives, not before', async () => {
    const { result, type } = await setup();
    await type('12345');
    expect(mockVerifyOtp).not.toHaveBeenCalled();
    expect(result.current.canVerify).toBe(false);
    await type('123456');
    expect(mockVerifyOtp).toHaveBeenCalledTimes(1);
  });

  it('keeps only digits and at most six of them', async () => {
    const { result, type } = await setup();
    await type('12a3-4 5');
    expect(result.current.code).toBe('12345');
    await type('1234567890');
    expect(result.current.code).toBe('123456');
  });

  it('the Verify button path works too and is allowed only with six digits', async () => {
    mockVerifyOtp.mockResolvedValueOnce({ error: { name: 'AuthApiError', message: 'bad', status: 400 } });
    const { result, type } = await setup();
    await type('654321');
    expect(result.current.error).toBe(AUTH_MESSAGES.codeWrong);
    expect(result.current.code).toBe('');
    await type('123456');
    expect(mockVerifyOtp).toHaveBeenCalledTimes(2);
  });

  it('a wrong or expired code shows the message and clears the code', async () => {
    mockVerifyOtp.mockResolvedValue({
      error: { name: 'AuthApiError', message: 'Token has expired or is invalid', status: 403 },
    });
    const { result, type } = await setup();
    await type('000000');
    expect(result.current.error).toBe('That code is wrong or has expired.');
    expect(result.current.code).toBe('');
    expect(result.current.busy).toBe(false);
    expect(mockRefresh).not.toHaveBeenCalled();
    expect(result.current.timedOut).toBe(false);
  });

  it('offline: says so and keeps the code instead of blaming it', async () => {
    mockVerifyOtp.mockResolvedValue({ error: offlineError });
    const { result, type } = await setup();
    await type('123456');
    expect(result.current.error).toBe(AUTH_MESSAGES.offline);
    expect(result.current.code).toBe('123456');
  });

  it('clears the error as soon as the user types again', async () => {
    mockVerifyOtp.mockResolvedValue({ error: { name: 'AuthApiError', message: 'x', status: 400 } });
    const { result, type } = await setup();
    await type('000000');
    expect(result.current.error).toBeDefined();
    await type('1');
    expect(result.current.error).toBeUndefined();
  });

  it('when the server says the sign in is not complete (10 minute window), it times out, signs out and blocks retry', async () => {
    mockRefresh.mockResolvedValue(false);
    const { result, type } = await setup();
    await type('123456');
    expect(result.current.timedOut).toBe(true);
    expect(result.current.error).toBe('Your sign-in timed out. Start again.');
    expect(mockSignOut).toHaveBeenCalled();
    expect(result.current.canVerify).toBe(false);
    expect(result.current.canResend).toBe(false);
  });

  it('ignores a second submit while one is in flight', async () => {
    let release!: () => void;
    mockVerifyOtp.mockImplementation(() => new Promise(r => (release = () => r({ error: null }))));
    const { result, type } = await setup();
    await type('123456');
    expect(result.current.busy).toBe(true);
    await act(async () => result.current.verify());
    expect(mockVerifyOtp).toHaveBeenCalledTimes(1);
    await act(async () => release());
    expect(result.current.busy).toBe(false);
  });
});

describe('useVerifyPhone: resend countdown', () => {
  it('starts at 30 s with a formatted label and no resend', async () => {
    const { result } = await setup();
    expect(RESEND_SECONDS).toBe(30);
    expect(result.current.resendLabel).toBe('Resend code in 0:30');
    expect(result.current.canResend).toBe(false);
  });

  it('counts down every second and allows resend at zero', async () => {
    const { result, tick } = await setup();
    await tick(6000);
    expect(result.current.resendLabel).toBe('Resend code in 0:24');
    await tick(23000);
    expect(result.current.canResend).toBe(false);
    await tick(1000);
    expect(result.current.resendLabel).toBe('Resend code');
    expect(result.current.canResend).toBe(true);
  });

  it('resend sends a new code, clears the field and restarts the 30 s countdown', async () => {
    const { result, tick, type } = await setup();
    await type('123');
    await tick(30000);
    await act(async () => result.current.resend());
    expect(mockSignInWithOtp).toHaveBeenCalledWith({ phone: PHONE, options: { shouldCreateUser: false } });
    expect(result.current.code).toBe('');
    expect(result.current.resendLabel).toBe('Resend code in 0:30');
    expect(result.current.canResend).toBe(false);
    await tick(1000);
    expect(result.current.resendLabel).toBe('Resend code in 0:29');
  });

  it('resend does nothing while the countdown is running', async () => {
    const { result, tick } = await setup();
    await tick(10000);
    await act(async () => result.current.resend());
    expect(mockSignInWithOtp).not.toHaveBeenCalled();
  });

  it('a failed resend shows the code-not-sent message and stays allowed', async () => {
    mockSignInWithOtp.mockResolvedValue({ error: { message: 'down' } });
    const { result, tick } = await setup();
    await tick(30000);
    await act(async () => result.current.resend());
    expect(result.current.error).toBe(AUTH_MESSAGES.codeNotSent);
    expect(result.current.canResend).toBe(true);
  });

  it('stops the timer on unmount', async () => {
    const clear = jest.spyOn(globalThis, 'clearInterval');
    const { unmount } = await setup();
    clear.mockClear();
    await unmount();
    expect(clear).toHaveBeenCalled();
    clear.mockRestore();
  });
});

describe('useVerifyPhone: leaving the screen', () => {
  it('signs out the password-only session when the user leaves without verifying (back, swipe)', async () => {
    const { unmount } = await setup();
    await unmount();
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('does not sign out when leaving because the code was accepted', async () => {
    const { type, unmount } = await setup();
    await type('123456');
    await unmount();
    expect(mockSignOut).not.toHaveBeenCalled();
  });
});
