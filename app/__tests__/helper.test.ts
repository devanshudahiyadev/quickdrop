import { themes } from '@/theme/theme';
import {
  DELIVERY_FEE_CENTS,
  DRIVER_SPEED_KMH,
  LOW_BATTERY_PERCENT,
  MAX_QTY,
  STALE_AFTER_MS,
} from '@/utils/constant';
import {
  displayStatus,
  etaMinutes,
  formatCountdown,
  isStale,
  itemsLabel,
  maskPhone,
  money,
  navigationUrls,
  needsBatteryWarning,
  thumbToneFor,
  toneColors,
} from '@/utils/helper';

describe('constants', () => {
  it('match the backend and the design', () => {
    expect(DELIVERY_FEE_CENTS).toBe(399);
    expect(LOW_BATTERY_PERCENT).toBe(20);
    expect(STALE_AFTER_MS).toBe(60_000);
    expect(MAX_QTY).toBe(10);
    expect(DRIVER_SPEED_KMH).toBe(25);
  });
});

describe('money', () => {
  it.each([
    [0, '$0.00'],
    [1, '$0.01'],
    [399, '$3.99'],
    [2878, '$28.78'],
    [123450, '$1,234.50'],
    [100000000, '$1,000,000.00'],
  ])('formats %i cents as %s', (cents, expected) => {
    expect(money(cents)).toBe(expected);
  });

  it('shows $0.00 for a value that is not a number', () => {
    expect(money(Number.NaN)).toBe('$0.00');
    expect(money(Number.POSITIVE_INFINITY)).toBe('$0.00');
  });
});

describe('displayStatus', () => {
  it.each([
    ['pending_payment', 'awaiting_payment'],
    ['paid', 'confirmed'],
    ['cancelled', 'cancelled'],
    ['payment_failed', 'payment_failed'],
  ] as const)('order %s without a delivery is %s', (status, expected) => {
    expect(displayStatus({ status })).toBe(expected);
    expect(displayStatus({ status }, null)).toBe(expected);
    expect(displayStatus({ status }, undefined)).toBe(expected);
  });

  it.each(['assigned', 'picked_up', 'delivered', 'cancelled'] as const)(
    'a %s delivery wins over a paid order',
    status => {
      expect(displayStatus({ status: 'paid' }, { status })).toBe(status);
    },
  );
});

describe('etaMinutes', () => {
  const here = { lat: 43.6532, lng: -79.3832 };

  it('is never below one minute, even at the same point', () => {
    expect(etaMinutes(here, here)).toBe(1);
  });

  it('rounds up: ~1 km at 25 km/h is 3 minutes', () => {
    const oneKmNorth = { lat: here.lat + 1 / 111.195, lng: here.lng };
    expect(etaMinutes(here, oneKmNorth)).toBe(3);
  });

  it('uses the driver speed: 25 km takes 60 minutes', () => {
    const north = { lat: here.lat + 25 / 111.195, lng: here.lng };
    expect(etaMinutes(here, north)).toBe(60);
  });

  it('is symmetric', () => {
    const there = { lat: 43.7, lng: -79.4 };
    expect(etaMinutes(here, there)).toBe(etaMinutes(there, here));
  });
});

describe('isStale', () => {
  const recorded = '2026-12-15T10:00:00.000Z';
  const at = Date.parse(recorded);

  it('is fresh at exactly the limit and stale one millisecond after', () => {
    expect(isStale(recorded, at + STALE_AFTER_MS)).toBe(false);
    expect(isStale(recorded, at + STALE_AFTER_MS + 1)).toBe(true);
  });

  it('accepts a Date for now', () => {
    expect(isStale(recorded, new Date(at + 1000))).toBe(false);
    expect(isStale(recorded, new Date(at + 120_000))).toBe(true);
  });

  it('is stale when the date cannot be read', () => {
    expect(isStale('not a date', at)).toBe(true);
  });
});

