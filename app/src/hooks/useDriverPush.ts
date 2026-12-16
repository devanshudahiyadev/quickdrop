// Push for a signed-in driver: register the device and show/route notifications while the driver tree is mounted
import { useEffect } from 'react';
import { listenForPush, registerForPush } from '@/lib/push';

export function useDriverPush() {
  useEffect(() => {
    let cancelled = false;
    let stopRefresh = () => {};
    registerForPush()
      .then(registration => {
        if (cancelled) {
          registration.stop();
        } else {
          stopRefresh = registration.stop;
        }
      })
      .catch(() => undefined);
    const stopListening = listenForPush();
    return () => {
      cancelled = true;
      stopRefresh();
      stopListening();
    };
  }, []);
}
