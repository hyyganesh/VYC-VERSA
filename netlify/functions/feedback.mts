declare const Netlify: {
  env: {
    get(key: string): string | undefined;
  };
};

interface FeedbackBody {
  category?: string;
  message?: string;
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
  if (!message || message.length < 5 || message.length > 2000) {
    return jsonResponse({ ok: false, error: 'Feedback message must be 5 to 2000 characters.' }, 400);
  }

  const recipient = Netlify.env.get('FEEDBACK_TO_EMAIL') || 'vycversa07@gmail.com';
  const resendApiKey = Netlify.env.get('RESEND_API_KEY');
  const webhookUrl = Netlify.env.get('FEEDBACK_WEBHOOK_URL');
  const fromEmail = Netlify.env.get('FEEDBACK_FROM_EMAIL') || 'VycVersa Feedback <onboarding@resend.dev>';

  const appVersion = typeof body.appVersion === 'string' ? body.appVersion : '2.2.1';
  const submittedAt = typeof body.submittedAt === 'string' ? body.submittedAt : new Date().toISOString();
  const deviceStr = body.deviceInfo
    ? `${body.deviceInfo.manufacturer || ''} ${body.deviceInfo.model || 'Unknown'} (${body.deviceInfo.osVersion || 'Unknown'}${
        body.deviceInfo.sdkInt ? ` / API ${body.deviceInfo.sdkInt}` : ''
      })`.trim()
    : 'Unknown device';

  const textEmail = [
    `VycVersa Feedback Submission`,
    `==============================`,
    `Category: ${category}`,
    `App Version: v${appVersion}`,
    `Device: ${deviceStr}`,
    `Submitted At: ${submittedAt}`,
    ``,
    `Message:`,
    message,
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
          subject: `[VycVersa v${appVersion}] ${category}`,
          text: textEmail,
        }),
      });

      if (!resendRes.ok) {
        const errText = await resendRes.text();
        return jsonResponse(
          { ok: false, error: `Email provider error (${resendRes.status}): ${errText.slice(0, 140)}` },
          502
        );
      }

      return jsonResponse({ ok: true, deliveredTo: recipient }, 200);
    } catch {
      return jsonResponse({ ok: false, error: 'Failed to reach email delivery provider.' }, 502);
    }
  }

  if (webhookUrl) {
    try {
      const hookRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: recipient,
          category,
          message,
          appVersion,
          device: deviceStr,
          submittedAt,
        }),
      });
      if (!hookRes.ok) {
        return jsonResponse({ ok: false, error: `Webhook delivery failed (${hookRes.status}).` }, 502);
      }
      return jsonResponse({ ok: true, deliveredTo: recipient }, 200);
    } catch {
      return jsonResponse({ ok: false, error: 'Failed to deliver to feedback webhook.' }, 502);
    }
  }

  return jsonResponse(
    {
      ok: false,
      error: `Server email delivery is not configured yet. Configure RESEND_API_KEY in Netlify Environment Variables to deliver to ${recipient}.`,
    },
    503
  );
};
