import { APP_VERSION, getFeedbackApiUrl, SUPPORT_EMAIL } from './appInfo';
import { DeviceInfoPayload, nativeNotifications } from './nativeNotifications';

export type FeedbackCategory =
  | 'General Feedback'
  | 'Bug Report'
  | 'Feature Request'
  | 'UI/UX Suggestions'
  | 'Other';

export const FEEDBACK_CATEGORIES: FeedbackCategory[] = [
  'General Feedback',
  'Bug Report',
  'Feature Request',
  'UI/UX Suggestions',
  'Other',
];

export const FEEDBACK_MAX_LENGTH = 2000;
export const SUGGESTIONS_MAX_LENGTH = 1000;
export const USER_NAME_MAX_LENGTH = 80;

export interface FeedbackFormInput {
  userName?: string;
  category: FeedbackCategory;
  rating: number;
  message: string;
  suggestions?: string;
}

export interface FeedbackSubmissionPayload {
  submissionId: string;
  userName?: string;
  category: FeedbackCategory;
  rating: number;
  message: string;
  suggestions?: string;
  appName: string;
  appVersion: string;
  deviceInfo: DeviceInfoPayload;
  submittedAt: string;
  recipientEmail: string;
}

export interface FeedbackSubmitResult {
  ok: boolean;
  deliveryId?: string;
  submittedAt?: string;
  error?: string;
}

let activeInFlightSubmission = false;
let lastSuccessSignature = '';
let lastSuccessTimestamp = 0;
const CLIENT_DUP_COOLDOWN_MS = 60_000;

function createSubmissionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `fb-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function buildSignature(input: FeedbackFormInput): string {
  return [
    input.category,
    String(input.rating),
    (input.userName || '').trim().toLowerCase(),
    input.message.trim().toLowerCase(),
    (input.suggestions || '').trim().toLowerCase(),
  ].join('|');
}

export function resetFeedbackSubmissionStateForTests(): void {
  activeInFlightSubmission = false;
  lastSuccessSignature = '';
  lastSuccessTimestamp = 0;
}

export function validateFeedbackInput(input: FeedbackFormInput): string | null {
  if (!FEEDBACK_CATEGORIES.includes(input.category)) {
    return 'Please select a valid feedback category.';
  }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    return 'Please select a rating from 1 to 5 stars.';
  }
  const userName = (input.userName || '').trim();
  if (userName.length > USER_NAME_MAX_LENGTH) {
    return `Name must be ${USER_NAME_MAX_LENGTH} characters or fewer.`;
  }
  const trimmed = input.message.trim();
  if (!trimmed) {
    return 'Please enter your feedback message before submitting.';
  }
  if (trimmed.length < 3) {
    return 'Please write at least 3 characters in your feedback message.';
  }
  if (trimmed.length > FEEDBACK_MAX_LENGTH) {
    return `Feedback message must be ${FEEDBACK_MAX_LENGTH} characters or fewer.`;
  }
  const suggestions = (input.suggestions || '').trim();
  if (suggestions.length > SUGGESTIONS_MAX_LENGTH) {
    return `Suggestions must be ${SUGGESTIONS_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

export async function buildFeedbackPayload(
  input: FeedbackFormInput
): Promise<FeedbackSubmissionPayload> {
  const deviceInfo = await nativeNotifications.getDeviceInfo();
  const cleanName = (input.userName || '').trim();
  const cleanSuggestions = (input.suggestions || '').trim();
  return {
    submissionId: createSubmissionId(),
    ...(cleanName ? { userName: cleanName } : {}),
    category: input.category,
    rating: input.rating,
    message: input.message.trim(),
    ...(cleanSuggestions ? { suggestions: cleanSuggestions } : {}),
    appName: 'Vyc Versa',
    appVersion: APP_VERSION,
    deviceInfo,
    submittedAt: new Date().toISOString(),
    recipientEmail: SUPPORT_EMAIL,
  };
}

export async function submitFeedback(input: FeedbackFormInput): Promise<FeedbackSubmitResult> {
  if (activeInFlightSubmission) {
    return {
      ok: false,
      error: 'A feedback submission is already in progress. Please wait.',
    };
  }

  const validationError = validateFeedbackInput(input);
  if (validationError) {
    return { ok: false, error: validationError };
  }

  const sig = buildSignature(input);
  if (lastSuccessSignature === sig && Date.now() - lastSuccessTimestamp < CLIENT_DUP_COOLDOWN_MS) {
    return {
      ok: false,
      error: 'This exact feedback was already submitted moments ago.',
    };
  }

  activeInFlightSubmission = true;
  const payload = await buildFeedbackPayload(input);
  const endpoint = getFeedbackApiUrl();

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = (await response.json().catch(() => null)) as {
      ok?: boolean;
      id?: string;
      error?: string;
    } | null;

    if (!data) {
      return {
        ok: false,
        error: response.ok
          ? `Feedback backend did not confirm email delivery. Please retry or email ${SUPPORT_EMAIL}.`
          : `Unable to deliver feedback right now (HTTP ${response.status}). Please retry or email ${SUPPORT_EMAIL}.`,
      };
    }

    if (!response.ok || !data.ok) {
      return {
        ok: false,
        error:
          data.error ||
          `Unable to deliver feedback right now (HTTP ${response.status}). Please retry or email ${SUPPORT_EMAIL}.`,
      };
    }

    lastSuccessSignature = sig;
    lastSuccessTimestamp = Date.now();
    return {
      ok: true,
      deliveryId: data.id,
      submittedAt: payload.submittedAt,
    };
  } catch {
    return {
      ok: false,
      error: `Network error while reaching feedback service. Check your internet connection or email ${SUPPORT_EMAIL}.`,
    };
  } finally {
    activeInFlightSubmission = false;
  }
}
