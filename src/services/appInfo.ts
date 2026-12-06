import { Capacitor } from '@capacitor/core';

export const APP_VERSION = '2.2.1';
export const APP_BUILD_CODE = 5;
export const SUPPORT_EMAIL = 'vycversa07@gmail.com';

// Secure server endpoint for feedback submission (no credentials or API keys stored client-side).
export const PUBLIC_BACKEND_BASE_URL = 'https://rococo-alfajores-2bb69a.netlify.app';

export function getFeedbackApiUrl(): string {
  if (Capacitor.isNativePlatform()) {
    return `${PUBLIC_BACKEND_BASE_URL}/.netlify/functions/feedback`;
  }
  if (typeof window !== 'undefined' && window.location.hostname === 'localhost') {
    return '/api/feedback';
  }
  return '/.netlify/functions/feedback';
}
