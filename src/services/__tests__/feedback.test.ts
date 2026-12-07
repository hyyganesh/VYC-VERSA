import assert from 'node:assert/strict';
import {
  buildFeedbackPayload,
  resetFeedbackSubmissionStateForTests,
  submitFeedback,
  validateFeedbackInput,
} from '../feedback';
import netlifyFeedbackHandler from '../../../netlify/functions/feedback.mts';

async function runFeedbackTests() {
  // 1. Validation rules: empty, too short, invalid rating, and valid full payload
  assert.ok(
    validateFeedbackInput({
      category: 'General Feedback',
      rating: 5,
      message: '   ',
    }),
    'Empty feedback must be rejected'
  );
  assert.ok(
    validateFeedbackInput({
      category: 'Bug Report',
      rating: 5,
      message: 'ok',
    }),
    'Too-short feedback must be rejected'
  );
  assert.ok(
    validateFeedbackInput({
      category: 'Bug Report',
      rating: 0,
      message: 'Timer stops when switching apps',
    }),
    'Rating below 1 must be rejected'
  );
  assert.equal(
    validateFeedbackInput({
      userName: 'Aarav',
      category: 'Feature Request',
      rating: 4,
      message: 'Really helpful PDF tools.',
      suggestions: 'Add batch rename inside File Archive tools.',
    }),
    null
  );

  // 2. Payload contains recipient vycversa07@gmail.com + timestamp + all fields
  const payload = await buildFeedbackPayload({
    userName: 'Aarav',
    category: 'UI/UX Suggestions',
    rating: 5,
    message: 'Compact layout looks clean.',
    suggestions: 'Keep high-contrast labels.',
  });
  assert.equal(payload.recipientEmail, 'vycversa07@gmail.com');
  assert.equal(payload.rating, 5);
  assert.equal(payload.userName, 'Aarav');
  assert.equal(payload.suggestions, 'Keep high-contrast labels.');
  assert.ok(Date.parse(payload.submittedAt) > 0);

  // 3. Submit failure must surface real error (never fake success), and success must block immediate dupes
  const origFetch = globalThis.fetch;
  try {
    resetFeedbackSubmissionStateForTests();
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ ok: false, error: 'Backend down' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    const failed = await submitFeedback({
      category: 'Bug Report',
      rating: 3,
      message: 'Testing real failure path',
    });
    assert.equal(failed.ok, false);
    assert.match(failed.error || '', /Backend down/);

    // Retry succeeds when backend confirms delivery
    let capturedBody = '';
    globalThis.fetch = (async (_url, init) => {
      capturedBody = String(init?.body || '');
      return new Response(JSON.stringify({ ok: true, id: 'resend-id-1' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const delivered = await submitFeedback({
      userName: 'Test User',
      category: 'General Feedback',
      rating: 5,
      message: 'Testing real delivery confirmation',
      suggestions: 'Keep improving timers',
    });
    assert.equal(delivered.ok, true);
    assert.equal(delivered.deliveryId, 'resend-id-1');
    const parsed = JSON.parse(capturedBody) as { recipientEmail: string; rating: number };
    assert.equal(parsed.recipientEmail, 'vycversa07@gmail.com');
    assert.equal(parsed.rating, 5);

    const dup = await submitFeedback({
      userName: 'Test User',
      category: 'General Feedback',
      rating: 5,
      message: 'Testing real delivery confirmation',
      suggestions: 'Keep improving timers',
    });
    assert.equal(dup.ok, false);
    assert.match(dup.error || '', /already submitted/i);

    // 4. Netlify function enforces real config (503 if unconfigured, 200 with RESEND_API_KEY)
    (globalThis as unknown as { Netlify?: { env: { get: (k: string) => string | undefined } } }).Netlify = {
      env: { get: () => undefined },
    };
    const unconfiguredRes = await netlifyFeedbackHandler(
      new Request('https://example.test/.netlify/functions/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: 'sub-unconf-1',
          category: 'General Feedback',
          rating: 5,
          message: 'Requires configured mail key',
        }),
      })
    );
    assert.equal(unconfiguredRes.status, 503);

    let sentToResend = false;
    (globalThis as unknown as { Netlify?: { env: { get: (k: string) => string | undefined } } }).Netlify = {
      env: {
        get: (k: string) => (k === 'RESEND_API_KEY' ? 're_test_key' : undefined),
      },
    };
    globalThis.fetch = (async (url, init) => {
      if (String(url) === 'https://api.resend.com/emails') {
        sentToResend = true;
        const resendPayload = JSON.parse(String(init?.body || '{}')) as {
          to?: string[];
          text?: string;
        };
        assert.deepEqual(resendPayload.to, ['vycversa07@gmail.com']);
        assert.match(resendPayload.text || '', /Rating: 4 \/ 5/);
        assert.match(resendPayload.text || '', /Suggestions: Offline queue/);
        return new Response(JSON.stringify({ id: 'email_ok_99' }), { status: 200 });
      }
      throw new Error(`Unexpected fetch URL: ${String(url)}`);
    }) as typeof fetch;

    const okRes = await netlifyFeedbackHandler(
      new Request('https://example.test/.netlify/functions/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: 'sub-conf-1',
          userName: 'Tester',
          category: 'Feature Request',
          rating: 4,
          message: 'Please send this feedback cleanly',
          suggestions: 'Offline queue',
        }),
      })
    );
    assert.equal(okRes.status, 200);
    assert.equal(sentToResend, true);
  } finally {
    globalThis.fetch = origFetch;
  }

  console.log('All VycVersa Feedback validation, duplicate-guard & email backend tests passed.');
}

void runFeedbackTests();
