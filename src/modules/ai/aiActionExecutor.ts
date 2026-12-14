import { ColorThemeId } from '../../types/tool';
import { productivityRepo } from '../productivity/productivityRepo';
import { startNativeBackgroundTimer } from '../../services/notifications';
import { isValidColorTheme } from '../../services/colorThemes';

export type AiActionKind =
  | 'open_tool'
  | 'open_files_filter'
  | 'create_reminder'
  | 'change_theme'
  | 'start_timer'
  | 'switch_ai_tab';

export interface AiActionRegistryEntry {
  id: AiActionKind;
  description: string;
  inputSchema: string;
  requiredPermissions: string[];
  requiresConfirmationByDefault: boolean;
}

export const AI_ACTION_REGISTRY: AiActionRegistryEntry[] = [
  {
    id: 'open_tool',
    description: 'Open any built-in Vyc Versa utility tool by toolId.',
    inputSchema: '{ toolId: string }',
    requiredPermissions: ['none'],
    requiresConfirmationByDefault: false,
  },
  {
    id: 'open_files_filter',
    description: 'Open Vyc Files filtered by category, sort order, or search query.',
    inputSchema: '{ fileCategory?: string; fileSort?: "name" | "date" | "size"; searchQuery?: string }',
    requiredPermissions: ['storage_read'],
    requiresConfirmationByDefault: false,
  },
  {
    id: 'switch_ai_tab',
    description: 'Switch Vyc AI workspace tab (chat, text, translate, pdf, live) with optional target language.',
    inputSchema: '{ aiTab: "chat" | "live" | "text" | "translate" | "pdf"; targetLang?: string }',
    requiredPermissions: ['none'],
    requiresConfirmationByDefault: false,
  },
  {
    id: 'create_reminder',
    description: 'Create a high-priority reminder task in local SQLite productivity storage.',
    inputSchema: '{ reminderTitle: string }',
    requiredPermissions: ['local_db_write'],
    requiresConfirmationByDefault: true,
  },
  {
    id: 'change_theme',
    description: 'Change application light/dark mode or color palette.',
    inputSchema: '{ themeMode?: "dark" | "light"; colorTheme?: ColorThemeId }',
    requiredPermissions: ['settings_write'],
    requiresConfirmationByDefault: true,
  },
  {
    id: 'start_timer',
    description: 'Start a live background countdown timer notification.',
    inputSchema: '{ timerMinutes: number }',
    requiredPermissions: ['notifications'],
    requiresConfirmationByDefault: true,
  },
];

export interface ParsedAiAction {
  id: string;
  kind: AiActionKind;
  label: string;
  description: string;
  requiresConfirmation: boolean;
  payload: {
    toolId?: string;
    reminderTitle?: string;
    themeMode?: 'dark' | 'light';
    colorTheme?: ColorThemeId;
    timerMinutes?: number;
    aiTab?: 'chat' | 'live' | 'text' | 'translate' | 'pdf';
    targetLang?: string;
    fileCategory?: 'all' | 'recent' | 'images' | 'videos' | 'audio' | 'documents' | 'pdf' | 'downloads' | 'archives';
    fileSort?: 'name' | 'date' | 'size';
    searchQuery?: string;
  };
}

export interface AiActionExecutionResult {
  ok: boolean;
  message: string;
  openToolId?: string;
  aiTab?: 'chat' | 'live' | 'text' | 'translate' | 'pdf';
  targetLang?: string;
  fileNavIntent?: {
    category?: string;
    sort?: 'name' | 'date' | 'size';
    search?: string;
  };
  themeUpdate?: { theme?: 'dark' | 'light'; colorTheme?: ColorThemeId };
}

const LANG_NAME_TO_CODE: Record<string, string> = {
  english: 'en',
  hindi: 'hi',
  telugu: 'te',
  spanish: 'es',
  french: 'fr',
  german: 'de',
  portuguese: 'pt',
  arabic: 'ar',
  japanese: 'ja',
  chinese: 'zh',
};