describe('needsBatteryWarning', () => {
  it('warns under 20 percent, not at 20', () => {
    expect(needsBatteryWarning({ level: 19, isLowPowerMode: false })).toBe(true);
    expect(needsBatteryWarning({ level: 20, isLowPowerMode: false })).toBe(false);
    expect(needsBatteryWarning({ level: 0, isLowPowerMode: false })).toBe(true);
  });

  it('warns in low power mode at any level', () => {
    expect(needsBatteryWarning({ level: 80, isLowPowerMode: true })).toBe(true);
  });

  // The contract has no charging flag: only the level rising to 20 or Battery Saver turning off clears it
  it('stops warning once the level reaches 20 and Battery Saver is off', () => {
    expect(needsBatteryWarning({ level: 19, isLowPowerMode: false })).toBe(true);
    expect(needsBatteryWarning({ level: 100, isLowPowerMode: false })).toBe(false);
  });

  it('never treats an unknown level (-1) as low', () => {
    expect(needsBatteryWarning({ level: -1, isLowPowerMode: false })).toBe(false);
    expect(needsBatteryWarning({ level: -1, isLowPowerMode: true })).toBe(true);
  });
});

describe('maskPhone', () => {
  it('keeps the country code and the last four digits', () => {
    expect(maskPhone('+15550100001')).toBe('+1 •••• •••• 0001');
  });

  it('works without a country code', () => {
    expect(maskPhone('5550100004')).toBe('•••• •••• 0004');
  });

  it('never leaks a short number', () => {
    expect(maskPhone('12')).toBe('••••');
    expect(maskPhone('')).toBe('••••');
  });
});

describe('itemsLabel', () => {
  it('uses the singular only for one', () => {
    expect(itemsLabel(0)).toBe('0 items');
    expect(itemsLabel(1)).toBe('1 item');
    expect(itemsLabel(2)).toBe('2 items');
  });
});

describe('thumbToneFor', () => {
  it('is stable for a product id and always a known tone', () => {
    expect(thumbToneFor('abc-1')).toBe(thumbToneFor('abc-1'));
    expect(['primary', 'warning', 'success', 'neutral']).toContain(thumbToneFor('x-7'));
  });

  it('does not throw on an empty id', () => {
    expect(thumbToneFor('')).toBe('primary');
  });
});

describe('toneColors', () => {
  it.each(['light', 'dark'] as const)('pairs each tone with its own soft fill and ink in %s', mode => {
    const c = themes[mode];
    expect(toneColors(c, 'primary')).toEqual({ background: c.primarySoft, text: c.primaryInk, accent: c.primary });
    expect(toneColors(c, 'warning')).toEqual({ background: c.warningSoft, text: c.warningInk, accent: c.warning });
    expect(toneColors(c, 'success')).toEqual({ background: c.successSoft, text: c.successInk, accent: c.success });
    expect(toneColors(c, 'danger')).toEqual({ background: c.dangerSoft, text: c.dangerInk, accent: c.danger });
    expect(toneColors(c, 'neutral')).toEqual({ background: c.neutralSoft, text: c.neutralInk, accent: c.inkSubtle });
  });
});

describe('formatCountdown', () => {
  it.each([
    [30, '0:30'],
    [24, '0:24'],
    [9, '0:09'],
    [0, '0:00'],
    [60, '1:00'],
    [90, '1:30'],
    [-5, '0:00'],
    [24.9, '0:24'],
  ])('formats %s seconds as %s', (seconds, expected) => {
    expect(formatCountdown(seconds)).toBe(expected);
  });
});

describe('navigationUrls', () => {
  it('builds the Google Maps navigation link on Android, with a web fallback', () => {
    expect(navigationUrls('android', 43.6532, -79.3832)).toEqual({
      primary: 'google.navigation:q=43.6532,-79.3832',
      fallback: 'https://www.google.com/maps/dir/?api=1&destination=43.6532,-79.3832',
    });
  });

  it('builds the Apple Maps link on iOS, with a web fallback', () => {
    expect(navigationUrls('ios', 43.6532, -79.3832)).toEqual({
      primary: 'maps://?daddr=43.6532,-79.3832',
      fallback: 'https://maps.apple.com/?daddr=43.6532,-79.3832',
    });
  });

  it('keeps negative and whole-number coordinates as they are', () => {
    expect(navigationUrls('android', -33, 151).primary).toBe('google.navigation:q=-33,151');
    expect(navigationUrls('ios', 0, -0.5).primary).toBe('maps://?daddr=0,-0.5');
  });
});
