// Sign in step 2 of 2: the phone code
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from '@/hooks/useSession';
import { supabase } from '@/lib/supabase';
import { AUTH_MESSAGES, OTP_LENGTH, RESEND_SECONDS } from '@/utils/constant';
import { formatCountdown } from '@/utils/helper';

export function useVerifyPhone({ phone }: { phone: string }) {
  const { refresh, signOut } = useSession();
  const [code, setCodeState] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  // The code was just sent when this screen opened, so the countdown starts full
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const inFlight = useRef(false);
  // Set once the phone step succeeded: from then on the session must stay (the navigator swaps trees)
  const verified = useRef(false);

  // One interval runs while counting; it restarts only when the countdown starts again
  const counting = secondsLeft > 0;
  useEffect(() => {
    if (!counting) {
      return;
    }
    const id = setInterval(() => setSecondsLeft(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [counting]);

  // Leaving this screen any way except success (header back, iOS swipe, Android back) ends the half session
  useEffect(
    () => () => {
      if (!verified.current) {
        signOut();
      }
    },
    [signOut],
  );

  const verify = useCallback(
    async (token: string) => {
      if (inFlight.current || token.length !== OTP_LENGTH) {
        return;
      }
      inFlight.current = true;
      setBusy(true);
      setError(undefined);
      try {
        const { error: verifyError } = await supabase.auth.verifyOtp({
          phone,
          token,
          type: 'sms',
        });
        if (verifyError) {
          if (isAuthRetryableFetchError(verifyError)) {
            setError(AUTH_MESSAGES.offline);
          } else {
            setError(AUTH_MESSAGES.codeWrong);
            setCodeState('');
          }
          return;
        }
        verified.current = true;
        // The server decides whether this is a full sign in (phone step inside the 10 minute window)
        const fullySignedIn = await refresh();
        if (!fullySignedIn) {
          verified.current = false;
          setTimedOut(true);
          setError(AUTH_MESSAGES.timedOut);
          await signOut();
        }
      } finally {
        inFlight.current = false;
        setBusy(false);
      }
    },
    [phone, refresh, signOut],
  );

  const setCode = useCallback(
    (value: string) => {
      const digits = value.replace(/\D/g, '').slice(0, OTP_LENGTH);
      setCodeState(digits);
      setError(undefined);
      if (digits.length === OTP_LENGTH) {
        verify(digits);
      }
    },
    [verify],
  );

  const resend = useCallback(async () => {
    if (secondsLeft > 0 || inFlight.current || timedOut) {
      return;
    }
    setError(undefined);
    const { error: sendError } = await supabase.auth.signInWithOtp({
      phone,
      options: { shouldCreateUser: false },
    });
    if (sendError) {
      setError(AUTH_MESSAGES.codeNotSent);
      return;
    }
    setCodeState('');
    setSecondsLeft(RESEND_SECONDS);
  }, [phone, secondsLeft, timedOut]);

  return {
    code,
    setCode,
    error,
    busy,
    timedOut,
    canVerify: code.length === OTP_LENGTH && !busy && !timedOut,
    verify: () => verify(code),
    canResend: secondsLeft <= 0 && !busy && !timedOut,
    resendLabel:
      secondsLeft > 0
        ? `Resend code in ${formatCountdown(secondsLeft)}`
        : 'Resend code',
    resend,
  };
}
