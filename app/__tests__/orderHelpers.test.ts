import {
  formatClock,
  formatPlacedAt,
  isAbandonedPending,
  isCancellable,
  isPastStatus,
  orderNumber,
} from '@/utils/helper';
import { PENDING_HIDE_MS } from '@/utils/constant';

// Built from local parts so the expectations hold in any time zone
const at = (month: number, day: number, hour = 12, minute = 0) =>
  new Date(2026, month - 1, day, hour, minute).toISOString();

describe('orderNumber', () => {
  it('prefixes the number', () => expect(orderNumber(1044)).toBe('QD-1044'));
});

describe('isPastStatus / isCancellable', () => {
  it('puts finished orders in Past', () => {
    expect(isPastStatus('delivered')).toBe(true);
    expect(isPastStatus('cancelled')).toBe(true);
    expect(isPastStatus('payment_failed')).toBe(true);
    expect(isPastStatus('picked_up')).toBe(false);
    expect(isPastStatus('awaiting_payment')).toBe(false);
  });

  it('allows cancelling only before pickup', () => {
    expect(isCancellable('confirmed')).toBe(true);
    expect(isCancellable('assigned')).toBe(true);
    expect(isCancellable('picked_up')).toBe(false);
    expect(isCancellable('delivered')).toBe(false);
    expect(isCancellable('cancelled')).toBe(false);
  });
});

describe('isAbandonedPending', () => {
  const now = new Date(2026, 11, 16, 12, 0).getTime();

  it('hides an unpaid order older than 30 minutes', () => {
    const createdAt = new Date(now - PENDING_HIDE_MS - 1000).toISOString();
    expect(isAbandonedPending({ status: 'pending_payment', createdAt }, now)).toBe(true);
  });

  it('keeps a recent unpaid order', () => {
    const createdAt = new Date(now - 60_000).toISOString();
    expect(isAbandonedPending({ status: 'pending_payment', createdAt }, now)).toBe(false);
  });

  it('never hides an order in any other status', () => {
    const createdAt = new Date(now - 5 * PENDING_HIDE_MS).toISOString();
    expect(isAbandonedPending({ status: 'paid', createdAt }, now)).toBe(false);
    expect(isAbandonedPending({ status: 'payment_failed', createdAt }, now)).toBe(false);
  });
});

describe('formatClock', () => {
  it('formats a 12-hour clock', () => {
    expect(formatClock(at(12, 16, 18, 12))).toBe('6:12 pm');
    expect(formatClock(at(12, 16, 0, 5))).toBe('12:05 am');
    expect(formatClock(at(12, 16, 12, 0))).toBe('12:00 pm');
  });

  it('is empty when there is no readable time', () => {
    expect(formatClock(null)).toBe('');
    expect(formatClock(undefined)).toBe('');
    expect(formatClock('nope')).toBe('');
  });
});

describe('formatPlacedAt', () => {
  const now = new Date(2026, 11, 16, 20, 0).getTime();

  it('says Today with the time', () => {
    expect(formatPlacedAt(at(12, 16, 18, 12), now)).toBe('Today 6:12 pm');
  });
  it('says Yesterday', () => expect(formatPlacedAt(at(12, 15, 9, 0), now)).toBe('Yesterday'));
  it('uses month and day for older orders', () => {
    expect(formatPlacedAt(at(12, 9), now)).toBe('Dec 9');
  });
  it('is empty for an unreadable date', () => expect(formatPlacedAt('nope', now)).toBe(''));
});
