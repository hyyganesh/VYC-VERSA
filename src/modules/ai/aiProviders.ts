import { secureStorage } from '../../platform/secureStorage';
import { getAiChatApiUrl } from './aiService';
import { runOfflineAiPrompt } from './offlineAiEngine';

export type AiProviderId = 'vyc-hybrid' | 'openai' | 'gemini';

export interface AiProviderSettings {
  provider: AiProviderId;
  model: string;
  responseLanguage: string;
  speechSpeed: number;
  voiceName: string;
}

export const AI_PROVIDER_MODELS: Record<AiProviderId, Array<{ id: string; label: string }>> = {
  'vyc-hybrid': [
    { id: 'vyc-hybrid-auto', label: 'Vyc Hybrid (Cloud + Offline Engine)' },
    { id: 'vyc-offline-local', label: 'Offline Deterministic Engine Only' },
  ],
  openai: [
    { id: 'gpt-4o-mini', label: 'GPT-4o Mini (Fast Streaming)' },
    { id: 'gpt-4o', label: 'GPT-4o (Flagship)' },
    { id: 'gpt-4.1-mini', label: 'GPT-4.1 Mini' },
  ],
  gemini: [
    { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
    { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
    { id: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro' },
  ],
};

const CONFIG_KEY = 'vyc_ai_provider_settings_v1';
const OPENAI_KEY_STORAGE = 'vyc_ai_key_openai_v1';
const GEMINI_KEY_STORAGE = 'vyc_ai_key_gemini_v1';

const DEFAULT_SETTINGS: AiProviderSettings = {
  provider: 'vyc-hybrid',
  model: 'vyc-hybrid-auto',
  responseLanguage: 'en-US',
  speechSpeed: 1.0,
  voiceName: '',
};

export const AIProviderManager = {
  async getSettings(): Promise<AiProviderSettings> {
    const raw = await secureStorage.getItem(CONFIG_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    try {
      const parsed = JSON.parse(raw) as Partial<AiProviderSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  },

  async saveSettings(next: Partial<AiProviderSettings>): Promise<AiProviderSettings> {
    const current = await this.getSettings();
    const merged: AiProviderSettings = { ...current, ...next };
    await secureStorage.setItem(CONFIG_KEY, JSON.stringify(merged));
    return merged;
  },

  async getApiKey(provider: 'openai' | 'gemini'): Promise<string> {
    const k = provider === 'openai' ? OPENAI_KEY_STORAGE : GEMINI_KEY_STORAGE;
    return (await secureStorage.getItem(k)) || '';
  },

  async setApiKey(provider: 'openai' | 'gemini', apiKey: string): Promise<void> {
    const k = provider === 'openai' ? OPENAI_KEY_STORAGE : GEMINI_KEY_STORAGE;
    const cleaned = apiKey.trim();
    if (!cleaned) {
      await secureStorage.removeItem(k);
      return;
    }
    await secureStorage.setItem(k, cleaned);
  },

  async removeApiKey(provider: 'openai' | 'gemini'): Promise<void> {
    const k = provider === 'openai' ? OPENAI_KEY_STORAGE : GEMINI_KEY_STORAGE;
    await secureStorage.removeItem(k);
  },

  async validateApiKey(provider: 'openai' | 'gemini', apiKey: string): Promise<{ ok: boolean; error?: string }> {
    const key = apiKey.trim();
    if (!key) return { ok: false, error: 'API key cannot be empty.' };
    try {
      if (provider === 'openai') {
        const res = await fetch('https://api.openai.com/v1/models', {
          method: 'GET',
          headers: { Authorization: `Bearer ${key}` },
        });
        if (!res.ok) {
          return { ok: false, error: `OpenAI rejected key (HTTP ${res.status}).` };
        }
        return { ok: true };
      }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
        { method: 'GET' }
      );
      if (!res.ok) {
        return { ok: false, error: `Gemini rejected key (HTTP ${res.status}).` };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while validating API key. Check your internet connection.' };
    }
  },
};

export interface StreamTurn {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export async function streamProviderResponse(opts: {
  turns: StreamTurn[];
  settings: AiProviderSettings;
  isOnline: boolean;
  signal?: AbortSignal;
  onToken: (partialFullText: string) => void;
}): Promise<{ text: string; offlineUsed: boolean }> {
  const { turns, settings, isOnline, signal, onToken } = opts;
  const lastUser = [...turns].reverse().find((t) => t.role === 'user')?.content || '';

  if (settings.provider === 'vyc-hybrid') {
    if (settings.model === 'vyc-offline-local' || !isOnline) {
      const offline = await runOfflineAiPrompt(lastUser);
      onToken(offline.reply);
      return { text: offline.reply, offlineUsed: true };
    }
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), 18000);
    const onOuterAbort = () => controller.abort();
    signal?.addEventListener('abort', onOuterAbort);
    try {
      const res = await fetch(getAiChatApiUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: lastUser, history: turns.slice(-8) }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const offline = await runOfflineAiPrompt(lastUser);
        onToken(offline.reply);
        return { text: offline.reply, offlineUsed: true };
      }
      const data = (await res.json()) as { reply?: string };
      const text = data.reply || (await runOfflineAiPrompt(lastUser)).reply;
      onToken(text);
      return { text, offlineUsed: false };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError' && signal?.aborted) {
        throw err;
      }
      const offline = await runOfflineAiPrompt(lastUser);
      onToken(offline.reply);
      return { text: offline.reply, offlineUsed: true };
    } finally {
      clearTimeout(timerId);
      signal?.removeEventListener('abort', onOuterAbort);
    }
  }

  if (!isOnline) {
    throw new Error(`${settings.provider === 'openai' ? 'OpenAI' : 'Gemini'} requires an internet connection. Switch to Vyc Hybrid for offline mode.`);
  }

  const key = await AIProviderManager.getApiKey(settings.provider);
  if (!key) {
    throw new Error(`No ${settings.provider === 'openai' ? 'OpenAI' : 'Gemini'} API key configured. Open AI Settings to add your key.`);
  }

  if (settings.provider === 'openai') {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: settings.model || 'gpt-4o-mini',
        stream: true,
        messages: [
          {
            role: 'system',
            content: `You are Vyc AI Live inside Vyc Versa. Respond concisely and helpfully in language code ${settings.responseLanguage || 'en-US'}.`,
          },
          ...turns.slice(-12),
        ],
      }),
      signal,
    });

    if (!res.ok || !res.body) {
      throw new Error(`OpenAI request failed (HTTP ${res.status}). Check your API key or quota.`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let full = '';
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string } }>;
          };
          const delta = parsed.choices?.[0]?.delta?.content || '';
          if (delta) {
            full += delta;
            onToken(full);
          }
        } catch {
          // ignore malformed SSE chunk
        }
      }
    }
    return { text: full || 'No response received.', offlineUsed: false };
  }

  // Gemini Adapter (SSE streamGenerateContent)
  const geminiModel = settings.model || 'gemini-2.0-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`;
  const contents = turns
    .filter((t) => t.role !== 'system')
    .slice(-12)
    .map((t) => ({
      role: t.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: t.content }],
    }));

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: `You are Vyc AI Live inside Vyc Versa. Respond naturally and concisely in ${settings.responseLanguage || 'en-US'}.` }],
      },
      contents,
    }),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`Gemini request failed (HTTP ${res.status}). Check your API key or model.`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let full = '';
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      try {
        const parsed = JSON.parse(payload) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const delta = parsed.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (delta) {
          full += delta;
          onToken(full);
        }
      } catch {
        // ignore partial SSE JSON
      }
    }
  }
  return { text: full || 'No response received.', offlineUsed: false };
}
