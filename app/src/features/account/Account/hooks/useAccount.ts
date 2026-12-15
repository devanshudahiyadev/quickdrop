// Account data and the sign out action
import { useCallback, useRef, useState } from 'react';
import { useSession } from '@/hooks/useSession';
import { ROLE_LABEL } from '@/utils/constant';

export function useAccount() {
  const { profile, session, signOut } = useSession();
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  const onSignOut = useCallback(async () => {
    if (inFlight.current) {
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      // The navigator swaps to the sign in screen as soon as the session ends
      await signOut();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [signOut]);

  return {
    name: profile?.fullName ?? '',
    email: session?.user.email ?? '',
    roleLabel: profile ? ROLE_LABEL[profile.role] : '',
    busy,
    onSignOut,
  };
}
