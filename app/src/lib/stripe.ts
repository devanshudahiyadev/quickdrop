// Stripe setup. This app runs in test mode only, so only a test publishable key is accepted.
const TEST_KEY_PREFIX = 'pk_test_';

// The key to hand to StripeProvider, or null when payments are not configured (missing or not a test key)
export function stripePublishableKey(raw: string | null | undefined): string | null {
  return raw && raw.startsWith(TEST_KEY_PREFIX) ? raw : null;
}
