import { Capacitor } from '@capacitor/core';

export const APP_VERSION = '3.0.0';
export const APP_EDITION_NAME = 'Vyc Versa 3.0 Ecosystem';
export const APP_BUILD_CODE = 23;
export const SUPPORT_EMAIL = 'vycversa07@gmail.com';

// Remote Netlify Functions base URL for native APK requests (no credentials stored client-side).
export const PUBLIC_BACKEND_BASE_URL = 'https://rococo-alfajores-2bb69a.netlify.app';
export const PRIVACY_POLICY_URL = `${PUBLIC_BACKEND_BASE_URL}/privacy-policy.html`;

export function getFeedbackApiUrl(): string {
  if (Capacitor.isNativePlatform()) {
    return `${PUBLIC_BACKEND_BASE_URL}/.netlify/functions/feedback`;
  }
  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    return '/api/feedback';
  }
  return '/.netlify/functions/feedback';
}
