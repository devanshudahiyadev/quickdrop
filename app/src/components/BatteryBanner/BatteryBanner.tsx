// Low-battery / Low Power Mode warning from the native BatteryModule; renders nothing when all is fine
import { Button } from '@/components/Button/Button';
import { InlineAlert } from '@/components/InlineAlert/InlineAlert';
import type { BatteryStatus } from '@/types/models';
import { LOW_BATTERY_PERCENT } from '@/utils/constant';
import { needsBatteryWarning } from '@/utils/helper';

interface BatteryBannerProps {
  status: BatteryStatus;
  onContinue?: () => void;
  onCancel?: () => void;
}

export function BatteryBanner({ status, onContinue, onCancel }: BatteryBannerProps) {
  if (!needsBatteryWarning(status)) {
    return null;
  }
  const level = Math.round(status.level);
  // Level -1 means unknown: only Low Power Mode can trigger the banner then
  const low = level >= 0 && level < LOW_BATTERY_PERCENT;
  const title = low ? `Battery at ${level}%` : 'Low Power Mode is on';
  const message = low
    ? `Charge before you start. Live tracking stops if your phone dies${
        status.isLowPowerMode
          ? ', and Low Power Mode slows location updates.'
          : '.'
      }`
    : 'Location updates may slow down. Turn it off for accurate live tracking.';

  return (
    <InlineAlert
      tone={low ? 'warning' : 'info'}
      icon={low ? 'battery' : 'bolt'}
      title={title}
      urgent
      actions={
        onContinue ? (
          <>
            <Button size="sm" variant="secondary" onPress={onCancel}>
              Not Now
            </Button>
            <Button size="sm" onPress={onContinue}>
              Start Anyway
            </Button>
          </>
        ) : undefined
      }>
      {message}
    </InlineAlert>
  );
}
