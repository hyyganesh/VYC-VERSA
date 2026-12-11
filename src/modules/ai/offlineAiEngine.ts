import { searchTools } from '../../registry/toolsRegistry';
import { productivityRepo } from '../productivity/productivityRepo';
import { AiActionProposal } from './aiTypes';

function makeProposalId(): string {
  return `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Evaluates simple arithmetic expressions safely without eval().
 */
export function evaluateSafeMath(expr: string): number | null {
  const pctMatch = expr.match(/(-?\d+(?:\.\d+)?)\s*%\s*of\s*(-?\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    return (Number(pctMatch[1]) / 100) * Number(pctMatch[2]);
  }
  const cleaned = expr.replace(/[^0-9+\-*/().\s]/g, '').trim();
  if (!cleaned || !/\d/.test(cleaned) || !/[+\-*/]/.test(cleaned)) return null;

  const tokens = cleaned.match(/\d+(?:\.\d+)?|[+\-*/()]/g);
  if (!tokens) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseFactor(): number {
    const tok = peek();
    if (tok === '(') {
      consume();
      const val = parseExpr();
      if (peek() === ')') consume();
      return val;
    }
    if (tok === '-') {
      consume();
      return -parseFactor();
    }
    consume();
    const num = Number(tok);
    if (!Number.isFinite(num)) throw new Error('Invalid number');
    return num;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        left *= right;
      }
    }
    return left;
  }

  function parseExpr(): number {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  try {
    const result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return Number(result.toFixed(8));
  } catch {
    return null;
  }
}

export function tryOfflineUnitConvert(prompt: string): string | null {
  const m = prompt.match(/(-?\d+(?:\.\d+)?)\s*([a-zA-Z°]+)\s+(?:to|in)\s+([a-zA-Z°]+)/i);
  if (!m) return null;
  const val = Number(m[1]);
  const from = m[2].toLowerCase().replace('°', '');
  const to = m[3].toLowerCase().replace('°', '');
  if (!Number.isFinite(val)) return null;

  const pairs: Record<string, (v: number) => number> = {
    'km->mi': (v) => v * 0.621371,
    'km->miles': (v) => v * 0.621371,
    'mi->km': (v) => v / 0.621371,
    'miles->km': (v) => v / 0.621371,
    'm->ft': (v) => v * 3.28084,
    'ft->m': (v) => v / 3.28084,
    'kg->lb': (v) => v * 2.20462,
    'kg->lbs': (v) => v * 2.20462,
    'lb->kg': (v) => v / 2.20462,
    'lbs->kg': (v) => v / 2.20462,
    'c->f': (v) => (v * 9) / 5 + 32,
    'f->c': (v) => ((v - 32) * 5) / 9,
    'l->gal': (v) => v * 0.264172,
    'gal->l': (v) => v / 0.264172,
  };
  const fn = pairs[`${from}->${to}`];
  if (!fn) return null;
  return `${val} ${m[2]} = ${Number(fn(val).toFixed(4))} ${m[3]}`;
}

export function summarizeTextOffline(rawText: string): string {
  const sentences = rawText
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 15);
  if (sentences.length <= 2) return rawText.trim();

  const words = rawText.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  const freq = new Map<string, number>();
  for (const w of words) {
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  const scored = sentences.map((s, idx) => {
    const sWords = s.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
    const score = sWords.reduce((acc, w) => acc + (freq.get(w) ?? 0), 0) / Math.max(1, sWords.length);
    return { s, idx, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => `• ${x.s}`)
    .join('\n');
}

function parseReminderDateTime(lower: string, now = Date.now()): number {
  const target = new Date(now);
  if (lower.includes('tomorrow')) {
    target.setDate(target.getDate() + 1);
  }
  const timeMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (timeMatch) {
    let hour = Number(timeMatch[1]);
    const min = Number(timeMatch[2] || 0);
    const meridiem = (timeMatch[3] || '').toLowerCase();
    if (meridiem === 'pm' && hour < 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
    target.setHours(hour, min, 0, 0);
    if (!lower.includes('tomorrow') && target.getTime() <= now) {
      target.setDate(target.getDate() + 1);
    }
    return target.getTime();
  }
  return now + 60 * 60 * 1000;
}

export async function runOfflineAiPrompt(
  prompt: string,
  now = Date.now()
): Promise<{ reply: string; action: AiActionProposal | null }> {
  const trimmed = prompt.trim();
  const lower = trimmed.toLowerCase();

  // 1. Reminder Intent
  if (/^(remind me|set (?:a )?reminder)/i.test(trimmed)) {
    const title = trimmed
      .replace(/^(remind me to|remind me|set (?:a )?reminder(?: to| for)?)/i, '')
      .replace(/\b(tomorrow|today|at \d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/gi, '')
      .trim() || 'Reminder';
    const triggerAt = parseReminderDateTime(lower, now);
    return {
      reply: `I parsed a reminder for "${title}" on ${new Date(triggerAt).toLocaleString()}. Confirm below to schedule the notification.`,
      action: {
        id: makeProposalId(),
        label: 'Schedule Reminder',
        summary: `${title} · ${new Date(triggerAt).toLocaleString()}`,
        requiresConfirmation: true,
        status: 'pending',
        payload: { type: 'create_reminder', title, triggerAt, recurrenceRule: 'none' },
      },
    };
  }

  // 2. Task Creation Intent
  if (/^(add|create|new)\s+(?:a\s+)?(?:(high|medium|low)\s+priority\s+)?task\b/i.test(trimmed)) {
    const priMatch = lower.match(/\b(high|medium|low)\b/);
    const priority = (priMatch?.[1] as 'high' | 'medium' | 'low') || 'medium';
    const title = trimmed
      .replace(/^(add|create|new)\s+(?:a\s+)?(?:(?:high|medium|low)\s+priority\s+)?task(?:\s+to|\s*:)?/i, '')
      .trim() || 'New Task';
    return {
      reply: `Ready to create a ${priority}-priority task: "${title}". Tap Confirm to save it to your Task Manager.`,
      action: {
        id: makeProposalId(),
        label: 'Create Task',
        summary: `${title} (${priority} priority)`,
        requiresConfirmation: true,
        status: 'pending',
        payload: { type: 'create_task', title, priority },
      },
    };
  }

  // 3. Note Creation Intent
  if (/^(create|save|take|new)\s+(?:a\s+)?note\b/i.test(trimmed)) {
    const body = trimmed.replace(/^(create|save|take|new)\s+(?:a\s+)?note(?:\s*:|\s+about)?/i, '').trim();
    const [titlePart, ...rest] = body.split(':');
    const title = rest.length > 0 ? titlePart.trim() : 'AI Quick Note';
    const content = rest.length > 0 ? rest.join(':').trim() : body;
    return {
      reply: `Prepared note "${title}". Confirm below to save it into Smart Notes.`,
      action: {
        id: makeProposalId(),
        label: 'Save Smart Note',
        summary: `${title}: ${(content || '').slice(0, 60)}`,
        requiresConfirmation: true,
        status: 'pending',
        payload: { type: 'create_note', title, content: content || title },
      },
    };
  }

  // 4. Daily Planning Intent
  if (/(plan my day|daily plan|what'?s due|today'?s tasks|schedule today)/i.test(lower)) {
    const [tasks, events, reminders] = await Promise.all([
      productivityRepo.listTasks(),
      productivityRepo.listEvents(),
      productivityRepo.listReminders(),
    ]);
    const pending = tasks.filter((t) => t.status !== 'done').slice(0, 5);
    const upcomingEvents = events.slice(0, 4);
    const activeRems = reminders.filter((r) => r.status === 'scheduled').slice(0, 3);

    const lines = [
      `Daily Workspace Briefing (Offline):`,
      `• Pending Tasks: ${pending.length} (${pending.filter((t) => t.priority === 'high').length} high priority)`,
      ...pending.map((t) => `  - [${t.priority.toUpperCase()}] ${t.title}`),
      `• Planned Events: ${upcomingEvents.length}`,
      ...upcomingEvents.map((e) => `  - ${e.dateIso} ${e.timeLabel}: ${e.title}`),
      `• Scheduled Reminders: ${activeRems.length}`,
    ];
    return { reply: lines.join('\n'), action: null };
  }

  // 5. Text Summarization
  if (/^(summarize|summary)\b/i.test(trimmed)) {
    const content = trimmed.replace(/^(summarize|summary)\s*:?/i, '').trim();
    if (content.length < 30) {
      return {
        reply: 'Paste at least a paragraph after "Summarize:" to generate an offline extractive summary.',
        action: null,
      };
    }
    return {
      reply: `Offline Extractive Summary:\n${summarizeTextOffline(content)}`,
      action: null,
    };
  }

  // 6. Unit Converter
  const converted = tryOfflineUnitConvert(trimmed);
  if (converted) {
    return { reply: `Offline Conversion:\n${converted}`, action: null };
  }

  // 7. Calculator
  const mathVal = evaluateSafeMath(trimmed.replace(/^(calculate|compute|what is)\s+/i, ''));
  if (mathVal !== null) {
    return { reply: `Result (Offline Math): ${mathVal}`, action: null };
  }

  // 8. Tool Discovery
  const toolQuery = trimmed.replace(/^(open|launch|find|show)\s+/i, '').trim();
  const matchedTools = searchTools(toolQuery, []).slice(0, 3);
  if (matchedTools.length > 0) {
    const primary = matchedTools[0];
    return {
      reply: `Found ${matchedTools.map((t) => t.name).join(', ')}. Tap below to open ${primary.name}.`,
      action: {
        id: makeProposalId(),
        label: `Open ${primary.name}`,
        summary: primary.description,
        requiresConfirmation: false,
        status: 'pending',
        payload: { type: 'open_tool', toolId: primary.id, toolName: primary.name },
      },
    };
  }

  return {
    reply:
      'Offline Vyc AI can create reminders ("Remind me to study tomorrow at 7 AM"), tasks, notes, summarize text, convert units, calculate math, plan your day, or open any of 133 tools. Switch to Hybrid or Cloud mode when connected for open-ended LLM answers.',
    action: null,
  };
}
