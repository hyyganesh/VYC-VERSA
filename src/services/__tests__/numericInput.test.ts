import assert from 'node:assert/strict';
import {
  isValidNumericInput,
  parseNumericInput,
  sanitizeNumericInput,
} from '../../utils/numericInput';

function simulateBackspaceSequence(
  initial: string,
  expectedSteps: string[],
  options = { allowDecimal: false, allowNegative: false }
) {
  let current = initial;
  for (const expected of expectedSteps) {
    current = sanitizeNumericInput(current.slice(0, -1), options);
    assert.equal(current, expected);
  }
}

function runNumericInputTests() {
  // 1. Mandatory step-by-step backspace sequences must reach "" without getting stuck on "0" or "1"
  simulateBackspaceSequence('1080', ['108', '10', '1', '']);
  simulateBackspaceSequence('1920', ['192', '19', '1', '']);
  simulateBackspaceSequence('100', ['10', '1', '']);
  simulateBackspaceSequence('01', ['0', '']);
  simulateBackspaceSequence('0', ['']);
  simulateBackspaceSequence('1', ['']);

  // 2. Decimals & negatives preserve intermediate editing states without auto-restoring "0" or "1"
  simulateBackspaceSequence('0.25', ['0.2', '0.', '0', ''], {
    allowDecimal: true,
    allowNegative: false,
  });
  simulateBackspaceSequence('-42', ['-4', '-', ''], {
    allowDecimal: false,
    allowNegative: true,
  });
  assert.equal(sanitizeNumericInput('.5', { allowDecimal: true, allowNegative: false }), '.5');
  assert.equal(sanitizeNumericInput('-.5', { allowDecimal: true, allowNegative: true }), '-.5');
  assert.equal(sanitizeNumericInput('12..34a', { allowDecimal: true, allowNegative: false }), '12.34');
  assert.equal(sanitizeNumericInput('--5', { allowDecimal: false, allowNegative: true }), '-5');

  // 3. Intermediate editing states are not treated as valid until complete
  assert.equal(isValidNumericInput(''), false);
  assert.equal(isValidNumericInput('-'), false);
  assert.equal(isValidNumericInput('.'), false);
  assert.equal(isValidNumericInput('-.'), false);
  assert.equal(isValidNumericInput('0'), true);
  assert.equal(isValidNumericInput('1'), true);
  assert.equal(isValidNumericInput('1080'), true);
  assert.equal(isValidNumericInput('-42.5'), true);

  // 4. Numerical parsing & min/max enforcement run only on submit/computation
  assert.equal(parseNumericInput('', 800, { min: 1, integer: true }), 800);
  assert.equal(parseNumericInput('0', 800, { min: 1, integer: true }), 1);
  assert.equal(parseNumericInput('999', 15, { min: 1, max: 100, integer: true }), 100);
  assert.equal(parseNumericInput('1920', 800, { min: 1, integer: true }), 1920);
  assert.equal(parseNumericInput('-12.9', 0, { integer: true }), -12);

  console.log('All VycVersa global numeric input deletion, decimal, negative & submit-validation tests passed.');
}

runNumericInputTests();