const TOOL_PHRASES: Array<{ patterns: RegExp[]; toolId: string; label: string }> = [
  { patterns: [/\bopen\s+(?:the\s+)?calculator\b/i, /^calculator$/i], toolId: 'standard-calculator', label: 'Open Standard Calculator' },
  { patterns: [/\bscientific\s+calculator\b/i], toolId: 'scientific-calculator', label: 'Open Scientific Calculator' },
  { patterns: [/\b(?:convert|turn)\s+(?:this\s+)?pdf\s+(?:to|into)\s+images?\b/i, /\bpdf\s+to\s+images?\b/i], toolId: 'pdf-to-images', label: 'Open PDF to Images' },
  { patterns: [/\b(?:convert|turn)\s+(?:these\s+)?images?\s+(?:to|into)\s+(?:a\s+)?pdf\b/i, /\bconvert\s+(?:this\s+)?document\s+to\s+pdf\b/i], toolId: 'images-to-pdf', label: 'Open Images / Document to PDF' },
  { patterns: [/\bfind\s+duplicate\s+files?\b/i], toolId: 'duplicate-file-finder', label: 'Open Duplicate File Finder' },
  { patterns: [/\bopen\s+(?:the\s+)?(?:vyc\s+files|file\s+manager)\b/i], toolId: 'phone-file-manager', label: 'Open Vyc Files' },
  { patterns: [/\bopen\s+(?:the\s+)?(?:document\s+center|pdf\s+reader)\b/i], toolId: 'document-center', label: 'Open Document Center' },
  { patterns: [/\bopen\s+(?:the\s+)?notes?\b/i], toolId: 'notes', label: 'Open Smart Notes' },
  { patterns: [/\bopen\s+(?:the\s+)?(?:tasks?|to-?do)\b/i], toolId: 'todo-list', label: 'Open Task Manager' },
  { patterns: [/\bopen\s+(?:the\s+)?qr(?:\s+generator|\s+scanner)?\b/i], toolId: 'qr-generator', label: 'Open QR Generator' },
  { patterns: [/\bopen\s+(?:the\s+)?image\s+(?:cropper|resizer|compressor)\b/i], toolId: 'image-resizer', label: 'Open Image Resizer' },
  { patterns: [/\bopen\s+(?:the\s+)?(?:unit\s+)?converter\b/i], toolId: 'unit-converter', label: 'Open Unit Converter' },
  { patterns: [/\bopen\s+(?:the\s+)?pomodoro\b/i], toolId: 'pomodoro-timer', label: 'Open Pomodoro Focus' },
];

export function validateAiAction(action: ParsedAiAction): { valid: boolean; reason?: string } {
  if (!action || !action.kind) return { valid: false, reason: 'Missing action type.' };
  if (action.kind === 'open_tool' && !action.payload.toolId) {
    return { valid: false, reason: 'Missing tool identifier.' };
  }
  if (action.kind === 'create_reminder' && !action.payload.reminderTitle?.trim()) {
    return { valid: false, reason: 'Reminder title cannot be empty.' };
  }
  if (action.kind === 'start_timer') {
    const mins = Number(action.payload.timerMinutes || 0);
    if (!Number.isFinite(mins) || mins < 1 || mins > 180) {
      return { valid: false, reason: 'Timer duration must be between 1 and 180 minutes.' };
    }
  }
  return { valid: true };
}

