import { summarizeTextOffline } from './offlineAiEngine';

export type TextAnalysisTask =
  | 'summary'
  | 'grammar'
  | 'keypoints'
  | 'sentiment'
  | 'entities'
  | 'classify'
  | 'qa';

export interface TextAnalysisResult {
  task: TextAnalysisTask;
  offlineUsed: boolean;
  summary: string;
  grammarIssues: string[];
  keyPoints: string[];
  sentiment: { label: 'Positive' | 'Neutral' | 'Negative'; score: number };
  classification: string;
  entities: {
    emails: string[];
    urls: string[];
    numbers: string[];
  };
  qaAnswer?: string;
}

const COMMON_MISSPELLINGS: Record<string, string> = {
  teh: 'the',
  recieve: 'receive',
  seperate: 'separate',
  definately: 'definitely',
  occured: 'occurred',
  accomodate: 'accommodate',
  untill: 'until',
  wich: 'which',
  becuase: 'because',
  thier: 'their',
  enviroment: 'environment',
  langauge: 'language',
  documnet: 'document',
};

const POSITIVE_WORDS = new Set([
  'good', 'great', 'excellent', 'amazing', 'happy', 'love', 'success', 'improved',
  'clean', 'fast', 'helpful', 'clear', 'best', 'positive', 'awesome', 'win',
]);

const NEGATIVE_WORDS = new Set([
  'bad', 'poor', 'broken', 'slow', 'error', 'fail', 'failed', 'hate', 'problem',
  'bug', 'issue', 'crash', 'wrong', 'hard', 'difficult', 'missing', 'worst',
]);

export function checkGrammarAndSpelling(text: string): string[] {
  const issues: string[] = [];
  if (/\s{2,}/.test(text)) {
    issues.push('Multiple consecutive spaces detected.');
  }
  const dupMatch = text.match(/\b([a-zA-Z]+)\s+\1\b/i);
  if (dupMatch) {
    issues.push(`Repeated word detected: "${dupMatch[0]}".`);
  }
  const words = text.toLowerCase().match(/\b[a-z]+\b/g) || [];
  const foundTypos = new Set<string>();
  for (const w of words) {
    if (COMMON_MISSPELLINGS[w]) {
      foundTypos.add(`"${w}" → "${COMMON_MISSPELLINGS[w]}"`);
    }
  }
  if (foundTypos.size > 0) {
    issues.push(`Possible spelling fixes: ${Array.from(foundTypos).slice(0, 8).join(', ')}`);
  }
  if (/^[a-z]/.test(text.trim())) {
    issues.push('First sentence starts with a lowercase letter.');
  }
  const unclosedParens = (text.match(/\(/g)?.length ?? 0) !== (text.match(/\)/g)?.length ?? 0);
  if (unclosedParens) {
    issues.push('Unbalanced parentheses "(" and ")" detected.');
  }
  return issues;
}

export function classifyTextTopic(text: string): string {
  const lower = text.toLowerCase();
  if (/(function|const |import |sql|api|database|json|http|react|typescript|code)/.test(lower)) {
    return 'Technical / Software';
  }
  if (/(invoice|budget|expense|revenue|profit|loan|emi|gst|tax|payment|salary)/.test(lower)) {
    return 'Business / Finance';
  }
  if (/(exam|chapter|study|lecture|theorem|formula|assignment|homework|university)/.test(lower)) {
    return 'Academic / Study';
  }
  if (/(dear|meeting|agenda|deadline|project|team|client|report)/.test(lower)) {
    return 'Work / Productivity';
  }
  return 'General / Notes';
}

export function analyzeTextOffline(text: string, question?: string): TextAnalysisResult {
  const trimmed = text.trim();
  const sentences = trimmed
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8);

  const grammarIssues = checkGrammarAndSpelling(trimmed);
  const summary = summarizeTextOffline(trimmed);
  const keyPoints = sentences.slice(0, 5);

  const tokens = trimmed.toLowerCase().match(/\b[a-z]+\b/g) || [];
  let pos = 0;
  let neg = 0;
  for (const tok of tokens) {
    if (POSITIVE_WORDS.has(tok)) pos++;
    if (NEGATIVE_WORDS.has(tok)) neg++;
  }
  const net = pos - neg;
  const sentimentLabel: 'Positive' | 'Neutral' | 'Negative' =
    net > 0 ? 'Positive' : net < 0 ? 'Negative' : 'Neutral';

  const emails = Array.from(new Set(trimmed.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []));
  const urls = Array.from(new Set(trimmed.match(/https?:\/\/[^\s)]+/gi) || []));
  const numbers = Array.from(new Set(trimmed.match(/\b\d+(?:[.,]\d+)?%?\b/g) || [])).slice(0, 15);

  let qaAnswer: string | undefined;
  if (question && question.trim()) {
    const qWords = question
      .toLowerCase()
      .match(/[a-z0-9]{3,}/g)
      ?.filter((w) => !['what', 'when', 'where', 'which', 'about', 'does', 'have'].includes(w)) || [];
    const ranked = sentences
      .map((s) => {
        const sLower = s.toLowerCase();
        const hits = qWords.reduce((acc, w) => acc + (sLower.includes(w) ? 1 : 0), 0);
        return { s, hits };
      })
      .sort((a, b) => b.hits - a.hits);

    qaAnswer =
      ranked[0] && ranked[0].hits > 0
        ? ranked.slice(0, 2).map((r) => r.s).join(' ')
        : 'No matching passage found in the supplied text offline.';
  }

  return {
    task: question ? 'qa' : 'summary',
    offlineUsed: true,
    summary,
    grammarIssues,
    keyPoints,
    sentiment: { label: sentimentLabel, score: net },
    classification: classifyTextTopic(trimmed),
    entities: { emails, urls, numbers },
    qaAnswer,
  };
}
