import assert from 'node:assert/strict';
import {
  buildDeepLinkStack,
  deriveExploreCategory,
  deserializeNavStack,
  INITIAL_NAV_STACK,
  popAppRoute,
  pushAppRoute,
  serializeNavStack,
  transitionToolStage,
} from '../navigationStack';
import {
  cancelProcessingRun,
  notifyConversionCompleted,
  runWithForegroundProgress,
  setActiveToolContext,
  subscribeToolLifecycle,
  ToolLifecycleEvent,
} from '../notifications';

async function runNavigationTests() {
  // 1. Full Level 1 -> Level 6 forward flow and Smart Back unwinding:
  // Home -> Category -> Tool -> Input -> Processing -> Result -> Back -> Tool -> Back -> Category -> Back -> Home
  let stack = [...INITIAL_NAV_STACK];
  assert.equal(stack.length, 1);

  // Level 2: Category
  stack = pushAppRoute(stack, { kind: 'tab', tab: 'explore', category: 'pdf' });
  assert.equal(stack.length, 2);
  assert.equal(deriveExploreCategory(stack), 'pdf');

  // Prevent duplicate consecutive route
  stack = pushAppRoute(stack, { kind: 'tab', tab: 'explore', category: 'pdf' });
  assert.equal(stack.length, 2);

  // Level 3-4: Selected Tool & Input
  stack = pushAppRoute(stack, { kind: 'tool', toolId: 'images-to-pdf', stage: 'input' });
  assert.equal(stack.length, 3);

  // Level 5: Processing
  stack = transitionToolStage(stack, 'images-to-pdf', 'processing', {
    processingTitle: 'Converting Images to PDF',
    processingMessage: 'Packaging pages...',
  });
  assert.equal(stack.length, 4);
  assert.equal(stack[3].kind === 'tool' && stack[3].stage, 'processing');

  // Back during Processing returns cleanly to Tool Input screen (Level 3-4)
  let popped = popAppRoute(stack);
  assert.equal(popped.shouldConfirmExit, false);
  assert.equal(popped.nextStack.length, 3);
  assert.equal(popped.nextStack[2].kind === 'tool' && popped.nextStack[2].stage, 'input');

  // Re-enter Processing -> transitions cleanly to Level 6 Result (replacing Processing)
  stack = transitionToolStage(popped.nextStack, 'images-to-pdf', 'processing');
  stack = transitionToolStage(stack, 'images-to-pdf', 'result', {
    result: {
      title: 'Conversion Completed!',
      message: 'output.pdf is ready.',
      fileName: 'output.pdf',
    },
  });
  assert.equal(stack.length, 4);
  assert.equal(stack[3].kind === 'tool' && stack[3].stage, 'result');

  // Back from Result -> Tool (skipping obsolete Processing)
  popped = popAppRoute(stack);
  stack = popped.nextStack;
  assert.equal(popped.shouldConfirmExit, false);
  assert.equal(stack.length, 3);
  assert.deepEqual(stack[2], { kind: 'tool', toolId: 'images-to-pdf', stage: 'input' });

  // Back from Tool -> Category (PDF)
  popped = popAppRoute(stack);
  stack = popped.nextStack;
  assert.equal(popped.shouldConfirmExit, false);
  assert.equal(stack.length, 2);
  assert.deepEqual(stack[1], { kind: 'tab', tab: 'explore', category: 'pdf' });
  assert.equal(deriveExploreCategory(stack), 'pdf');

  // Back from Category -> Home (Level 1)
  popped = popAppRoute(stack);
  stack = popped.nextStack;
  assert.equal(popped.shouldConfirmExit, false);
  assert.equal(stack.length, 1);
  assert.deepEqual(stack[0], { kind: 'tab', tab: 'home' });

  // Back at root Home triggers exit confirmation (never unexpectedly exits before root)
  popped = popAppRoute(stack);
  assert.equal(popped.shouldConfirmExit, true);
  assert.equal(popped.nextStack.length, 1);

  // 2. Switching between multiple tools preserves sequential history:
  // Home -> Converter -> Temp Converter -> Settings -> Visual Experience -> Back step-by-step
  let s2 = pushAppRoute(INITIAL_NAV_STACK, { kind: 'tab', tab: 'explore', category: 'converters' });
  s2 = pushAppRoute(s2, { kind: 'tool', toolId: 'temp-converter' });
  s2 = pushAppRoute(s2, { kind: 'profile', subView: 'main' });
  s2 = pushAppRoute(s2, { kind: 'profile', subView: 'visual-experience' });
  assert.equal(s2.length, 5);
  s2 = popAppRoute(s2).nextStack;
  assert.deepEqual(s2[s2.length - 1], { kind: 'profile', subView: 'main' });
  s2 = popAppRoute(s2).nextStack;
  assert.deepEqual(s2[s2.length - 1], { kind: 'tool', toolId: 'temp-converter', stage: 'input' });
  s2 = popAppRoute(s2).nextStack;
  assert.deepEqual(s2[s2.length - 1], { kind: 'tab', tab: 'explore', category: 'converters' });
  s2 = popAppRoute(s2).nextStack;
  assert.deepEqual(s2[s2.length - 1], { kind: 'tab', tab: 'home' });

  // 2b. Selecting Home from a nested tool preserves stack instead of wiping history
  let homeSelectionStack = pushAppRoute(INITIAL_NAV_STACK, {
    kind: 'tab',
    tab: 'explore',
    category: 'image',
  });
  homeSelectionStack = pushAppRoute(homeSelectionStack, {
    kind: 'tool',
    toolId: 'image-compressor',
  });
  homeSelectionStack = pushAppRoute(homeSelectionStack, { kind: 'tab', tab: 'home' });
  assert.equal(homeSelectionStack.length, 4);
  assert.deepEqual(homeSelectionStack[3], { kind: 'tab', tab: 'home' });
  homeSelectionStack = popAppRoute(homeSelectionStack).nextStack;
  assert.deepEqual(homeSelectionStack[2], {
    kind: 'tool',
    toolId: 'image-compressor',
    stage: 'input',
  });
  homeSelectionStack = popAppRoute(homeSelectionStack).nextStack;
  assert.deepEqual(homeSelectionStack[1], {
    kind: 'tab',
    tab: 'explore',
    category: 'image',
  });

  // 3. Deep link from external notification while on Home builds Category -> Tool stack
  const deepLinked = buildDeepLinkStack(INITIAL_NAV_STACK, 'temp-converter', 'converters');
  assert.equal(deepLinked.length, 3);
  assert.deepEqual(deepLinked[1], { kind: 'tab', tab: 'explore', category: 'converters' });
  assert.deepEqual(deepLinked[2], { kind: 'tool', toolId: 'temp-converter', stage: 'input' });

  // 4. Persistence serialization strips transient Processing stage and safely restores state
  const withProcessing = transitionToolStage(deepLinked, 'temp-converter', 'processing');
  const raw = serializeNavStack(withProcessing);
  const restored = deserializeNavStack(
    raw,
    (id) => id === 'temp-converter',
    (cat) => cat === 'converters'
  );
  assert.equal(restored.length, 3);
  assert.deepEqual(restored[2], { kind: 'tool', toolId: 'temp-converter', stage: 'input' });

  // Corrupted storage falls back safely to Home
  const corrupted = deserializeNavStack('{bad json', () => true, () => true);
  assert.deepEqual(corrupted, INITIAL_NAV_STACK);

  // 5. Prevent 2-step oscillating tab loops (Home -> Explore -> Favorites -> back onto Explore pops instead of duplicating)
  let loopStack = pushAppRoute(INITIAL_NAV_STACK, { kind: 'tab', tab: 'explore', category: 'image' });
  loopStack = pushAppRoute(loopStack, { kind: 'tab', tab: 'favorites' });
  loopStack = pushAppRoute(loopStack, { kind: 'tab', tab: 'explore', category: 'image' });
  assert.equal(loopStack.length, 2);
  assert.deepEqual(loopStack[1], { kind: 'tab', tab: 'explore', category: 'image' });

  // 6. Cancelling Processing via Back suppresses delayed result_ready hijack while completing safely
  setActiveToolContext('image-compressor');
  const capturedEvents: ToolLifecycleEvent[] = [];
  const unsub = subscribeToolLifecycle((ev) => capturedEvents.push(ev));
  try {
    await runWithForegroundProgress('Compressing', 'Working...', async () => {
      const startEv = capturedEvents.find((e) => e.type === 'processing_start');
      assert.ok(startEv && startEv.type === 'processing_start');
      cancelProcessingRun(startEv.runId);
      notifyConversionCompleted({ toolId: 'image-compressor', fileName: 'out.jpg' });
    });
    assert.equal(capturedEvents.some((e) => e.type === 'result_ready'), false);
  } finally {
    unsub();
    setActiveToolContext(null);
  }

  console.log('All VycVersa v2.2.4 Level 1-6 navigation, Smart Back & cancel-safety tests passed.');
}

void runNavigationTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
