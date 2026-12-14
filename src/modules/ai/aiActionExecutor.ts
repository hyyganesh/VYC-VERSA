import { ColorThemeId, ToolCategoryId, ToolDefinition } from '../../types/tool';
import { TOOL_CATEGORIES, TOOLS_REGISTRY } from '../../registry/toolsRegistry';
import { fileManagerPlatform } from '../../platform/fileManager';
import { productivityRepo } from '../productivity/productivityRepo';
import { startNativeBackgroundTimer } from '../../services/notifications';
import { downloadText } from '../../services/storage';
import { isValidColorTheme } from '../../services/colorThemes';

export type AiActionKind =
  | 'open_tool'
  | 'open_category'
  | 'open_files_filter'
  | 'open_settings'
  | 'go_back'
  | 'go_home'
  | 'list_tools'
  | 'create_note'
  | 'create_text_file'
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
    description: 'Open any of the 135+ registered Vyc Versa tools by toolId.',
    inputSchema: '{ toolId: string }',
    requiredPermissions: ['none'],
    requiresConfirmationByDefault: false,
  },
  {
    id: 'open_category',
    description: 'Navigate to a tool category in Explore (pdf, image, file, converters, etc.).',
    inputSchema: '{ categoryId: ToolCategoryId }',
    requiredPermissions: ['none'],
    requiresConfirmationByDefault: false,
  },
  {
    id: 'open_files_filter',
    description: 'Open dedicated Vyc Files filtered by category, sort order, or search query.',
    inputSchema: '{ fileCategory?: string; fileSort?: "name" | "date" | "size"; searchQuery?: string }',
    requiredPermissions: ['storage_read'],
    requiresConfirmationByDefault: false,
  },
  {
    id: 'open_settings',
    description: 'Open Vyc Versa Settings & Appearance.',
    inputSchema: '{}',
    requiredPermissions: ['none'],
    requiresConfirmationByDefault: false,
  },
  {
    id: 'go_back',
    description: 'Navigate back in the Vyc Versa navigation stack.',
    inputSchema: '{}',
    requiredPermissions: ['none'],
    requiresConfirmationByDefault: false,
  },
  {
    id: 'go_home',
    description: 'Navigate directly to the Vyc Versa Home dashboard.',
    inputSchema: '{}',
    requiredPermissions: ['none'],
    requiresConfirmationByDefault: false,
  },
  {
    id: 'list_tools',
    description: 'Query and display registered tools & categories from TOOLS_REGISTRY.',
    inputSchema: '{ searchQuery?: string }',
    requiredPermissions: ['none'],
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
    id: 'create_note',
    description: 'Create a note in local SQLite Smart Notes.',
    inputSchema: '{ noteTitle: string; noteContent?: string }',
    requiredPermissions: ['local_db_write'],
    requiresConfirmationByDefault: true,
  },
  {
    id: 'create_text_file',
    description: 'Create and save a real .txt file in Vyc Files / Downloads.',
    inputSchema: '{ fileName: string; fileContent: string }',
    requiredPermissions: ['storage_write'],
    requiresConfirmationByDefault: true,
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
    categoryId?: ToolCategoryId;
    reminderTitle?: string;
    noteTitle?: string;
    noteContent?: string;
    fileName?: string;
    fileContent?: string;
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
  openCategoryId?: ToolCategoryId;
  openFiles?: boolean;
  openSettings?: boolean;
  goBack?: boolean;
  goHome?: boolean;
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

const CATEGORY_PATTERNS: Array<{ pattern: RegExp; categoryId: ToolCategoryId; label: string }> = [
  { pattern: /\b(?:open|show)\s+(?:all\s+)?pdf\s+tools?\b/i, categoryId: 'pdf', label: 'PDF & Documents' },
  { pattern: /\b(?:open|show)\s+(?:all\s+)?image\s+tools?\b/i, categoryId: 'image', label: 'Image Tools' },
  { pattern: /\b(?:open|show)\s+(?:all\s+)?(?:document|file)\s+tools?\b/i, categoryId: 'file', label: 'File & Archive Tools' },
  { pattern: /\b(?:open|show)\s+(?:all\s+)?(?:converters|conversion\s+tools)\b/i, categoryId: 'converters', label: 'Converters' },
  { pattern: /\b(?:open|show)\s+(?:all\s+)?calculators\b/i, categoryId: 'calculators', label: 'Calculators' },
  { pattern: /\b(?:open|show)\s+(?:all\s+)?(?:qr|barcode)\s+tools?\b/i, categoryId: 'qr-barcode', label: 'QR & Barcode' },
];

/**
 * Dynamically matches a natural-language tool query against all 135+ tools in TOOLS_REGISTRY.
 */
export function resolveRegisteredTool(rawQuery: string): ToolDefinition | null {
  const cleaned = rawQuery
    .toLowerCase()
    .replace(/^(?:please\s+)?(?:open|launch|start|run|show)\s+(?:the\s+|my\s+)?/i, '')
    .replace(/[.!?]+$/, '')
    .trim();
  if (!cleaned) return null;

  // Common natural aliases
  if (cleaned === 'calculator' || cleaned === 'calc') {
    return TOOLS_REGISTRY.find((t) => t.id === 'standard-calculator') || null;
  }
  if (cleaned === 'timers' || cleaned === 'timer') {
    return TOOLS_REGISTRY.find((t) => t.id === 'countdown-timer') || null;
  }
  if (cleaned === 'notes' || cleaned === 'note') {
    return TOOLS_REGISTRY.find((t) => t.id === 'notes') || null;
  }
  if (cleaned === 'qr code generator' || cleaned === 'qr generator' || cleaned === 'qr') {
    return TOOLS_REGISTRY.find((t) => t.id === 'qr-code-generator') || null;
  }
  if (cleaned === 'unit converter') {
    return TOOLS_REGISTRY.find((t) => t.id === 'length-converter') || null;
  }
  if (cleaned === 'pdf to images' || cleaned === 'convert pdf to images' || cleaned === 'convert this pdf into images') {
    return TOOLS_REGISTRY.find((t) => t.id === 'pdf-to-images') || null;
  }
  if (cleaned === 'images to pdf' || cleaned === 'convert this document to pdf' || cleaned === 'convert images into pdf') {
    return TOOLS_REGISTRY.find((t) => t.id === 'images-to-pdf') || null;
  }

  // Exact ID or exact name match
  const exact = TOOLS_REGISTRY.find(
    (t) => t.id === cleaned || t.name.toLowerCase() === cleaned
  );
  if (exact) return exact;

  // Token overlap scoring across name, id, description, and keywords
  const tokens = cleaned.split(/\s+/).filter((w) => w.length >= 2);
  if (tokens.length === 0) return null;

  let best: { tool: ToolDefinition; score: number } | null = null;
  for (const tool of TOOLS_REGISTRY) {
    if (tool.id === 'vyc-ai-assistant') continue;
    const nameLower = tool.name.toLowerCase();
    const hay = `${tool.id} ${nameLower} ${tool.keywords.join(' ')} ${tool.description.toLowerCase()}`;
    let score = 0;
    if (nameLower.includes(cleaned)) score += 10;
    for (const tok of tokens) {
      if (nameLower.includes(tok)) score += 4;
      else if (tool.keywords.some((k) => k.toLowerCase().includes(tok))) score += 3;
      else if (hay.includes(tok)) score += 1;
    }
    if (score >= tokens.length * 2 && (!best || score > best.score)) {
      best = { tool, score };
    }
  }
  return best ? best.tool : null;
}

export function validateAiAction(action: ParsedAiAction): { valid: boolean; reason?: string } {
  if (!action || !action.kind) return { valid: false, reason: 'Missing action type.' };
  if (action.kind === 'open_tool' && !action.payload.toolId) {
    return { valid: false, reason: 'Missing tool identifier.' };
  }
  if (action.kind === 'create_reminder' && !action.payload.reminderTitle?.trim()) {
    return { valid: false, reason: 'Reminder title cannot be empty.' };
  }
  if (action.kind === 'create_note' && !action.payload.noteTitle?.trim()) {
    return { valid: false, reason: 'Note title cannot be empty.' };
  }
  if (action.kind === 'create_text_file' && !action.payload.fileName?.trim()) {
    return { valid: false, reason: 'File name cannot be empty.' };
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

  // 1. Navigation commands: Go back, Home, Settings
  if (/^(?:go\s+back|back|previous\s+screen)[.!?]*$/i.test(trimmed)) {
    return {
      id,
      kind: 'go_back',
      label: 'Go Back',
      description: 'Return to the previous Vyc Versa screen.',
      requiresConfirmation: false,
      payload: {},
    };
  }
  if (/^(?:(?:go|navigate)\s+(?:to\s+)?(?:the\s+)?home(?:\s+screen)?|home)[.!?]*$/i.test(trimmed)) {
    return {
      id,
      kind: 'go_home',
      label: 'Navigate to Home',
      description: 'Return to the main Vyc Versa dashboard.',
      requiresConfirmation: false,
      payload: {},
    };
  }
  if (/\bopen\s+(?:app\s+)?settings\b/i.test(trimmed)) {
    return {
      id,
      kind: 'open_settings',
      label: 'Open Settings',
      description: 'Open Vyc Versa Settings & Preferences.',
      requiresConfirmation: false,
      payload: {},
    };
  }

  // 2. Show or search available tools in registry
  if (/\b(?:show|list)\s+(?:my\s+|all\s+)?available\s+tools?\b/i.test(trimmed)) {
    return {
      id,
      kind: 'list_tools',
      label: 'List Registered Tools',
      description: 'Retrieve available tools and categories from the Tool Registry.',
      requiresConfirmation: false,
      payload: {},
    };
  }
  const searchToolsMatch = trimmed.match(/\bsearch\s+(?:available\s+)?tools?\s+(?:for\s+)?(.+)/i);
  if (searchToolsMatch?.[1]?.trim()) {
    return {
      id,
      kind: 'list_tools',
      label: `Search Tools: "${searchToolsMatch[1].trim()}"`,
      description: 'Search registered tools matching your query.',
      requiresConfirmation: false,
      payload: { searchQuery: searchToolsMatch[1].trim() },
    };
  }

  // 3. Dedicated Vyc Files & File Manager commands
  if (/\bopen\s+(?:the\s+)?(?:vyc\s+files|file\s+manager)\b/i.test(trimmed)) {
    return {
      id,
      kind: 'open_files_filter',
      label: 'Open Vyc Files',
      description: 'Open the dedicated Vyc Files manager.',
      requiresConfirmation: false,
      payload: { fileCategory: 'all' },
    };
  }
  if (/\bfind\s+(?:my\s+)?(?:latest\s+)?pdf(?:\s+files?)?\b/i.test(trimmed) || /\bopen\s+this\s+pdf\b/i.test(trimmed)) {
    return {
      id,
      kind: 'open_files_filter',
      label: 'Find PDF Files in Vyc Files',
      description: 'Open Vyc Files filtered to PDF documents sorted by newest.',
      requiresConfirmation: false,
      payload: { fileCategory: 'pdf', fileSort: 'date' },
    };
  }
  if (/\bshow\s+(?:my\s+)?recent\s+documents?\b/i.test(trimmed)) {
    return {
      id,
      kind: 'open_files_filter',
      label: 'Show Recent Documents in Vyc Files',
      description: 'Open Vyc Files filtered to Documents sorted by newest.',
      requiresConfirmation: false,
      payload: { fileCategory: 'documents', fileSort: 'date' },
    };
  }
  if (/\bshow\s+(?:my\s+)?(?:downloaded\s+)?images?\b/i.test(trimmed) || /\bfind\s+images\s+in\s+downloads\b/i.test(trimmed)) {
    return {
      id,
      kind: 'open_files_filter',
      label: 'Show Images in Vyc Files',
      description: 'Open Vyc Files filtered to Image files.',
      requiresConfirmation: false,
      payload: { fileCategory: 'images', fileSort: 'date' },
    };
  }
  if (/\bfind\s+large\s+files?\b/i.test(trimmed)) {
    return {
      id,
      kind: 'open_files_filter',
      label: 'Find Large Files in Vyc Files',
      description: 'Open Vyc Files sorted by largest file size.',
      requiresConfirmation: false,
      payload: { fileCategory: 'all', fileSort: 'size' },
    };
  }
  if (/\borganize\s+(?:my\s+)?(?:selected\s+)?documents?\b/i.test(trimmed)) {
    return {
      id,
      kind: 'open_files_filter',
      label: 'Organize Documents in Vyc Files',
      description: 'Review your documents in Vyc Files to organize them into folders.',
      requiresConfirmation: true,
      payload: { fileCategory: 'documents', fileSort: 'name' },
    };
  }
  const searchFileMatch = trimmed.match(/\b(?:find|search)\s+(?:for\s+)?(?:my\s+|a\s+|particular\s+)?(?:file\s+(?:named\s+)?|project\s+report)(.*)/i);
  if (searchFileMatch) {
    const q = (searchFileMatch[1] || (trimmed.toLowerCase().includes('project report') ? 'project report' : '')).trim();
    if (q) {
      return {
        id,
        kind: 'open_files_filter',
        label: `Search Vyc Files for "${q}"`,
        description: `Open Vyc Files and search for "${q}".`,
        requiresConfirmation: false,
        payload: { fileCategory: 'all', searchQuery: q },
      };
    }
  }

  // 4. Create Note / Create Text File (require confirmation)
  const noteMatch = trimmed.match(/\bcreate\s+(?:a\s+)?note(?:\s+(?:about|titled|called|to))?\s+(.+)/i);
  if (noteMatch?.[1]?.trim()) {
    const title = noteMatch[1].trim();
    return {
      id,
      kind: 'create_note',
      label: `Create Note: "${title}"`,
      description: 'Save a new note to Smart Notes.',
      requiresConfirmation: true,
      payload: { noteTitle: title, noteContent: title },
    };
  }
  const txtMatch = trimmed.match(/\bcreate\s+(?:a\s+)?text\s+file(?:\s+(?:named|called))?\s*(.*)/i);
  if (txtMatch) {
    const rawName = (txtMatch[1] || 'vyc-note.txt').trim();
    const safeName = rawName.endsWith('.txt') ? rawName : `${rawName.replace(/[^a-zA-Z0-9_-]+/g, '-') || 'vyc-note'}.txt`;
    return {
      id,
      kind: 'create_text_file',
      label: `Create Text File "${safeName}"`,
      description: `Create and save ${safeName} into Vyc Versa Files / Downloads.`,
      requiresConfirmation: true,
      payload: { fileName: safeName, fileContent: `Created by Vyc AI on ${new Date().toLocaleString()}\n` },
    };
  }

  // 5. Category shortcuts ("Open PDF tools", "Open image tools", etc.)
  for (const cat of CATEGORY_PATTERNS) {
    if (cat.pattern.test(trimmed)) {
      return {
        id,
        kind: 'open_category',
        label: `Open ${cat.label}`,
        description: `Browse ${cat.label} in Explore.`,
        requiresConfirmation: false,
        payload: { categoryId: cat.categoryId },
      };
    }
  }

  // 6. AI Translation / PDF / Text tabs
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
  if (/\bsummarize\s+(?:this\s+)?(?:selected\s+)?pdf\b/i.test(trimmed)) {
    return {
      id,
      kind: 'switch_ai_tab',
      label: 'Open AI PDF Summarizer',
      description: 'Switch to AI PDF Analysis to summarize your PDF.',
      requiresConfirmation: false,
      payload: { aiTab: 'pdf' },
    };
  }
  if (/\bsummarize\s+(?:this\s+)?(?:selected\s+)?(?:document|file|text)\b/i.test(trimmed)) {
    return {
      id,
      kind: 'switch_ai_tab',
      label: 'Open AI Text Summarizer',
      description: 'Switch to AI Text Analysis.',
      requiresConfirmation: false,
      payload: { aiTab: 'text' },
    };
  }

  // 7. Theme change command (requires confirmation)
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

  // 8. Start timer command (requires confirmation)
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

  // 9. Create reminder command (requires confirmation)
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

  // 10. Dynamic resolution across ALL 135+ tools in TOOLS_REGISTRY!
  if (/^(?:please\s+)?(?:open|launch|start|run|convert|find)\b/i.test(trimmed) || /^(?:calculator|notes|timers?)$/i.test(trimmed)) {
    const matched = resolveRegisteredTool(trimmed);
    if (matched) {
      return {
        id,
        kind: 'open_tool',
        label: `Open ${matched.name}`,
        description: matched.description,
        requiresConfirmation: false,
        payload: { toolId: matched.id },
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
      case 'open_category':
        return {
          ok: true,
          message: `Opened ${action.label.replace(/^Open\s+/, '')}.`,
          openCategoryId: action.payload.categoryId,
        };
      case 'open_settings':
        return { ok: true, message: 'Opened Settings.', openSettings: true };
      case 'go_back':
        return { ok: true, message: 'Navigated back.', goBack: true };
      case 'go_home':
        return { ok: true, message: 'Navigated to Home.', goHome: true };
      case 'list_tools': {
        const q = (action.payload.searchQuery || '').toLowerCase();
        if (q) {
          const matches = TOOLS_REGISTRY.filter(
            (t) =>
              t.name.toLowerCase().includes(q) ||
              t.id.includes(q) ||
              t.keywords.some((k) => k.toLowerCase().includes(q))
          ).slice(0, 12);
          return {
            ok: true,
            message: matches.length
              ? `Found ${matches.length} registered tool(s) for "${q}":\n${matches.map((m) => `• ${m.name}`).join('\n')}`
              : `No registered tools matched "${q}".`,
          };
        }
        const cats = TOOL_CATEGORIES.map((c) => `• ${c.name} (${c.count} tools)`).join('\n');
        return {
          ok: true,
          message: `Vyc Versa Tool Registry has ${TOOLS_REGISTRY.length} tools across ${TOOL_CATEGORIES.length} categories:\n${cats}`,
        };
      }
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
          openFiles: true,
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
      case 'create_note': {
        const title = action.payload.noteTitle!.trim();
        await productivityRepo.upsertNote({
          title,
          content: action.payload.noteContent || title,
        });
        return { ok: true, message: `Saved note "${title}" to Smart Notes.` };
      }
      case 'create_text_file': {
        const name = action.payload.fileName!.trim();
        const body = action.payload.fileContent || '';
        if (fileManagerPlatform.isNativeAndroid()) {
          const b64 = btoa(unescape(encodeURIComponent(body)));
          const saved = await fileManagerPlatform.saveAppFile('AI_Docs', name, b64);
          if (!saved.ok) {
            return { ok: false, message: `Failed to save ${name} to Vyc Versa Files.` };
          }
          return { ok: true, message: `Created "${name}" in Vyc Versa Files/AI_Docs.` };
        }
        downloadText(body, name);
        return { ok: true, message: `Created and downloaded "${name}".` };
      }
      case 'create_reminder': {
        const title = action.payload.reminderTitle!.trim();
        await productivityRepo.createTask({
          title,
          priority: 'high',
          dueAt: Date.now() + 3600_000,
        });
        return { ok: true, message: `Saved reminder "${title}" to your Tasks.` };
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
