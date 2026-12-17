// Whether notifications are allowed right now; checked again when the app returns from Settings
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { getPushPermission } from '@/lib/push';
import type { PushPermission } from '@/lib/push';

export function usePushPermission(): PushPermission | 'unknown' {
  const [permission, setPermission] = useState<PushPermission | 'unknown'>('unknown');

  useEffect(() => {
    let alive = true;
    const check = () => {
      getPushPermission()
        .then(result => alive && setPermission(result))
        .catch(() => undefined);
    };
    check();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        check();
      }
    });
    return () => {
      alive = false;
      subscription.remove();
    };
  }, []);

  return permission;
}
