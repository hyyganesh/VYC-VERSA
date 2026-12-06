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
  assert.equal(validateFeedbackInput('Bug Report', ''), 'Please enter your feedback message before submitting.');
  assert.equal(validateFeedbackInput('Bug Report', 'hi'), 'Please write at least 5 characters so we can understand your feedback.');
  assert.equal(validateFeedbackInput('InvalidCategory', 'Testing feedback message'), 'Please select a valid feedback category.');
  assert.equal(validateFeedbackInput('Feature Request', 'Add dark glass preset shortcuts'), null);

  const payload = await buildFeedbackPayload('Feature Request', '  Love the mini island timer  ');
  assert.equal(payload.category, 'Feature Request');
  assert.equal(payload.message, 'Love the mini island timer');
  assert.equal(payload.appVersion, APP_VERSION);
  assert.equal(payload.recipientEmail, SUPPORT_EMAIL);
  assert.ok(payload.submittedAt.length > 10);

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
