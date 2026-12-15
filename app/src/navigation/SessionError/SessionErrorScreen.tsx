// Container for the account error state
import { useState } from 'react';
import { useSession } from '@/hooks/useSession';
import { SessionErrorView } from '@/navigation/SessionError/SessionErrorView';

export function SessionErrorScreen() {
  const { refresh, signOut } = useSession();
  const [busy, setBusy] = useState(false);

  const onSignOut = async () => {
    setBusy(true);
    try {
      await signOut();
    } finally {
      setBusy(false);
    }
  };

  return <SessionErrorView busy={busy} onRetry={refresh} onSignOut={onSignOut} />;
}
