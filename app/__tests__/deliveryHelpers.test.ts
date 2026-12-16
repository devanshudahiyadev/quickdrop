import { DELIVERY_ERRORS, NEW_TAG_MS } from '@/utils/constant';
import {
  deliveryErrorMessage,
  deliveryLinkFrom,
  isDeliveredToday,
  isNewDelivery,
  shortName,
} from '@/utils/helper';

describe('isNewDelivery', () => {
  const now = new Date(2026, 11, 16, 12, 0, 0).getTime();

  it('is new within the first minute', () => {
    expect(isNewDelivery(new Date(now - 5_000).toISOString(), now)).toBe(true);
    expect(isNewDelivery(new Date(now - NEW_TAG_MS + 1).toISOString(), now)).toBe(true);
  });
  it('is not new from the minute mark on', () => {
    expect(isNewDelivery(new Date(now - NEW_TAG_MS).toISOString(), now)).toBe(false);
    expect(isNewDelivery(new Date(now - 10 * 60_000).toISOString(), now)).toBe(false);
  });
  it('treats a small clock skew as new and an unreadable date as not new', () => {
    expect(isNewDelivery(new Date(now + 2_000).toISOString(), now)).toBe(true);
    expect(isNewDelivery('nope', now)).toBe(false);
  });
});

describe('isDeliveredToday', () => {
  const now = new Date(2026, 11, 16, 20, 0).getTime();
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 0).toISOString();

  it('is true for a delivery earlier the same day', () => {
    expect(isDeliveredToday(at(16, 0), now)).toBe(true);
    expect(isDeliveredToday(at(16, 9), now)).toBe(true);
  });
  it('is false for another day', () => expect(isDeliveredToday(at(15, 23), now)).toBe(false));
  it('is false when there is no usable time', () => {
    expect(isDeliveredToday(null, now)).toBe(false);
    expect(isDeliveredToday('nope', now)).toBe(false);
  });
});

describe('shortName', () => {
  it('gives first name and last initial', () => expect(shortName('Sam Taylor')).toBe('Sam T.'));
  it('uses the last word and ignores extra spaces', () => {
    expect(shortName('  Ana  Maria   perez ')).toBe('Ana P.');
  });
  it('keeps one word and handles empty', () => {
    expect(shortName('Cher')).toBe('Cher');
    expect(shortName('   ')).toBe('');
  });
});

describe('deliveryErrorMessage', () => {
  it('words each code advance_delivery raises', () => {
    expect(deliveryErrorMessage('22023')).toBe(DELIVERY_ERRORS['22023']);
    expect(deliveryErrorMessage('P0002')).toBe(DELIVERY_ERRORS.P0002);
    expect(deliveryErrorMessage('42501')).toBe(DELIVERY_ERRORS['42501']);
    expect(deliveryErrorMessage('network')).toBe(DELIVERY_ERRORS.network);
  });
  it('falls back for anything else', () => {
    expect(deliveryErrorMessage('XX000')).toBe(DELIVERY_ERRORS.fallback);
    expect(deliveryErrorMessage('')).toBe(DELIVERY_ERRORS.fallback);
  });
});

describe('deliveryLinkFrom', () => {
  it('accepts a new_delivery push with a delivery id', () => {
    expect(deliveryLinkFrom({ type: 'new_delivery', deliveryId: 'd-1' })).toEqual({ type: 'delivery', id: 'd-1' });
  });

  it('rejects any other shape', () => {
    expect(deliveryLinkFrom({ type: 'promo', deliveryId: 'd-1' })).toBeNull();
    expect(deliveryLinkFrom({ type: 'new_delivery' })).toBeNull();
    expect(deliveryLinkFrom({ type: 'new_delivery', deliveryId: '' })).toBeNull();
    expect(deliveryLinkFrom({ type: 'new_delivery', deliveryId: 5 })).toBeNull();
    expect(deliveryLinkFrom(undefined)).toBeNull();
    expect(deliveryLinkFrom(null)).toBeNull();
    expect(deliveryLinkFrom('d-1')).toBeNull();
  });
});
