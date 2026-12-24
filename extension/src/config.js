// BugSnap Configuration
// Replace CHECKOUT_URL and STORE_ID with your Lemon Squeezy product details before publishing.
export const CONFIG = {
  APP_NAME: 'BugSnap',
  VERSION: '1.0.0',
  PRICE_LABEL: '$19 Lifetime',
  EARLY_BIRD_LABEL: '$9 Early Bird',
  // Replace with your live Lemon Squeezy checkout link:
  CHECKOUT_URL: 'https://bugsnap.lemonsqueezy.com/buy/your-product-id',
  // Optional: set your numeric Lemon Squeezy store_id to lock validation to your store
  EXPECTED_STORE_ID: null,
  LEMON_ACTIVATE_URL: 'https://api.lemonsqueezy.com/v1/licenses/activate',
  LEMON_VALIDATE_URL: 'https://api.lemonsqueezy.com/v1/licenses/validate',
  // Local test key prefix for development preview (remove or set ALLOW_DEMO_KEY = false in production)
  ALLOW_DEMO_KEY: true,
  DEMO_KEY: 'BUGSNAP-PRO-DEMO-2026',
  MAX_CONSOLE_LOGS: 100,
  MAX_NETWORK_LOGS: 100
};
