// Opens a link waiting from a push tap, but only once the app is ready for it: the session is
// restored and the role matches. A tap on a cold start waits through splash and sign in.
import { useCallback, useEffect } from 'react';
import { useSession } from '@/hooks/useSession';
import { navigationRef } from '@/navigation/navigationRef';
import { consumePendingLink, subscribePendingLink } from '@/navigation/pendingLink';

export function useOpenPendingLink() {
  const { status, profile } = useSession();
  const role = profile?.role;

  const open = useCallback(() => {
    if (status !== 'ready' || !navigationRef.isReady()) {
      return;
    }
    if (role === 'driver') {
      const link = consumePendingLink();
      if (link?.type === 'delivery') {
        navigationRef.navigate('DriverApp', {
          screen: 'DeliveryDetail',
          params: { id: link.id },
        });
      }
    } else if (role === 'customer') {
      // Delivery pushes are for drivers: a customer never opens one
      consumePendingLink();
    }
  }, [status, role]);

  useEffect(() => {
    open();
    return subscribePendingLink(open);
  }, [open]);

  // Also run when the navigation container becomes ready (pass it as onReady)
  return open;
}
