import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { dbClient } from '../../database/dbClient';
import { ExpenseRow } from '../../database/types';

export type FinanceKind = 'expense' | 'income' | 'budget' | 'goal';

export interface FinanceRecord {
  id: string;
  kind: FinanceKind;
  title: string;
  amountMinor: number;
  currency: string;
  category: string;
  note: string;
  occurredAt: number;
  goalTargetMinor: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface MonthlyFinanceSummary {
  monthKey: string;
  totalIncomeMinor: number;
  totalExpenseMinor: number;
  netBalanceMinor: number;
  byCategory: Array<{ category: string; spentMinor: number; budgetMinor: number | null }>;
}

export const EXPENSE_CATEGORIES = ['Food', 'Transport', 'Bills', 'Shopping', 'Study', 'Health', 'Other'] as const;
export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Business', 'Gift', 'Other'] as const;

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function mapExpenseRow(r: ExpenseRow): FinanceRecord {
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    amountMinor: Number(r.amount_minor || 0),
    currency: r.currency || 'USD',
    category: r.category_id || 'Other',
    note: r.note || '',
    occurredAt: Number(r.occurred_at),
    goalTargetMinor: r.goal_target_minor ?? null,
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
  };
}

export function formatMoney(minor: number, currency = 'USD'): string {
  const major = minor / 100;
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(major);
  } catch {
    return `${currency} ${major.toFixed(2)}`;
  }
}

export function computeMonthlySummary(records: FinanceRecord[], monthKey: string): MonthlyFinanceSummary {
  const [yr, mo] = monthKey.split('-').map(Number);
  const inMonth = records.filter((r) => {
    if (r.kind !== 'expense' && r.kind !== 'income') return false;
    const d = new Date(r.occurredAt);
    return d.getFullYear() === yr && d.getMonth() + 1 === mo;
  });

  let totalIncomeMinor = 0;
  let totalExpenseMinor = 0;
  const spentMap = new Map<string, number>();

  for (const r of inMonth) {
    if (r.kind === 'income') {
      totalIncomeMinor += r.amountMinor;
    } else {
      totalExpenseMinor += r.amountMinor;
      spentMap.set(r.category, (spentMap.get(r.category) ?? 0) + r.amountMinor);
    }
  }

  const budgetMap = new Map<string, number>();
  for (const b of records) {
    if (b.kind === 'budget') {
      budgetMap.set(b.category, b.amountMinor);
    }
  }

  const allCats = new Set<string>([...spentMap.keys(), ...budgetMap.keys()]);
  const byCategory = Array.from(allCats)
    .map((category) => ({
      category,
      spentMinor: spentMap.get(category) ?? 0,
      budgetMinor: budgetMap.get(category) ?? null,
    }))
    .sort((a, b) => b.spentMinor - a.spentMinor);

  return {
    monthKey,
    totalIncomeMinor,
    totalExpenseMinor,
    netBalanceMinor: totalIncomeMinor - totalExpenseMinor,
    byCategory,
  };
}

export function buildFinanceCsv(records: FinanceRecord[]): string {
  const header = 'Date,Kind,Category,Title,Amount,Currency,Note';
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const rows = records
    .filter((r) => r.kind === 'expense' || r.kind === 'income')
    .map((r) =>
      [
        new Date(r.occurredAt).toISOString().slice(0, 10),
        r.kind,
        escape(r.category),
        escape(r.title),
        (r.amountMinor / 100).toFixed(2),
        r.currency,
        escape(r.note),
      ].join(',')
    );
  return [header, ...rows].join('\n');
}

export async function buildFinanceSummaryPdf(
  summary: MonthlyFinanceSummary,
  records: FinanceRecord[],
  currency = 'USD'
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const fontBold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await pdf.embedFont(StandardFonts.Helvetica);

  let y = 790;
  page.drawText(`Vyc Versa — Personal Finance Report (${summary.monthKey})`, {
    x: 48,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.08, 0.08, 0.08),
  });
  y -= 30;

  const lines = [
    `Income: ${formatMoney(summary.totalIncomeMinor, currency)}`,
    `Expenses: ${formatMoney(summary.totalExpenseMinor, currency)}`,
    `Net Balance: ${formatMoney(summary.netBalanceMinor, currency)}`,
  ];
  for (const line of lines) {
    page.drawText(line, { x: 48, y, size: 12, font: fontReg, color: rgb(0.15, 0.15, 0.15) });
    y -= 20;
  }

  y -= 12;
  page.drawText('Category Breakdown', { x: 48, y, size: 13, font: fontBold });
  y -= 20;
  for (const cat of summary.byCategory.slice(0, 12)) {
    const budgetText = cat.budgetMinor ? ` / Budget ${formatMoney(cat.budgetMinor, currency)}` : '';
    page.drawText(`- ${cat.category}: ${formatMoney(cat.spentMinor, currency)}${budgetText}`, {
      x: 56,
      y,
      size: 10.5,
      font: fontReg,
    });
    y -= 16;
  }

  y -= 14;
  page.drawText('Recent Transactions', { x: 48, y, size: 13, font: fontBold });
  y -= 20;
  for (const r of records.filter((x) => x.kind === 'expense' || x.kind === 'income').slice(0, 20)) {
    if (y < 60) break;
    const dateStr = new Date(r.occurredAt).toISOString().slice(0, 10);
    const sign = r.kind === 'income' ? '+' : '-';
    page.drawText(`${dateStr}  [${r.category}]  ${r.title.slice(0, 28)}  ${sign}${formatMoney(r.amountMinor, r.currency)}`, {
      x: 52,
      y,
      size: 9.5,
      font: fontReg,
    });
    y -= 15;
  }

  return pdf.save();
}

