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

export interface FeedbackSubmissionPayload {
  category: FeedbackCategory;
  message: string;
  appVersion: string;
  deviceInfo: DeviceInfoPayload;
  submittedAt: string;
  recipientEmail: string;
}

export interface FeedbackSubmitResult {
  ok: boolean;
  error?: string;
}

export function validateFeedbackInput(category: string, message: string): string | null {
  if (!FEEDBACK_CATEGORIES.includes(category as FeedbackCategory)) {
    return 'Please select a valid feedback category.';
  }
  const trimmed = message.trim();
  if (!trimmed) {
    return 'Please enter your feedback message before submitting.';
  }
  if (trimmed.length < 5) {
    return 'Please write at least 5 characters so we can understand your feedback.';
  }
  if (trimmed.length > FEEDBACK_MAX_LENGTH) {
    return `Feedback must be ${FEEDBACK_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

export async function buildFeedbackPayload(
  category: FeedbackCategory,
  message: string
): Promise<FeedbackSubmissionPayload> {
  const deviceInfo = await nativeNotifications.getDeviceInfo();
  return {
    category,
    message: message.trim(),
    appVersion: APP_VERSION,
    deviceInfo,
    submittedAt: new Date().toISOString(),
    recipientEmail: SUPPORT_EMAIL,
  };
}

export async function submitFeedback(
  category: FeedbackCategory,
  message: string
): Promise<FeedbackSubmitResult> {
  const validationError = validateFeedbackInput(category, message);
  if (validationError) {
    return { ok: false, error: validationError };
  }

  const payload = await buildFeedbackPayload(category, message);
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
      error?: string;
    } | null;

    if (!data) {
      return {
        ok: false,
        error: response.ok
          ? `Feedback backend did not confirm delivery (site protection or unconfigured function). You can reach support at ${SUPPORT_EMAIL}.`
          : `Unable to deliver feedback right now (HTTP ${response.status}). You can also contact ${SUPPORT_EMAIL}.`,
      };
    }

    if (!response.ok || !data.ok) {
      return {
        ok: false,
        error:
          data.error ||
          `Unable to deliver feedback right now (HTTP ${response.status}). You can also contact ${SUPPORT_EMAIL}.`,
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: `Network error while contacting feedback service. Check your connection or email ${SUPPORT_EMAIL}.`,
    };
  }
}
