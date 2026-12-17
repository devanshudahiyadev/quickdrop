// Typed wrapper over the native BatteryModule (Swift on iOS, Kotlin on Android).
// Screens use this file, never NativeModules. If the module is missing it reports "unknown" and never throws.
import { NativeEventEmitter, NativeModules } from 'react-native';
import type { BatteryStatus } from '@/types/models';

const BATTERY_EVENT = 'BatteryStatusChanged';

// level -1 = unknown (iOS simulator); it is never treated as low
export const UNKNOWN_BATTERY: BatteryStatus = { level: -1, isLowPowerMode: false };

interface NativeBattery {
  getStatus: () => Promise<BatteryStatus>;
}

const nativeModule = (): NativeBattery | undefined => NativeModules.BatteryModule;

// Created on first use: NativeEventEmitter needs the module to exist
let emitter: NativeEventEmitter | null = null;
function getEmitter(module: NativeBattery): NativeEventEmitter {
  if (!emitter) {
    emitter = new NativeEventEmitter(module as never);
  }
  return emitter;
}

export async function getBatteryStatus(): Promise<BatteryStatus> {
  const module = nativeModule();
  if (!module) {
    return UNKNOWN_BATTERY;
  }
  try {
    const status = await module.getStatus();
    return { level: status.level, isLowPowerMode: status.isLowPowerMode };
  } catch {
    return UNKNOWN_BATTERY;
  }
}

// Returns the unsubscribe function. The native side listens only while at least one subscription exists.
export function onBatteryChange(callback: (status: BatteryStatus) => void): () => void {
  const module = nativeModule();
  if (!module) {
    return () => undefined;
  }
  const subscription = getEmitter(module).addListener(BATTERY_EVENT, payload => {
    const status = payload as BatteryStatus;
    callback({ level: status.level, isLowPowerMode: status.isLowPowerMode });
  });
  return () => subscription.remove();
}