export function detectNaturalAiAction(input: string): ParsedAiAction | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const id = `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  // 1. Vyc Files & Search commands
  if (/\bfind\s+(?:my\s+)?(?:latest\s+)?pdf(?:\s+files?)?\b/i.test(trimmed)) {
    return {
      id,
      kind: 'open_files_filter',
      label: 'Find PDF Files in Vyc Files',
      description: 'Open Vyc Files filtered to PDF documents sorted by newest.',
      requiresConfirmation: false,
      payload: { toolId: 'phone-file-manager', fileCategory: 'pdf', fileSort: 'date' },
    };
  }
  if (/\bshow\s+(?:my\s+)?(?:downloaded\s+)?images?\b/i.test(trimmed)) {
    return {
      id,
      kind: 'open_files_filter',
      label: 'Show Downloaded Images in Vyc Files',
      description: 'Open Vyc Files filtered to Image files.',
      requiresConfirmation: false,
      payload: { toolId: 'phone-file-manager', fileCategory: 'images', fileSort: 'date' },
    };
  }
  if (/\bfind\s+large\s+files?\b/i.test(trimmed)) {
    return {
      id,
      kind: 'open_files_filter',
      label: 'Find Large Files in Vyc Files',
      description: 'Open Vyc Files sorted by largest file size.',
      requiresConfirmation: false,
      payload: { toolId: 'phone-file-manager', fileCategory: 'all', fileSort: 'size' },
    };
  }
  if (/\borganize\s+(?:my\s+)?(?:selected\s+)?documents?\b/i.test(trimmed)) {
    return {
      id,
      kind: 'open_files_filter',
      label: 'Organize Documents in Vyc Files',
      description: 'Review your documents in Vyc Files to move or group into folders.',
      requiresConfirmation: true,
      payload: { toolId: 'phone-file-manager', fileCategory: 'documents', fileSort: 'name' },
    };
  }
  const findFileMatch = trimmed.match(/\bfind\s+(?:a\s+)?(?:particular\s+)?file\s+(?:named\s+)?(.+)/i);
  if (findFileMatch?.[1]?.trim()) {
    const q = findFileMatch[1].trim();
    return {
      id,
      kind: 'open_files_filter',
      label: `Search Vyc Files for "${q}"`,
      description: `Open Vyc Files and search for "${q}".`,
      requiresConfirmation: false,
      payload: { toolId: 'phone-file-manager', fileCategory: 'all', searchQuery: q },
    };
  }

  // 2. AI Translation / PDF / Text tabs
  const translateIntoMatch = trimmed.match(
    /\btranslate\s+(?:this\s+)?(?:document|text|pdf)?\s*(?:into|to)\s+([a-z]+)\b/i
  );
  if (translateIntoMatch || /\btranslate\s+(?:this\s+)?(?:document|text|pdf)\b/i.test(trimmed)) {
    const rawLang = translateIntoMatch?.[1]?.toLowerCase() || '';
    const langCode = LANG_NAME_TO_CODE[rawLang] || undefined;
    return {
      id,
      kind: 'switch_ai_tab',
      label: rawLang ? `Translate to ${rawLang}` : 'Open AI Translator',
      description: 'Switch to the AI Translation workspace.',
      requiresConfirmation: false,
      payload: { aiTab: 'translate', targetLang: langCode },
    };
  }
  if (/\bsummarize\s+(?:this\s+)?pdf\b/i.test(trimmed)) {
    return {
      id,
      kind: 'switch_ai_tab',
      label: 'Open AI PDF Summarizer',
      description: 'Switch to AI PDF Analysis to upload and summarize your PDF.',
      requiresConfirmation: false,
      payload: { aiTab: 'pdf' },
    };
  }
  if (/\bsummarize\s+(?:this\s+)?(?:document|file|text)\b/i.test(trimmed)) {
    return {
      id,
      kind: 'switch_ai_tab',
      label: 'Open AI Text Summarizer',
      description: 'Switch to AI Text Analysis.',
      requiresConfirmation: false,
      payload: { aiTab: 'text' },
    };
  }

  // 3. Theme change command (requires confirmation)
  const themeMatch = trimmed.match(
    /\b(?:change|switch|set)\s+(?:the\s+)?(?:app(?:lication)?\s+)?theme\s+(?:to\s+)?(dark|light|ocean\s*mist|dusty\s*rose|amber(?:\s*spatial)?|spider-?man|iron-?man|monochrome|midnight(?:\s*crimson)?|aurora(?:\s*blue)?)\b/i
  );
  if (themeMatch) {
    const raw = themeMatch[1].toLowerCase().replace(/\s+/g, '-');
    if (raw === 'dark' || raw === 'light') {
      return {
        id,
        kind: 'change_theme',
        label: `Switch to ${raw === 'dark' ? 'Dark' : 'Light'} Mode`,
        description: `Change application appearance to ${raw} mode.`,
        requiresConfirmation: true,
        payload: { themeMode: raw },
      };
    }
    const normalized =
      raw === 'amber' ? 'amber-spatial' : raw === 'midnight' ? 'midnight-crimson' : raw === 'aurora' ? 'aurora-blue' : raw;
    if (isValidColorTheme(normalized)) {
      return {
        id,
        kind: 'change_theme',
        label: `Apply "${normalized}" Theme`,
        description: `Change application color theme to ${normalized}.`,
        requiresConfirmation: true,
        payload: { colorTheme: normalized },
      };
    }
  }

  // 4. Start timer command (requires confirmation)
  const timerMatch = trimmed.match(/\bstart\s+(?:a\s+)?(?:(\d+)\s*(?:min|minute|minutes|m)\s*)?timer\b/i);
  if (timerMatch) {
    const mins = Math.max(1, Math.min(180, Number(timerMatch[1] || 5)));
    return {
      id,
      kind: 'start_timer',
      label: `Start ${mins}-Minute Timer`,
      description: `Start a ${mins}-minute countdown timer with live notification.`,
      requiresConfirmation: true,
      payload: { timerMinutes: mins, toolId: 'countdown-timer' },
    };
  }

  // 5. Create reminder command (requires confirmation)
  const remMatch = trimmed.match(/(?:create\s+(?:a\s+)?reminder(?:\s+to)?|remind\s+me\s+to)\s+(.+)/i);
  if (remMatch?.[1]?.trim()) {
    const title = remMatch[1].trim();
    return {
      id,
      kind: 'create_reminder',
      label: `Create Reminder: "${title}"`,
      description: 'Save this reminder to your Productivity Tasks & Reminders.',
      requiresConfirmation: true,
      payload: { reminderTitle: title },
    };
  }

  // 6. Direct tool navigation
  for (const entry of TOOL_PHRASES) {
    if (entry.patterns.some((p) => p.test(trimmed))) {
      return {
        id,
        kind: 'open_tool',
        label: entry.label,
        description: `Launch ${entry.label.replace(/^Open\s+/, '')}.`,
        requiresConfirmation: false,
        payload: { toolId: entry.toolId },
      };
    }
  }

  return null;
}

export async function executeAiAction(action: ParsedAiAction): Promise<AiActionExecutionResult> {
  const check = validateAiAction(action);
  if (!check.valid) {
    return { ok: false, message: check.reason || 'Invalid action parameters.' };
  }
  try {
    switch (action.kind) {
      case 'open_tool':
        return {
          ok: true,
          message: `Opened ${action.label.replace(/^Open\s+/, '')}.`,
          openToolId: action.payload.toolId,
        };
      case 'open_files_filter':
        if (typeof window !== 'undefined') {
          localStorage.setItem(
            'vyc_files_nav_intent_v1',
            JSON.stringify({
              category: action.payload.fileCategory,
              sort: action.payload.fileSort,
              search: action.payload.searchQuery,
            })
          );
        }
        return {
          ok: true,
          message: action.label,
          openToolId: 'phone-file-manager',
          fileNavIntent: {
            category: action.payload.fileCategory,
            sort: action.payload.fileSort,
            search: action.payload.searchQuery,
          },
        };
      case 'switch_ai_tab':
        return {
          ok: true,
          message: `Switched to ${action.label}.`,
          aiTab: action.payload.aiTab || 'chat',
          targetLang: action.payload.targetLang,
        };
      case 'create_reminder': {
        const title = action.payload.reminderTitle!.trim();
        await productivityRepo.createTask({
          title,
          priority: 'high',
          dueAt: Date.now() + 3600_000,
        });
        return {
          ok: true,
          message: `Saved reminder "${title}" to your Tasks.`,
        };
      }
      case 'change_theme':
        return {
          ok: true,
          message: `Updated theme (${action.label}).`,
          themeUpdate: {
            theme: action.payload.themeMode,
            colorTheme: action.payload.colorTheme,
          },
        };
      case 'start_timer': {
        const mins = action.payload.timerMinutes || 5;
        const durationMs = mins * 60 * 1000;
        await startNativeBackgroundTimer({
          id: `ai-timer-${Date.now()}`,
          title: `${mins}m AI Timer`,
          toolId: 'countdown-timer',
          remainingMs: durationMs,
        });
        return {
          ok: true,
          message: `Started ${mins}-minute timer (running in background).`,
          openToolId: 'countdown-timer',
        };
      }
      default:
        return { ok: false, message: 'Unsupported action type.' };
    }
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Action execution failed.',
    };
  }
}
