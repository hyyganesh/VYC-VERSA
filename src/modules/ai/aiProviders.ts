import { secureStorage } from '../../platform/secureStorage';
import { getAiChatApiUrl } from './aiService';
import { runOfflineAiPrompt } from './offlineAiEngine';

export type AiProviderId =
  | 'vyc-hybrid'
  | 'openai'
  | 'gemini'
  | 'groq'
  | 'openrouter'
  | 'anthropic'
  | 'custom-openai';

export type ByokProviderId = Exclude<AiProviderId, 'vyc-hybrid'>;

export interface AiProviderSettings {
  provider: AiProviderId;
  model: string;
  customBaseUrl?: string;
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
  groq: [
    { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B (Ultra-Fast)' },
    { id: 'llama-3.1-8b-instant', label: 'Llama 3.1 8B Instant' },
  ],
  openrouter: [
    { id: 'openai/gpt-4o-mini', label: 'OpenRouter · GPT-4o Mini' },
    { id: 'google/gemini-2.0-flash-001', label: 'OpenRouter · Gemini 2.0 Flash' },
    { id: 'anthropic/claude-3.5-sonnet', label: 'OpenRouter · Claude 3.5 Sonnet' },
  ],
  anthropic: [
    { id: 'claude-3-5-sonnet-latest', label: 'Claude 3.5 Sonnet' },
    { id: 'claude-3-5-haiku-latest', label: 'Claude 3.5 Haiku' },
  ],
  'custom-openai': [
    { id: 'gpt-4o-mini', label: 'Custom OpenAI-Compatible Model' },
  ],
};

const CONFIG_KEY = 'vyc_ai_provider_settings_v1';
const KEY_PREFIX = 'vyc_ai_key_';

const DEFAULT_SETTINGS: AiProviderSettings = {
  provider: 'vyc-hybrid',
  model: 'vyc-hybrid-auto',
  customBaseUrl: 'https://api.openai.com/v1',
  responseLanguage: 'en-US',
  speechSpeed: 1.0,
  voiceName: '',
};

export function detectProviderFromApiKey(apiKey: string): ByokProviderId {
  const k = apiKey.trim();
  if (k.startsWith('AIza')) return 'gemini';
  if (k.startsWith('gsk_')) return 'groq';
  if (k.startsWith('sk-or-')) return 'openrouter';
  if (k.startsWith('sk-ant-')) return 'anthropic';
  if (k.startsWith('sk-')) return 'openai';
  return 'custom-openai';
}

function getBaseUrlForOpenAiCompat(provider: ByokProviderId, customBaseUrl?: string): string {
  if (provider === 'groq') return 'https://api.groq.com/openai/v1';
  if (provider === 'openrouter') return 'https://openrouter.ai/api/v1';
  if (provider === 'custom-openai') {
    const cleaned = (customBaseUrl || 'https://api.openai.com/v1').trim().replace(/\/+$/, '');
    return cleaned || 'https://api.openai.com/v1';
  }
  return 'https://api.openai.com/v1';
}

export const AIProviderManager = {
  async getSettings(): Promise<AiProviderSettings> {
    const raw = await secureStorage.getItem(CONFIG_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    try {
      const parsed = JSON.parse(raw) as Partial<AiProviderSettings>;
      return { ...DEFAULT_SETTINGS, ...parsed };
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

  async getApiKey(provider: ByokProviderId): Promise<string> {
    return (await secureStorage.getItem(`${KEY_PREFIX}${provider}_v1`)) || '';
  },

  async setApiKey(provider: ByokProviderId, apiKey: string): Promise<void> {
    const storageKey = `${KEY_PREFIX}${provider}_v1`;
    const cleaned = apiKey.trim();
    if (!cleaned) {
      await secureStorage.removeItem(storageKey);
      return;
    }
    await secureStorage.setItem(storageKey, cleaned);
  },

  async removeApiKey(provider: ByokProviderId): Promise<void> {
    await secureStorage.removeItem(`${KEY_PREFIX}${provider}_v1`);
  },

  async validateApiKey(
    provider: ByokProviderId,
    apiKey: string,
    customBaseUrl?: string
  ): Promise<{ ok: boolean; error?: string }> {
    const key = apiKey.trim();
    if (!key) return { ok: false, error: 'API key cannot be empty.' };
    try {
      if (provider === 'gemini') {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
          { method: 'GET' }
        );
        return res.ok ? { ok: true } : { ok: false, error: `Gemini rejected key (HTTP ${res.status}).` };
      }

      if (provider === 'anthropic') {
        const res = await fetch('https://api.anthropic.com/v1/models', {
          method: 'GET',
          headers: {
            'x-api-key': key,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
          },
        });
        return res.ok ? { ok: true } : { ok: false, error: `Anthropic rejected key (HTTP ${res.status}).` };
      }

      const base = getBaseUrlForOpenAiCompat(provider, customBaseUrl);
      const res = await fetch(`${base}/models`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${key}` },
      });
      if (res.ok) return { ok: true };
      return { ok: false, error: `Provider rejected key (HTTP ${res.status}).` };
    } catch {
      return { ok: false, error: 'Network error while validating API key.' };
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
    throw new Error(`${settings.provider} requires an internet connection. Switch to Vyc Hybrid for offline mode.`);
  }

  const key = await AIProviderManager.getApiKey(settings.provider);
  if (!key) {
    throw new Error(`No API key configured for ${settings.provider}. Open AI Settings to paste your key.`);
  }

  if (settings.provider === 'gemini') {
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
        try {
          const parsed = JSON.parse(trimmed.slice(5).trim()) as {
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

  if (settings.provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: settings.model || 'claude-3-5-sonnet-latest',
        max_tokens: 1024,
        stream: true,
        system: `You are Vyc AI Live inside Vyc Versa. Respond naturally and concisely in ${settings.responseLanguage || 'en-US'}.`,
        messages: turns
          .filter((t) => t.role !== 'system')
          .slice(-12)
          .map((t) => ({ role: t.role, content: t.content })),
      }),
      signal,
    });
    if (!res.ok || !res.body) {
      throw new Error(`Anthropic request failed (HTTP ${res.status}).`);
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
        try {
          const parsed = JSON.parse(trimmed.slice(5).trim()) as {
            type?: string;
            delta?: { type?: string; text?: string };
          };
          if (parsed.type === 'content_block_delta' && parsed.delta?.text) {
            full += parsed.delta.text;
            onToken(full);
          }
        } catch {
          // ignore partial SSE
        }
      }
    }
    return { text: full || 'No response received.', offlineUsed: false };
  }

  // OpenAI, Groq, OpenRouter, or Custom OpenAI-compatible SSE streaming
  const baseUrl = getBaseUrlForOpenAiCompat(settings.provider, settings.customBaseUrl);
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: settings.model || AI_PROVIDER_MODELS[settings.provider][0].id,
      stream: true,
      messages: [
        {
          role: 'system',
          content: `You are Vyc AI Live inside Vyc Versa. Respond naturally and concisely in language code ${settings.responseLanguage || 'en-US'}.`,
        },
        ...turns.slice(-12),
      ],
    }),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`Provider request failed (HTTP ${res.status}). Check your API key, model, or base URL.`);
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
