import { ColorThemeId } from '../../types/tool';
import { productivityRepo } from '../productivity/productivityRepo';
import { startNativeBackgroundTimer } from '../../services/notifications';
import { isValidColorTheme } from '../../services/colorThemes';

export type AiActionKind =
  | 'open_tool'
  | 'create_reminder'
  | 'change_theme'
  | 'start_timer'
  | 'switch_ai_tab';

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
    aiTab?: 'chat' | 'text' | 'translate' | 'pdf';
    searchQuery?: string;
  };
}

export interface AiActionExecutionResult {
  ok: boolean;
  message: string;
  openToolId?: string;
  aiTab?: 'chat' | 'text' | 'translate' | 'pdf';
  themeUpdate?: { theme?: 'dark' | 'light'; colorTheme?: ColorThemeId };
}

const TOOL_PHRASES: Array<{ patterns: RegExp[]; toolId: string; label: string }> = [
  { patterns: [/\bopen\s+(?:the\s+)?calculator\b/i, /^calculator$/i], toolId: 'standard-calculator', label: 'Open Standard Calculator' },
  { patterns: [/\bscientific\s+calculator\b/i], toolId: 'scientific-calculator', label: 'Open Scientific Calculator' },
  { patterns: [/\b(?:convert|turn)\s+(?:this\s+)?pdf\s+(?:to|into)\s+images?\b/i, /\bpdf\s+to\s+images?\b/i], toolId: 'pdf-to-images', label: 'Open PDF to Images' },
  { patterns: [/\bopen\s+(?:the\s+)?file\s+manager\b/i, /\bfind\s+(?:a\s+)?(?:particular\s+)?file\b/i], toolId: 'phone-file-manager', label: 'Open Phone & App File Manager' },
  { patterns: [/\bopen\s+(?:the\s+)?(?:document\s+center|pdf\s+reader)\b/i], toolId: 'document-center', label: 'Open Document Center' },
  { patterns: [/\bopen\s+(?:the\s+)?notes?\b/i], toolId: 'notes', label: 'Open Smart Notes' },
  { patterns: [/\bopen\s+(?:the\s+)?(?:tasks?|to-?do)\b/i], toolId: 'todo-list', label: 'Open Task Manager' },
  { patterns: [/\bopen\s+(?:the\s+)?qr(?:\s+generator|\s+scanner)?\b/i], toolId: 'qr-generator', label: 'Open QR Generator' },
  { patterns: [/\bopen\s+(?:the\s+)?image\s+(?:cropper|resizer|compressor)\b/i], toolId: 'image-resizer', label: 'Open Image Resizer' },
  { patterns: [/\bopen\s+(?:the\s+)?(?:unit\s+)?converter\b/i], toolId: 'unit-converter', label: 'Open Unit Converter' },
  { patterns: [/\bopen\s+(?:the\s+)?pomodoro\b/i], toolId: 'pomodoro-timer', label: 'Open Pomodoro Focus' },
];

export function detectNaturalAiAction(input: string): ParsedAiAction | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const id = `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  // 1. Switch to AI Translation / PDF AI / Text AI tabs
  if (/\btranslate\s+(?:this\s+)?(?:document|text|pdf)\b/i.test(trimmed)) {
    return {
      id,
      kind: 'switch_ai_tab',
      label: 'Open AI Translator',
      description: 'Switch to the AI Translation workspace.',
      requiresConfirmation: false,
      payload: { aiTab: 'translate' },
    };
  }
  if (/\bsummarize\s+(?:this\s+)?(?:document|pdf)\b/i.test(trimmed)) {
    return {
      id,
      kind: 'switch_ai_tab',
      label: 'Open AI Document Analysis',
      description: 'Switch to the AI Text/PDF Summarizer.',
      requiresConfirmation: false,
      payload: { aiTab: 'text' },
    };
  }

  // 2. Theme change command (requires confirmation)
  const themeMatch = trimmed.match(
    /\b(?:change|switch|set)\s+(?:app(?:lication)?\s+)?theme\s+(?:to\s+)?(dark|light|ocean\s*mist|dusty\s*rose|amber(?:\s*spatial)?|spider-?man|iron-?man|monochrome|midnight(?:\s*crimson)?|aurora(?:\s*blue)?)\b/i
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

  // 3. Start timer command (requires confirmation)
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

  // 4. Create reminder command (requires confirmation)
  const remMatch = trimmed.match(/(?:create\s+(?:a\s+)?reminder(?:\s+to)?|remind\s+me\s+to)\s+(.+)/i);
  if (remMatch && remMatch[1]?.trim()) {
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

  // 5. Direct tool navigation (non-destructive)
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
  try {
    switch (action.kind) {
      case 'open_tool': {
        if (!action.payload.toolId) {
          return { ok: false, message: 'No target tool ID specified.' };
        }
        return {
          ok: true,
          message: `Opened ${action.label.replace(/^Open\s+/, '')}.`,
          openToolId: action.payload.toolId,
        };
      }
      case 'switch_ai_tab': {
        return {
          ok: true,
          message: `Switched to ${action.label}.`,
          aiTab: action.payload.aiTab || 'chat',
        };
      }
      case 'create_reminder': {
        const title = action.payload.reminderTitle?.trim();
        if (!title) return { ok: false, message: 'Reminder title cannot be empty.' };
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
      case 'change_theme': {
        return {
          ok: true,
          message: `Updated theme (${action.label}).`,
          themeUpdate: {
            theme: action.payload.themeMode,
            colorTheme: action.payload.colorTheme,
          },
        };
      }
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
