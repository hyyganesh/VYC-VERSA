import React, { useEffect, useMemo, useState } from 'react';
import { Download, PiggyBank, Plus, Trash2, TrendingDown, TrendingUp } from 'lucide-react';
import { NumericInput } from '../../components/NumericInput';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface } from '../../components/ToolShell';
import { downloadBlob, downloadText } from '../../services/storage';
import { parseNumericInput } from '../../utils/numericInput';
import {
  buildFinanceCsv,
  buildFinanceSummaryPdf,
  computeMonthlySummary,
  EXPENSE_CATEGORIES,
  FinanceRecord,
  financeRepo,
  formatMoney,
  INCOME_CATEGORIES,
} from './financeRepo';

export const FinanceTrackerPanel: React.FC<{ onLogHistory: (s: string) => void }> = ({ onLogHistory }) => {
  const [tab, setTab] = useState<'ledger' | 'budgets' | 'goals'>('ledger');
  const [records, setRecords] = useState<FinanceRecord[]>([]);
  const [monthKey, setMonthKey] = useState(() => new Date().toISOString().slice(0, 7));
  const [currency, setCurrency] = useState('USD');

  const [txKind, setTxKind] = useState<'expense' | 'income'>('expense');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState<string>('Food');
  const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [budgetCategory, setBudgetCategory] = useState<string>('Food');
  const [budgetAmount, setBudgetAmount] = useState('');

  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalAddDraft, setGoalAddDraft] = useState<Record<string, string>>({});

  const refresh = async () => {
    setRecords(await financeRepo.listRecords());
  };

  useEffect(() => {
    void refresh();
  }, []);

  const summary = useMemo(() => computeMonthlySummary(records, monthKey), [records, monthKey]);
  const transactions = useMemo(
    () => records.filter((r) => r.kind === 'expense' || r.kind === 'income'),
    [records]
  );
  const budgets = useMemo(() => records.filter((r) => r.kind === 'budget'), [records]);
  const goals = useMemo(() => records.filter((r) => r.kind === 'goal'), [records]);

  const handleAddTx = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseNumericInput(txAmount, 0, { min: 0.01 });
    if (amount <= 0) return;
    const occurredAt = Date.parse(`${txDate}T12:00:00`) || Date.now();
    await financeRepo.addTransaction({
      kind: txKind,
      title: txTitle.trim() || txCategory,
      amountMajor: amount,
      category: txCategory,
      currency,
      occurredAt,
    });
    onLogHistory(`Logged ${txKind} ${formatMoney(Math.round(amount * 100), currency)}`);
    setTxTitle('');
    setTxAmount('');
    await refresh();
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseNumericInput(budgetAmount, 0, { min: 1 });
    if (amount <= 0) return;
    setRecords(await financeRepo.setCategoryBudget(budgetCategory, amount, currency));
    setBudgetAmount('');
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseNumericInput(goalTarget, 0, { min: 1 });
    if (!goalTitle.trim() || target <= 0) return;
    setRecords(await financeRepo.createSavingsGoal(goalTitle.trim(), target, 0, currency));
    setGoalTitle('');
    setGoalTarget('');
  };

  const handleExportPdf = async () => {
    const bytes = await buildFinanceSummaryPdf(summary, transactions, currency);
    downloadBlob(new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }), `vyc-finance-${monthKey}.pdf`);
    onLogHistory(`Exported ${monthKey} finance PDF report`);
  };

  const maxCatSpent = Math.max(1, ...summary.byCategory.map((c) => c.spentMinor));

  return (
    <div className={`${MonoSurface} space-y-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 text-xs">
          {(
            [
              ['ledger', 'Transactions'],
              ['budgets', 'Budgets'],
              ['goals', 'Savings Goals'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg font-medium ${
                tab === id ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-black/12 dark:border-white/14 bg-transparent text-xs font-mono"
          />
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-black/12 dark:border-white/14 bg-transparent text-xs font-mono"
          >
            {['USD', 'INR', 'EUR', 'GBP'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
          <div className="text-xs text-neutral-500 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5" /> Income
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums">
            {formatMoney(summary.totalIncomeMinor, currency)}
          </div>
        </div>
        <div className="p-4 rounded-xl border border-black/10 dark:border-white/10">
          <div className="text-xs text-neutral-500 flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5" /> Expenses
          </div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums">
            {formatMoney(summary.totalExpenseMinor, currency)}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-black text-white dark:bg-white dark:text-black">
          <div className="text-xs opacity-70">Net Balance</div>
          <div className="mt-1 text-lg font-bold font-mono tabular-nums">
            {formatMoney(summary.netBalanceMinor, currency)}
          </div>
        </div>
      </div>

      {summary.byCategory.length > 0 && (
        <div className="p-4 rounded-xl border border-black/10 dark:border-white/10 space-y-2.5">
          <div className="text-xs font-mono text-neutral-500">Monthly Spending Breakdown</div>
          {summary.byCategory.map((c) => {
            const widthPct = Math.round((c.spentMinor / maxCatSpent) * 100);
            const overBudget = c.budgetMinor !== null && c.spentMinor > c.budgetMinor;
            return (
              <div key={c.category} className="space-y-1 text-xs">
                <div className="flex justify-between font-mono">
                  <span>{c.category}</span>
                  <span className={overBudget ? 'font-bold' : ''}>
                    {formatMoney(c.spentMinor, currency)}
                    {c.budgetMinor ? ` / ${formatMoney(c.budgetMinor, currency)}` : ''}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                  <div
                    className="h-full bg-black dark:bg-white transition-all"
                    style={{ width: `${Math.max(2, widthPct)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'ledger' && (
        <div className="space-y-4">
          <form onSubmit={handleAddTx} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <select
              value={txKind}
              onChange={(e) => {
                const k = e.target.value as 'expense' | 'income';
                setTxKind(k);
                setTxCategory(k === 'expense' ? 'Food' : 'Salary');
              }}
              className={MonoInputClass}
            >
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            <input
              type="text"
              value={txTitle}
              onChange={(e) => setTxTitle(e.target.value)}
              placeholder="Description"
              className={MonoInputClass}
            />
            <NumericInput
              value={txAmount}
              onValueChange={setTxAmount}
              allowNegative={false}
              placeholder="Amount"
              className={MonoInputClass}
            />
            <select value={txCategory} onChange={(e) => setTxCategory(e.target.value)} className={MonoInputClass}>
              {(txKind === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <input type="date" value={txDate} onChange={(e) => setTxDate(e.target.value)} className={`${MonoInputClass} flex-1`} />
              <button type="submit" className={MonoButtonPrimary}>
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </form>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadText(buildFinanceCsv(transactions), `vyc-finance-${monthKey}.csv`, 'text/csv')}
              className={MonoButtonSecondary}
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
            <button type="button" onClick={() => void handleExportPdf()} className={MonoButtonSecondary}>
              <Download className="w-3.5 h-3.5" /> Export PDF
            </button>
          </div>

          {transactions.length === 0 ? (
            <p className="py-6 text-center text-sm text-neutral-500">
              No transactions recorded yet. Stored strictly locally in SQLite.
            </p>
          ) : (
            <div className="divide-y divide-black/10 dark:divide-white/10">
              {transactions.slice(0, 40).map((t) => (
                <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">{t.title}</div>
                    <div className="text-xs font-mono text-neutral-500">
                      {new Date(t.occurredAt).toISOString().slice(0, 10)} · {t.category}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold">
                      {t.kind === 'income' ? '+' : '-'}
                      {formatMoney(t.amountMinor, t.currency)}
                    </span>
                    <button
                      type="button"
                      onClick={async () => setRecords(await financeRepo.deleteRecord(t.id))}
                      aria-label="Delete transaction"
                      className="p-1.5 text-neutral-500 hover:text-black dark:hover:text-white"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'budgets' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveBudget} className="flex flex-col sm:flex-row gap-2.5">
            <select value={budgetCategory} onChange={(e) => setBudgetCategory(e.target.value)} className={MonoInputClass}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <NumericInput
              value={budgetAmount}
              onValueChange={setBudgetAmount}
              allowNegative={false}
              placeholder="Monthly limit"
              className={MonoInputClass}
            />
            <button type="submit" className={MonoButtonPrimary}>Save Budget</button>
          </form>

          <div className="divide-y divide-black/10 dark:divide-white/10">
            {budgets.map((b) => (
              <div key={b.id} className="py-2.5 flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold">{b.category}</div>
                  <div className="text-xs font-mono text-neutral-500">
                    Limit: {formatMoney(b.amountMinor, b.currency)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => setRecords(await financeRepo.deleteRecord(b.id))}
                  className="p-1.5 text-neutral-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'goals' && (
        <div className="space-y-4">
          <form onSubmit={handleAddGoal} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="Savings goal (e.g. Emergency Fund)"
              className={MonoInputClass}
            />
            <NumericInput
              value={goalTarget}
              onValueChange={setGoalTarget}
              allowNegative={false}
              placeholder="Target amount"
              className={MonoInputClass}
            />
            <button type="submit" className={MonoButtonPrimary}>Create Goal</button>
          </form>

          <div className="space-y-3">
            {goals.map((g) => {
              const target = Math.max(1, g.goalTargetMinor ?? 100);
              const pct = Math.min(100, Math.round((g.amountMinor / target) * 100));
              return (
                <div key={g.id} className="p-4 rounded-xl border border-black/10 dark:border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold flex items-center gap-1.5">
                        <PiggyBank className="w-4 h-4" /> {g.title}
                      </div>
                      <div className="text-xs font-mono text-neutral-500">
                        {formatMoney(g.amountMinor, g.currency)} / {formatMoney(target, g.currency)} ({pct}%)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => setRecords(await financeRepo.deleteRecord(g.id))}
                      className="p-1.5 text-neutral-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="h-2 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
                    <div className="h-full bg-black dark:bg-white" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex gap-2">
                    <NumericInput
                      value={goalAddDraft[g.id] || ''}
                      onValueChange={(v) => setGoalAddDraft((p) => ({ ...p, [g.id]: v }))}
                      allowNegative={false}
                      placeholder="Add savings..."
                      className={`${MonoInputClass} text-xs py-1.5`}
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const addAmt = parseNumericInput(goalAddDraft[g.id] || '', 0, { min: 0.01 });
                        if (addAmt <= 0) return;
                        setRecords(await financeRepo.addGoalContribution(g.id, addAmt));
                        setGoalAddDraft((p) => ({ ...p, [g.id]: '' }));
                      }}
                      className={MonoButtonSecondary}
                    >
                      Deposit
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
