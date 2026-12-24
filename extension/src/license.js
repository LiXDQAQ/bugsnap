import { CONFIG } from './config.js';

const STORAGE_KEY = 'bugsnapLicense';

export async function getLicenseState() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  const lic = data[STORAGE_KEY];
  if (!lic || !lic.isPro) {
    return { isPro: false, licenseKey: null, customerEmail: null, isDemo: false };
  }
  return lic;
}

export async function activateLicense(rawKey) {
  const key = String(rawKey || '').trim();
  if (!key) {
    return { ok: false, error: 'Please enter a license key.' };
  }

  // Allow local demo key for testing before connecting Lemon Squeezy
  if (CONFIG.ALLOW_DEMO_KEY && key.toUpperCase() === CONFIG.DEMO_KEY) {
    const state = {
      isPro: true,
      isDemo: true,
      licenseKey: key.toUpperCase(),
      customerEmail: 'demo@bugsnap.dev',
      activatedAt: new Date().toISOString()
    };
    await chrome.storage.local.set({ [STORAGE_KEY]: state });
    return { ok: true, state };
  }

  try {
    const body = new URLSearchParams({
      license_key: key,
      instance_name: `BugSnap-Chrome-${navigator.platform || 'Web'}`
    });

    const response = await fetch(CONFIG.LEMON_ACTIVATE_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: body.toString()
    });

    const data = await response.json();

    if (!response.ok || !data.activated) {
      return {
        ok: false,
        error: data.error || 'Invalid or already maxed-out license key.'
      };
    }

    if (CONFIG.EXPECTED_STORE_ID && data.meta?.store_id !== CONFIG.EXPECTED_STORE_ID) {
      return { ok: false, error: 'License key does not belong to this product.' };
    }

    const state = {
      isPro: true,
      isDemo: false,
      licenseKey: key,
      instanceId: data.instance?.id || null,
      customerEmail: data.meta?.customer_email || null,
      activatedAt: new Date().toISOString()
    };

    await chrome.storage.local.set({ [STORAGE_KEY]: state });
    return { ok: true, state };
  } catch (err) {
    return {
      ok: false,
      error: `Network error verifying license: ${err.message}`
    };
  }
}

export async function deactivateLicense() {
  await chrome.storage.local.remove(STORAGE_KEY);
  return { ok: true };
}
