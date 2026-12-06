import assert from 'node:assert/strict';
import { activityManager, formatActivityMs } from '../activityManager';
import { buildFeedbackPayload, validateFeedbackInput } from '../feedback';
import { APP_VERSION, SUPPORT_EMAIL } from '../appInfo';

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

  // Formatting sanity
  assert.equal(formatActivityMs(90_000), '01:30');
  assert.equal(formatActivityMs(3_661_000), '1:01:01');

  activityManager.clearTestReset();
  console.log('All VycVersa v2.2.1 activity & feedback tests passed.');
}

void runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
