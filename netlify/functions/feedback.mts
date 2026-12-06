declare const Netlify: {
  env: {
    get(key: string): string | undefined;
  };
};

interface FeedbackBody {
  submissionId?: string;
  category?: string;
  message?: string;
  appName?: string;
  appVersion?: string;
  submittedAt?: string;
  deviceInfo?: {
    manufacturer?: string;
    model?: string;
    osVersion?: string;
    sdkInt?: number;
  };
}

const ALLOWED_CATEGORIES = new Set([
  'General Feedback',
  'Bug Report',
  'Feature Request',
  'UI/UX Suggestions',
  'Other',
]);

const RECENT_SUBMISSIONS = new Map<string, number>();
const DEDUP_WINDOW_MS = 5 * 60 * 1000;

function isDuplicateSubmission(key: string): boolean {
  const now = Date.now();
  for (const [k, ts] of RECENT_SUBMISSIONS.entries()) {
    if (now - ts > DEDUP_WINDOW_MS) {
      RECENT_SUBMISSIONS.delete(k);
    }
  }
  const prev = RECENT_SUBMISSIONS.get(key);
  if (prev && now - prev <= DEDUP_WINDOW_MS) {
    return true;
  }
  RECENT_SUBMISSIONS.set(key, now);
  return false;
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
    },
  });
}

export default async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Accept',
      },
    });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405);
  }

  let body: FeedbackBody;
  try {
    body = (await req.json()) as FeedbackBody;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
  }

  const category = typeof body.category === 'string' && ALLOWED_CATEGORIES.has(body.category)
    ? body.category
    : null;
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (!category) {
    return jsonResponse({ ok: false, error: 'Invalid feedback category.' }, 400);
  }
  if (!message || message.length < 3 || message.length > 2000) {
    return jsonResponse({ ok: false, error: 'Feedback message must be 3 to 2000 characters.' }, 400);
  }

  const dedupKey =
    typeof body.submissionId === 'string' && body.submissionId.trim()
      ? `id:${body.submissionId.trim()}`
      : `msg:${category}:${message}`;
  if (isDuplicateSubmission(dedupKey)) {
    return jsonResponse({ ok: false, error: 'Duplicate feedback submission prevented.' }, 409);
  }

  const recipient = Netlify.env.get('FEEDBACK_TO_EMAIL') || 'vycversa07@gmail.com';
  const resendApiKey = Netlify.env.get('RESEND_API_KEY');
  const webhookUrl = Netlify.env.get('FEEDBACK_WEBHOOK_URL');
  const fromEmail = Netlify.env.get('FEEDBACK_FROM_EMAIL') || 'Vyc Versa <onboarding@resend.dev>';

  const appVersion = typeof body.appVersion === 'string' ? body.appVersion : '2.2.2';
  const submittedAt = typeof body.submittedAt === 'string' ? body.submittedAt : new Date().toISOString();
  const deviceLabel = body.deviceInfo
    ? `${body.deviceInfo.manufacturer || ''} ${body.deviceInfo.model || 'Unknown'}`.trim()
    : 'Unknown device';
  const osLabel = body.deviceInfo
    ? `${body.deviceInfo.osVersion || 'Unknown'}${body.deviceInfo.sdkInt ? ` (API ${body.deviceInfo.sdkInt})` : ''}`
    : 'Unknown OS';

  const textEmail = [
    `App: Vyc Versa`,
    `Feedback: ${message}`,
    `Date: ${submittedAt}`,
    `App Version: ${appVersion}`,
    `Device: ${deviceLabel}`,
    `Operating System: ${osLabel}`,
    `Category: ${category}`,
  ].join('\n');

  if (resendApiKey) {
    try {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [recipient],
          subject: 'Vyc Versa – New User Feedback',
          text: textEmail,
        }),
      });

      const resendJson = (await resendRes.json().catch(() => null)) as { id?: string; message?: string } | null;
      if (!resendRes.ok || !resendJson?.id) {
        RECENT_SUBMISSIONS.delete(dedupKey);
        return jsonResponse(
          {
            ok: false,
            error: `Email provider error (${resendRes.status}): ${resendJson?.message || 'Unable to confirm delivery.'}`,
          },
          502
        );
      }

      return jsonResponse({ ok: true, id: resendJson.id, deliveredTo: recipient }, 200);
    } catch {
      RECENT_SUBMISSIONS.delete(dedupKey);
      return jsonResponse({ ok: false, error: 'Failed to reach email delivery provider.' }, 502);
    }
  }

  if (webhookUrl) {
    try {
      const hookRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: 'Vyc Versa – New User Feedback',
          to: recipient,
          app: 'Vyc Versa',
          category,
          feedback: message,
          date: submittedAt,
          appVersion,
          device: deviceLabel,
          operatingSystem: osLabel,
          text: textEmail,
        }),
      });
      if (!hookRes.ok) {
        RECENT_SUBMISSIONS.delete(dedupKey);
        return jsonResponse({ ok: false, error: `Webhook delivery failed (${hookRes.status}).` }, 502);
      }
      return jsonResponse({ ok: true, deliveredTo: recipient }, 200);
    } catch {
      RECENT_SUBMISSIONS.delete(dedupKey);
      return jsonResponse({ ok: false, error: 'Failed to deliver to feedback webhook.' }, 502);
    }
  }

  RECENT_SUBMISSIONS.delete(dedupKey);
  return jsonResponse(
    {
      ok: false,
      error: `Server email delivery is not configured yet. Set RESEND_API_KEY in Netlify Environment Variables to deliver to ${recipient}.`,
    },
    503
  );
};
