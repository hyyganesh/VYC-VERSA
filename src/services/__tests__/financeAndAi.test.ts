import assert from 'node:assert/strict';
import { dbClient } from '../../database/dbClient';
import { createNodeSqliteDriver } from '../../database/drivers';
import { aiService } from '../../modules/ai/aiService';
import { evaluateSafeMath, tryOfflineUnitConvert } from '../../modules/ai/offlineAiEngine';
import {
  buildFinanceCsv,
  buildFinanceSummaryPdf,
  computeMonthlySummary,
  financeRepo,
} from '../../modules/finance/financeRepo';
import { productivityRepo } from '../../modules/productivity/productivityRepo';

function installMockLocalStorage() {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      getItem: (k: string) => store.get(k) ?? null,
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      removeItem: (k: string) => {
        store.delete(k);
      },
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
    },
    configurable: true,
    writable: true,
  });
}

async function runFinanceAndAiTests() {
  installMockLocalStorage();
  const driver = createNodeSqliteDriver(':memory:');
  await dbClient.resetForTests(driver);

  // 1. Personal Finance Tracker
  const now = Date.now();
  const monthKey = new Date(now).toISOString().slice(0, 7);

  await financeRepo.addTransaction({
    kind: 'income',
    title: 'Monthly Salary',
    amountMajor: 2500,
    category: 'Salary',
    currency: 'USD',
    occurredAt: now,
  });
  await financeRepo.addTransaction({
    kind: 'expense',
    title: 'Groceries',
    amountMajor: 120.5,
    category: 'Food',
    currency: 'USD',
    occurredAt: now,
  });
  await financeRepo.setCategoryBudget('Food', 400, 'USD');
  const goals = await financeRepo.createSavingsGoal('Laptop Upgrade', 1000, 200, 'USD');
  const goal = goals.find((g) => g.kind === 'goal');
  assert.ok(goal);
  const afterDeposit = await financeRepo.addGoalContribution(goal.id, 150);
  assert.equal(afterDeposit.find((g) => g.id === goal.id)?.amountMinor, 35000);

  const allRecords = await financeRepo.listRecords();
  const summary = computeMonthlySummary(allRecords, monthKey);
  assert.equal(summary.totalIncomeMinor, 250000);
  assert.equal(summary.totalExpenseMinor, 12050);
  assert.equal(summary.netBalanceMinor, 237950);

  const csv = buildFinanceCsv(allRecords);
  assert.ok(csv.includes('Monthly Salary'));
  assert.ok(csv.includes('Groceries'));

  const pdfBytes = await buildFinanceSummaryPdf(summary, allRecords, 'USD');
  assert.ok(pdfBytes.byteLength > 500);
  assert.equal(new TextDecoder().decode(pdfBytes.slice(0, 5)), '%PDF-');

  // 2. Offline Math & Unit Conversion
  assert.equal(evaluateSafeMath('15% of 2400'), 360);
  assert.equal(evaluateSafeMath('(48 + 12) * 3'), 180);
  assert.ok(tryOfflineUnitConvert('10 km to miles')?.includes('6.2137'));

  // 3. Vyc AI Offline Conversations, Confirmation Gate & Memory
  await aiService.addMemory('Prefers studying at 7 AM');
  assert.equal((await aiService.listMemory()).length, 1);

  const conv = await aiService.createConversation('Test Chat', 'offline');
  const remTurn = await aiService.sendPrompt({
    conversationId: conv.id,
    prompt: 'Remind me to study tomorrow at 7 AM',
    mode: 'offline',
    isOnline: false,
  });
  assert.equal(remTurn.assistantMessage.offlineUsed, true);
  assert.equal(remTurn.assistantMessage.action?.payload.type, 'create_reminder');
  assert.equal(remTurn.assistantMessage.action?.requiresConfirmation, true);

  // Confirming proposed reminder creates a real SQLite reminder
  await aiService.executeProposedAction(remTurn.assistantMessage.id, remTurn.assistantMessage.action!);
  const reminders = await productivityRepo.listReminders();
  assert.equal(reminders.length, 1);
  assert.ok(reminders[0].title.toLowerCase().includes('study'));

  const taskTurn = await aiService.sendPrompt({
    conversationId: conv.id,
    prompt: 'Add high priority task Submit physics lab',
    mode: 'offline',
    isOnline: false,
  });
  assert.equal(taskTurn.assistantMessage.action?.payload.type, 'create_task');
  await aiService.executeProposedAction(taskTurn.assistantMessage.id, taskTurn.assistantMessage.action!);
  const tasks = await productivityRepo.listTasks();
  assert.equal(tasks.length, 1);
  assert.equal(tasks[0].priority, 'high');

  // Airplane mode / offline daily plan
  const planTurn = await aiService.sendPrompt({
    conversationId: conv.id,
    prompt: 'Plan my day',
    mode: 'offline',
    isOnline: false,
  });
  assert.ok(planTurn.assistantMessage.content.includes('Submit physics lab'));

  await aiService.clearMemory();
  assert.equal((await aiService.listMemory()).length, 0);

  await driver.close();
  console.log('All VycVersa 3.0 Phase 4 Finance Tracker & Vyc AI tests passed.');
}

void runFinanceAndAiTests();
