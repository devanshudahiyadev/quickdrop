---
name: native-module
description: Use when writing or changing Swift or Kotlin code in app/ios or app/android,
  including the BatteryModule.
---

## Rules
- No third-party native libraries for this module. Only platform APIs:
  iOS UIDevice (batteryLevel, isBatteryMonitoringEnabled), ProcessInfo.isLowPowerModeEnabled,
  NSNotification.Name.NSProcessInfoPowerStateDidChange, UIDevice.batteryLevelDidChangeNotification.
  Android BatteryManager (BATTERY_PROPERTY_CAPACITY), PowerManager.isPowerSaveMode,
  ACTION_BATTERY_CHANGED and ACTION_POWER_SAVE_MODE_CHANGED broadcasts.
- Same JS contract on both platforms: getStatus(): Promise<{ level: number (0-100, -1 if
  unknown), isLowPowerMode: boolean }>, and an event "BatteryStatusChanged" with the same shape.
- Start observers in startObserving/addListener, stop them in stopObserving/removeListeners.
  No leaks.
- Simulator returns -1 on iOS: handle it in JS as "unknown", never as low.
- One typed JS wrapper in src/native/Battery.ts; screens never touch NativeModules directly.

## Steps
1. Plan: files per platform, registration (package/bridge), the JS wrapper. Wait for OK.
2. Write Swift + ObjC bridge file (RCT_EXTERN_MODULE) and Kotlin module + package.
3. Build both platforms (xcodebuild via npm run ios, ./gradlew assembleDebug).
4. Jest test for the wrapper with a mocked NativeModules.
5. Explain each native file line by line (interview prep). Commit.
