import { dbClient } from '../../database/dbClient';
import { getAiChatApiUrl } from './aiService';

export interface TranslationLanguage {
  code: string;
  name: string;
}

export const SUPPORTED_LANGUAGES: TranslationLanguage[] = [
  { code: 'auto', name: 'Auto-Detect' },
  { code: 'en', name: 'English' },
  { code: 'hi', name: 'Hindi (हिन्दी)' },
  { code: 'te', name: 'Telugu (తెలుగు)' },
  { code: 'es', name: 'Spanish (Español)' },
  { code: 'fr', name: 'French (Français)' },
  { code: 'de', name: 'German (Deutsch)' },
  { code: 'pt', name: 'Portuguese (Português)' },
  { code: 'ar', name: 'Arabic (العربية)' },
  { code: 'ja', name: 'Japanese (日本語)' },
  { code: 'zh', name: 'Chinese (中文)' },
];

export interface TranslationHistoryItem {
  id: string;
  sourceLang: string;
  targetLang: string;
  sourceText: string;
  translatedText: string;
  offlineUsed: boolean;
  createdAt: number;
}

const HISTORY_KEY = 'ai_translation_history_v1';

export function detectLanguageOffline(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return 'en';
  if (/[\u0900-\u097F]/.test(trimmed)) return 'hi';
  if (/[\u0C00-\u0C7F]/.test(trimmed)) return 'te';
  if (/[\u0600-\u06FF]/.test(trimmed)) return 'ar';
  if (/[\u3040-\u30FF]/.test(trimmed)) return 'ja';
  if (/[\u4E00-\u9FFF]/.test(trimmed)) return 'zh';

  const lower = ` ${trimmed.toLowerCase()} `;
  if (/\b(el|la|los|que|por|para|con|hola|gracias)\b/.test(lower)) return 'es';
  if (/\b(le|la|les|pour|avec|bonjour|merci|est)\b/.test(lower)) return 'fr';
  if (/\b(der|die|das|und|ist|mit|danke|hallo)\b/.test(lower)) return 'de';
  if (/\b(não|para|com|obrigado|olá|você)\b/.test(lower)) return 'pt';
  return 'en';
}

export async function listTranslationHistory(): Promise<TranslationHistoryItem[]> {
  if (!dbClient.getStatus().initialized) return [];
  const rows = await dbClient.query<{ value_json: string }>(
    'SELECT value_json FROM settings WHERE key = ?;',
    [HISTORY_KEY]
  );
  if (!rows.length) return [];
  try {
    const parsed = JSON.parse(rows[0].value_json);
    return Array.isArray(parsed) ? (parsed as TranslationHistoryItem[]) : [];
  } catch {
    return [];
  }
}

async function saveTranslationHistoryItem(item: TranslationHistoryItem): Promise<void> {
  if (!dbClient.getStatus().initialized) return;
  const existing = await listTranslationHistory();
  const next = [item, ...existing].slice(0, 20);
  await dbClient.run('INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?);', [
    HISTORY_KEY,
    JSON.stringify(next),
    Date.now(),
  ]);
}

export async function translateText(input: {
  text: string;
  sourceLang: string;
  targetLang: string;
  isOnline: boolean;
}): Promise<{
  ok: boolean;
  detectedLang: string;
  translatedText?: string;
  error?: string;
  offlineUsed: boolean;
}> {
  const clean = input.text.trim();
  if (!clean) {
    return { ok: false, detectedLang: 'en', error: 'Enter text to translate.', offlineUsed: true };
  }

  const detectedLang = input.sourceLang === 'auto' ? detectLanguageOffline(clean) : input.sourceLang;
  if (detectedLang === input.targetLang) {
    return {
      ok: true,
      detectedLang,
      translatedText: clean,
      offlineUsed: true,
    };
  }

  if (!input.isOnline) {
    return {
      ok: false,
      detectedLang,
      offlineUsed: true,
      error:
        'No offline neural translation pack is installed for this language pair. Connect to the internet to translate via Cloud AI.',
    };
  }

  const targetName = SUPPORTED_LANGUAGES.find((l) => l.code === input.targetLang)?.name || input.targetLang;
  const sourceName = SUPPORTED_LANGUAGES.find((l) => l.code === detectedLang)?.name || detectedLang;

  try {
    const res = await fetch(getAiChatApiUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: `Translate the following text from ${sourceName} to ${targetName}. Preserve paragraph breaks cleanly and return ONLY the translated text without commentary:\n\n${clean.slice(0, 3500)}`,
      }),
    });
    const json = (await res.json().catch(() => null)) as { reply?: string; error?: string } | null;
    if (!res.ok || !json?.reply) {
      return {
        ok: false,
        detectedLang,
        offlineUsed: false,
        error: json?.error || `Translation service unavailable (HTTP ${res.status}).`,
      };
    }

    await saveTranslationHistoryItem({
      id: `tr-${Date.now()}`,
      sourceLang: detectedLang,
      targetLang: input.targetLang,
      sourceText: clean.slice(0, 300),
      translatedText: json.reply.slice(0, 600),
      offlineUsed: false,
      createdAt: Date.now(),
    });

    return {
      ok: true,
      detectedLang,
      translatedText: json.reply.trim(),
      offlineUsed: false,
    };
  } catch {
    return {
      ok: false,
      detectedLang,
      offlineUsed: false,
      error: 'Unable to reach translation endpoint. Check your connection and retry.',
    };
  }
}
