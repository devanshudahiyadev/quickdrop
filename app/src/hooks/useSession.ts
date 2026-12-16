// Session + profile (role) for the whole app, shared through one provider
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { stopSharing } from '@/lib/location';
import { unregisterPush } from '@/lib/push';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';
import { useCartStore } from '@/store/cart.store';
import type { Role } from '@/types/models';

// loading: still reading the stored session
// signedOut: no session
// partial: password step done, phone code not (or the 10 minute window ran out); RLS is still shut
// ready: fully signed in and the profile is loaded
// error: could not verify (network, missing profile, unknown role)
export type SessionStatus = 'loading' | 'signedOut' | 'partial' | 'ready' | 'error';

export interface Profile {
  id: string;
  role: Role;
  fullName: string;
  // Delivery address from the profile (empty when none is set)
  address: string;
}

interface Access {
  status: Exclude<SessionStatus, 'loading' | 'signedOut'>;
  profile: Profile | null;
}

export interface SessionState {
  status: SessionStatus;
  session: Session | null;
  profile: Profile | null;
  // Asks the server again; true when the user is fully signed in with a profile
  refresh: () => Promise<boolean>;
  signOut: () => Promise<void>;
}

const isRole = (value: unknown): value is Role =>
  value === 'customer' || value === 'driver';

// The server decides: is_fully_signed_in() checks the phone step and the 10 minute window, and
// RLS only lets the profile be read after that. The client never infers its own access or role.
async function checkAccess(userId: string): Promise<Access> {
  const { data: fullySignedIn, error } = await supabase.rpc('is_fully_signed_in');
  if (error) {
    return { status: 'error', profile: null };
  }
  if (fullySignedIn !== true) {
    return { status: 'partial', profile: null };
  }
  const { data, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, full_name, address')
    .eq('id', userId)
    .maybeSingle();
  if (profileError || !data || !isRole(data.role)) {
    return { status: 'error', profile: null };
  }
  return {
    status: 'ready',
    profile: {
      id: data.id,
      role: data.role,
      fullName: data.full_name ?? '',
      address: data.address ?? '',
    },
  };
}

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [access, setAccess] = useState<Access | null>(null);
  // True once the first check after start has finished. Before that the app shows a splash; after it,
  // a session that appears mid sign in (password step) must not bounce the UI back to a splash.
  const [booted, setBooted] = useState(false);

  useEffect(() => {
    // Only store the session here; awaiting Supabase calls inside this callback can deadlock the client
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT') {
        // Whatever the cause (Sign Out, expiry, error screen), the next person on this device must not see
        // the previous user's cart or cached data
        queryClient.clear();
        useCartStore.getState().clear();
      }
      setSession(next);
      setLoaded(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  const accessToken = session?.access_token;

  useEffect(() => {
    if (!loaded) {
      return;
    }
    if (!userId) {
      setAccess(null);
      setBooted(true);
      return;
    }
    let cancelled = false;
    checkAccess(userId).then(result => {
      if (!cancelled) {
        setAccess(result);
        setBooted(true);
      }
    });
    return () => {
      cancelled = true;
    };
    // A new access token means a new sign-in step (password, then phone code) or a refresh
  }, [loaded, userId, accessToken]);

  const refresh = useCallback(async () => {
    if (!userId) {
      return false;
    }
    const result = await checkAccess(userId);
    setAccess(result);
    return result.status === 'ready';
  }, [userId]);

  const role = access?.profile?.role;
  const signOut = useCallback(async () => {
    // While still signed in, so the delete is allowed: this phone must stop receiving the driver's pushes
    if (role === 'driver') {
      // The next person on this phone must not be tracked as this driver
      await stopSharing();
      await unregisterPush();
    }
    // Local scope: signing out here must not end the same account's session on another device
    await supabase.auth.signOut({ scope: 'local' });
  }, [role]);

  // A session whose check has not answered yet counts as partial: RLS is shut until the server says otherwise
  const status: SessionStatus = !loaded || !booted
    ? 'loading'
    : !session
    ? 'signedOut'
    : access?.status ?? 'partial';

  const value = useMemo<SessionState>(
    () => ({
      status,
      session,
      profile: access?.profile ?? null,
      refresh,
      signOut,
    }),
    [status, session, access, refresh, signOut],
  );

  return createElement(SessionContext.Provider, { value }, children);
}

export function useSession(): SessionState {
  const value = useContext(SessionContext);
  if (!value) {
    throw new Error('useSession must be used inside <SessionProvider>');
  }
  return value;
}
