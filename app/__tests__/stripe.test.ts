import { stripePublishableKey } from '@/lib/stripe';

describe('stripePublishableKey', () => {
  it('accepts a test key', () => {
    expect(stripePublishableKey('pk_test_abc123')).toBe('pk_test_abc123');
  });

  it.each([['pk_live_abc123'], ['sk_test_abc123'], [''], [null], [undefined], ['test_pk_abc']])(
    'refuses %p: payments are not configured',
    key => {
      expect(stripePublishableKey(key as string | null | undefined)).toBeNull();
    },
  );
});
