// Sign in step 1 of 2: password, then the phone code is sent
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { useCallback, useRef, useState } from 'react';
import { useSession } from '@/hooks/useSession';
import { supabase } from '@/lib/supabase';
import { AUTH_MESSAGES } from '@/utils/constant';

export interface CodeTarget {
  phone: string;
  masked: string;
}

// What rpc('mark_password_step') returns: the phone to text and its masked form for display
interface PasswordStepRow {
  phone: string;
  masked: string;
}

interface UseSignInOptions {
  onCodeSent: (target: CodeTarget) => void;
}

export function useSignIn({ onCodeSent }: UseSignInOptions) {
  const { signOut } = useSession();
  const [email, setEmailState] = useState('');
  const [password, setPasswordState] = useState('');
  const [passwordError, setPasswordError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);
  // A ref guards against a second tap landing before the busy state re-renders
  const inFlight = useRef(false);

  const clearErrors = () => {
    setPasswordError(undefined);
    setFormError(undefined);
  };
  const setEmail = useCallback((value: string) => {
    setEmailState(value);
    clearErrors();
  }, []);
  const setPassword = useCallback((value: string) => {
    setPasswordState(value);
    clearErrors();
  }, []);

  const submit = useCallback(async () => {
    if (inFlight.current) {
      return;
    }
    clearErrors();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setPasswordError(AUTH_MESSAGES.invalidCredentials);
      return;
    }

    inFlight.current = true;
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (error) {
        setPasswordError(
          isAuthRetryableFetchError(error)
            ? AUTH_MESSAGES.offline
            : AUTH_MESSAGES.invalidCredentials,
        );
        return;
      }

      // The password was right. From here a failure is about the code, not the credentials,
      // and the half-finished session must not stay behind.
      const { data, error: stepError } = await supabase.rpc('mark_password_step');
      const target = (data as PasswordStepRow[] | null)?.[0];
      if (stepError || !target?.phone) {
        await signOut();
        setFormError(AUTH_MESSAGES.codeNotSent);
        return;
      }
      const { error: otpError } = await supabase.auth.signInWithOtp({
        phone: target.phone,
        options: { shouldCreateUser: false },
      });
      if (otpError) {
        await signOut();
        setFormError(AUTH_MESSAGES.codeNotSent);
        return;
      }
      onCodeSent({ phone: target.phone, masked: target.masked });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [email, password, onCodeSent, signOut]);

  return {
    email,
    setEmail,
    password,
    setPassword,
    passwordError,
    formError,
    busy,
    submit,
  };
}
