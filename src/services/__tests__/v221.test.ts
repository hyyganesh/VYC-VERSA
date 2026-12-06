import assert from 'node:assert/strict';
import { activityManager, formatActivityMs } from '../activityManager';
import { buildFeedbackPayload, validateFeedbackInput } from '../feedback';
import { APP_VERSION, SUPPORT_EMAIL } from '../appInfo';
import {
  deriveExploreCategory,
  INITIAL_NAV_STACK,
  popAppRoute,
  pushAppRoute,
} from '../navigationStack';

async function runTests() {
  // 1. Feedback validation & payload tests
  assert.equal(validateFeedbackInput('Bug Report', '   '), 'Please enter your feedback message before submitting.');
  assert.equal(validateFeedbackInput('Bug Report', 'hi'), 'Please write at least 3 characters so we can understand your feedback.');
  assert.equal(validateFeedbackInput('InvalidCategory', 'Testing feedback message'), 'Please select a valid feedback category.');
  assert.equal(validateFeedbackInput('Feature Request', 'Add dark glass preset shortcuts'), null);

  const payload = await buildFeedbackPayload('Feature Request', '  Love the mini island timer  ');
  assert.equal(payload.category, 'Feature Request');
  assert.equal(payload.message, 'Love the mini island timer');
  assert.equal(payload.appName, 'Vyc Versa');
  assert.equal(payload.appVersion, APP_VERSION);
  assert.equal(payload.recipientEmail, SUPPORT_EMAIL);
  assert.ok(payload.submissionId.length > 5);
  assert.ok(payload.submittedAt.length > 10);

  // Backend Netlify Function handler verification (validation + fail-closed when unconfigured)
  (globalThis as unknown as { Netlify?: unknown }).Netlify = {
    env: { get: () => undefined },
  };
  const feedbackHandler = (await import('../../../netlify/functions/feedback.mts')).default;
  const emptyResp = await feedbackHandler(
    new Request('https://example.test/.netlify/functions/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category: 'Bug Report', message: '   ' }),
    })
  );
  assert.equal(emptyResp.status, 400);

  const unconfiguredResp = await feedbackHandler(
    new Request('https://example.test/.netlify/functions/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  );
  assert.equal(unconfiguredResp.status, 503);
  const unconfiguredJson = (await unconfiguredResp.json()) as { ok: boolean };
  assert.equal(unconfiguredJson.ok, false);

  // Verify exact email format, Resend confirmation acceptance, duplicate rejection, and provider error handling
  const origFetch = globalThis.fetch;
  type CapturedEmail = { from?: string; to?: string[]; subject?: string; text?: string };
  let capturedEmailBody: CapturedEmail | undefined;
  let mockResendOk = true;
  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    capturedEmailBody = JSON.parse(String(init?.body || '{}')) as CapturedEmail;
    if (mockResendOk) {
      return new Response(JSON.stringify({ id: 'resend-msg-123' }), { status: 200 });
    }
    return new Response(JSON.stringify({ message: 'Domain verification required' }), { status: 403 });
  }) as typeof fetch;

  (globalThis as unknown as { Netlify?: unknown }).Netlify = {
    env: {
      get: (k: string) => (k === 'RESEND_API_KEY' ? 're_test_key' : undefined),
    },
  };

  try {
    const okResp = await feedbackHandler(
      new Request('https://example.test/.netlify/functions/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    );
    assert.equal(okResp.status, 200);
    const okJson = (await okResp.json()) as { ok: boolean; id?: string; deliveredTo?: string };
    assert.equal(okJson.ok, true);
    assert.equal(okJson.id, 'resend-msg-123');
    assert.equal(okJson.deliveredTo, SUPPORT_EMAIL);
    const sentEmail = capturedEmailBody as CapturedEmail | undefined;
    assert.ok(sentEmail);
    assert.equal(sentEmail.subject, 'Vyc Versa – New User Feedback');
    assert.deepEqual(sentEmail.to, [SUPPORT_EMAIL]);
    assert.ok(sentEmail.text?.includes('App: Vyc Versa'));
    assert.ok(sentEmail.text?.includes(`Feedback: ${payload.message}`));
    assert.ok(sentEmail.text?.includes(`Date: ${payload.submittedAt}`));
    assert.ok(sentEmail.text?.includes(`App Version: ${payload.appVersion}`));
    assert.ok(sentEmail.text?.includes('Device: '));
    assert.ok(sentEmail.text?.includes('Operating System: '));

    // Duplicate submission with same submissionId is blocked with 409
    const dupResp = await feedbackHandler(
      new Request('https://example.test/.netlify/functions/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    );
    assert.equal(dupResp.status, 409);

    // Provider error does not fake success
    mockResendOk = false;
    const errPayload = await buildFeedbackPayload('Bug Report', 'Another bug report test');
    const errResp = await feedbackHandler(
      new Request('https://example.test/.netlify/functions/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(errPayload),
      })
    );
    assert.equal(errResp.status, 502);
    const errJson = (await errResp.json()) as { ok: boolean };
    assert.equal(errJson.ok, false);
  } finally {
    globalThis.fetch = origFetch;
  }

  // 2. Centralized activity & timer lifecycle tests
  activityManager.clearTestReset();

  const started = activityManager.startTimer({
    id: 'test-timer-1',
    taskName: 'Focus 25m',
    type: 'timer',
    toolId: 'countdown-timer',
    durationMs: 25 * 60 * 1000,
  });

  assert.equal(started.status, 'running');
  assert.ok(started.endTimestamp && started.endTimestamp > Date.now());

  // Prevent duplicate timer entries with same ID
  activityManager.startTimer({
    id: 'test-timer-1',
    taskName: 'Focus 25m',
    type: 'timer',
    toolId: 'countdown-timer',
    durationMs: 25 * 60 * 1000,
  });
  let snap = activityManager.getSnapshot();
  assert.equal(snap.activities.filter((a) => a.id === 'test-timer-1').length, 1);

  // Multiple active activities support
  activityManager.startTimer({
    id: 'test-timer-2',
    taskName: 'Pomodoro Break',
    type: 'pomodoro',
    toolId: 'pomodoro-timer',
    durationMs: 5 * 60 * 1000,
  });
  snap = activityManager.getSnapshot();
  assert.equal(snap.activities.length, 2);

  // Pause & resume preserves remaining time
  activityManager.pauseActivity('test-timer-1');
  snap = activityManager.getSnapshot();
  const pausedItem = snap.activities.find((a) => a.id === 'test-timer-1');
  assert.equal(pausedItem?.status, 'paused');
  assert.equal(pausedItem?.endTimestamp, null);
  assert.ok((pausedItem?.remainingMs ?? 0) > 24 * 60 * 1000);

  activityManager.resumeActivity('test-timer-1');
  snap = activityManager.getSnapshot();
  const resumedItem = snap.activities.find((a) => a.id === 'test-timer-1');
  assert.equal(resumedItem?.status, 'running');
  assert.ok(resumedItem?.endTimestamp && resumedItem.endTimestamp > Date.now());

  // Stopping moves activity to previousActivities preserving history
  activityManager.stopActivity('test-timer-1');
  snap = activityManager.getSnapshot();
  assert.equal(snap.activities.some((a) => a.id === 'test-timer-1'), false);
  assert.equal(snap.previousActivities.some((p) => p.id === 'test-timer-1' && p.status === 'stopped'), true);

  // Completed timer clears from active bar after completion flash window while remaining in previousActivities
  activityManager.startTimer({
    id: 'test-timer-expire',
    taskName: 'Quick 1s',
    type: 'timer',
    toolId: 'countdown-timer',
    durationMs: 1000,
  });
  const futureCompleteAt = Date.now() + 2000;
  const { checkExpirationsAndTick } = await import('../activityManager');
  checkExpirationsAndTick(futureCompleteAt);
  snap = activityManager.getSnapshot();
  assert.equal(snap.previousActivities.some((p) => p.id === 'test-timer-expire' && p.status === 'completed'), true);
  // Simulate 2s later (> 1200ms flash window): active badge list prunes completed item so minibar slides away
  checkExpirationsAndTick(futureCompleteAt + 2000);
  snap = activityManager.getSnapshot();
  assert.equal(snap.activities.some((a) => a.id === 'test-timer-expire'), false);

  // Formatting sanity
  assert.equal(formatActivityMs(90_000), '01:30');
  assert.equal(formatActivityMs(3_661_000), '1:01:01');

  // 3. Hierarchical navigation stack & Back unwinding tests
  let stack = pushAppRoute(INITIAL_NAV_STACK, {
    kind: 'tab',
    tab: 'explore',
    category: 'converters',
  });
  assert.equal(stack.length, 2);
  assert.equal(deriveExploreCategory(stack), 'converters');

  // Entering selected tool preserves category underneath
  stack = pushAppRoute(stack, { kind: 'tool', toolId: 'temp-converter' });
  assert.equal(stack.length, 3);
  assert.equal(deriveExploreCategory(stack), 'converters');

  // Opening same tool again does not duplicate stack entry
  stack = pushAppRoute(stack, { kind: 'tool', toolId: 'temp-converter' });
  assert.equal(stack.length, 3);

  // Step 1 Back: Selected Tool -> Category (Converters)
  let popped = popAppRoute(stack);
  stack = popped.nextStack;
  assert.equal(popped.shouldConfirmExit, false);
  assert.equal(stack.length, 2);
  assert.deepEqual(stack[stack.length - 1], {
    kind: 'tab',
    tab: 'explore',
    category: 'converters',
  });
  assert.equal(deriveExploreCategory(stack), 'converters');

  // Step 2 Back: Category (Converters) -> Home
  popped = popAppRoute(stack);
  stack = popped.nextStack;
  assert.equal(popped.shouldConfirmExit, false);
  assert.equal(stack.length, 1);
  assert.deepEqual(stack[0], { kind: 'tab', tab: 'home' });

  // Step 3 Back at root Home triggers exit confirmation instead of empty stack
  popped = popAppRoute(stack);
  assert.equal(popped.shouldConfirmExit, true);
  assert.equal(popped.nextStack.length, 1);

  // Multi-level nested flow: Home -> Explore(All) -> Converters -> Temp Converter -> Settings -> Visual Experience
  let nested = pushAppRoute(INITIAL_NAV_STACK, { kind: 'tab', tab: 'explore', category: 'all' });
  nested = pushAppRoute(nested, { kind: 'tab', tab: 'explore', category: 'converters' });
  nested = pushAppRoute(nested, { kind: 'tool', toolId: 'temp-converter' });
  nested = pushAppRoute(nested, { kind: 'profile', subView: 'main' });
  nested = pushAppRoute(nested, { kind: 'profile', subView: 'visual-experience' });
  assert.equal(nested.length, 6);

  // Back 1: Visual Experience -> Settings
  popped = popAppRoute(nested);
  nested = popped.nextStack;
  assert.deepEqual(nested[nested.length - 1], { kind: 'profile', subView: 'main' });
  // Back 2: Settings -> Temp Converter
  popped = popAppRoute(nested);
  nested = popped.nextStack;
  assert.deepEqual(nested[nested.length - 1], { kind: 'tool', toolId: 'temp-converter' });
  // Back 3: Temp Converter -> Converters
  popped = popAppRoute(nested);
  nested = popped.nextStack;
  assert.deepEqual(nested[nested.length - 1], { kind: 'tab', tab: 'explore', category: 'converters' });
  // Back 4: Converters -> Explore (All)
  popped = popAppRoute(nested);
  nested = popped.nextStack;
  assert.deepEqual(nested[nested.length - 1], { kind: 'tab', tab: 'explore', category: 'all' });
  // Back 5: Explore (All) -> Home
  popped = popAppRoute(nested);
  nested = popped.nextStack;
  assert.deepEqual(nested[nested.length - 1], { kind: 'tab', tab: 'home' });

  // Stopwatch count-up activity tests
  const sw = activityManager.startStopwatch({
    id: 'test-stopwatch',
    taskName: 'Stopwatch',
    toolId: 'stopwatch',
    elapsedMs: 5000,
  });
  assert.equal(sw.type, 'stopwatch');
  assert.equal(sw.status, 'running');
  activityManager.pauseActivity('test-stopwatch');
  snap = activityManager.getSnapshot();
  assert.equal(snap.activities.find((a) => a.id === 'test-stopwatch')?.status, 'paused');
  activityManager.resumeActivity('test-stopwatch');
  snap = activityManager.getSnapshot();
  assert.equal(snap.activities.find((a) => a.id === 'test-stopwatch')?.status, 'running');
  activityManager.stopActivity('test-stopwatch');
  snap = activityManager.getSnapshot();
  assert.equal(snap.activities.some((a) => a.id === 'test-stopwatch'), false);

  activityManager.clearTestReset();
  console.log('All VycVersa v2.2.2 navigation, activity & feedback tests passed.');
}

void runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
