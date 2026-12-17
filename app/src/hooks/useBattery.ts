// The phone's battery status: read once, then kept live while the component is mounted
import { useEffect, useState } from 'react';
import { getBatteryStatus, onBatteryChange, UNKNOWN_BATTERY } from '@/native/Battery';
import type { BatteryStatus } from '@/types/models';

export function useBattery(): BatteryStatus {
  const [status, setStatus] = useState<BatteryStatus>(UNKNOWN_BATTERY);

  useEffect(() => {
    let active = true;
    // Subscribe first so a change between the read and the subscription is not missed
    const unsubscribe = onBatteryChange(next => {
      if (active) {
        setStatus(next);
      }
    });
    getBatteryStatus().then(first => {
      if (active) {
        setStatus(first);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return status;
}