export const financeRepo = {
  async listRecords(): Promise<FinanceRecord[]> {
    if (!dbClient.getStatus().initialized) return [];
    const rows = await dbClient.query<ExpenseRow>(
      'SELECT * FROM expenses WHERE deleted_at IS NULL ORDER BY occurred_at DESC, created_at DESC;'
    );
    return rows.map(mapExpenseRow);
  },

  async addTransaction(input: {
    kind: 'expense' | 'income';
    title: string;
    amountMajor: number;
    category: string;
    currency?: string;
    note?: string;
    occurredAt?: number;
  }): Promise<FinanceRecord> {
    if (!Number.isFinite(input.amountMajor) || input.amountMajor <= 0) {
      throw new Error('Amount must be greater than zero.');
    }
    const now = Date.now();
    const rec: FinanceRecord = {
      id: makeId('fin'),
      kind: input.kind,
      title: input.title.trim() || input.category,
      amountMinor: Math.round(input.amountMajor * 100),
      currency: (input.currency || 'USD').toUpperCase(),
      category: input.category || 'Other',
      note: input.note?.trim() || '',
      occurredAt: input.occurredAt ?? now,
      goalTargetMinor: null,
      createdAt: now,
      updatedAt: now,
    };

    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        `INSERT INTO expenses (
           id, kind, title, amount_minor, currency, category_id, note, occurred_at,
           goal_target_minor, created_at, updated_at, deleted_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, NULL);`,
        [
          rec.id,
          rec.kind,
          rec.title,
          rec.amountMinor,
          rec.currency,
          rec.category,
          rec.note,
          rec.occurredAt,
          now,
          now,
        ]
      );
    }
    return rec;
  },

  async setCategoryBudget(category: string, amountMajor: number, currency = 'USD'): Promise<FinanceRecord[]> {
    if (!Number.isFinite(amountMajor) || amountMajor <= 0) {
      throw new Error('Budget amount must be greater than zero.');
    }
    const now = Date.now();
    const id = `budget-${category.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        `INSERT OR REPLACE INTO expenses (
           id, kind, title, amount_minor, currency, category_id, note, occurred_at,
           goal_target_minor, created_at, updated_at, deleted_at
         ) VALUES (?, 'budget', ?, ?, ?, ?, '', ?, NULL, ?, ?, NULL);`,
        [id, `${category} Monthly Budget`, Math.round(amountMajor * 100), currency, category, now, now, now]
      );
    }
    return this.listRecords();
  },

  async createSavingsGoal(title: string, targetMajor: number, initialMajor = 0, currency = 'USD'): Promise<FinanceRecord[]> {
    if (!title.trim() || !Number.isFinite(targetMajor) || targetMajor <= 0) {
      throw new Error('Goal title and positive target amount are required.');
    }
    const now = Date.now();
    const id = makeId('goal');
    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        `INSERT INTO expenses (
           id, kind, title, amount_minor, currency, category_id, note, occurred_at,
           goal_target_minor, created_at, updated_at, deleted_at
         ) VALUES (?, 'goal', ?, ?, ?, 'Savings', '', ?, ?, ?, ?, NULL);`,
        [id, title.trim(), Math.max(0, Math.round(initialMajor * 100)), currency, now, Math.round(targetMajor * 100), now, now]
      );
    }
    return this.listRecords();
  },

  async addGoalContribution(id: string, addMajor: number): Promise<FinanceRecord[]> {
    if (!Number.isFinite(addMajor) || addMajor <= 0) {
      throw new Error('Contribution must be positive.');
    }
    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        'UPDATE expenses SET amount_minor = amount_minor + ?, updated_at = ? WHERE id = ? AND kind = ?;',
        [Math.round(addMajor * 100), Date.now(), id, 'goal']
      );
    }
    return this.listRecords();
  },

  async deleteRecord(id: string): Promise<FinanceRecord[]> {
    if (dbClient.getStatus().initialized) {
      await dbClient.run('UPDATE expenses SET deleted_at = ?, updated_at = ? WHERE id = ?;', [
        Date.now(),
        Date.now(),
        id,
      ]);
    }
    return this.listRecords();
  },
};
