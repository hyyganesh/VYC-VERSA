import { Capacitor } from '@capacitor/core';
import { dbClient } from '../../database/dbClient';
import { PUBLIC_BACKEND_BASE_URL } from '../../services/appInfo';
import { productivityRepo } from '../productivity/productivityRepo';
import {
  AiActionProposal,
  AiConversationRecord,
  AiMemoryItem,
  AiMessageRecord,
  AiProviderMode,
} from './aiTypes';
import { runOfflineAiPrompt } from './offlineAiEngine';

interface RawConvRow {
  id: string;
  title: string;
  provider: string;
  model: string;
  pinned: number;
  created_at: number;
  updated_at: number;
}

interface RawMsgRow {
  id: string;
  conversation_id: string;
  role: 'system' | 'user' | 'assistant';
  content: string;
  action_json: string | null;
  offline_used: number;
  created_at: number;
}

const MEMORY_SETTINGS_KEY = 'ai_user_memory_v1';
const MODE_SETTINGS_KEY = 'ai_provider_mode_v1';

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getAiChatApiUrl(): string {
  if (Capacitor.isNativePlatform()) {
    return `${PUBLIC_BACKEND_BASE_URL}/api/v1/ai/chat`;
  }
  return '/api/v1/ai/chat';
}

export const aiService = {
  async getProviderMode(): Promise<AiProviderMode> {
    if (dbClient.getStatus().initialized) {
      const rows = await dbClient.query<{ value_json: string }>(
        'SELECT value_json FROM settings WHERE key = ?;',
        [MODE_SETTINGS_KEY]
      );
      if (rows.length > 0) {
        try {
          const parsed = JSON.parse(rows[0].value_json);
          if (parsed === 'hybrid' || parsed === 'offline' || parsed === 'cloud') return parsed;
        } catch {
          // fallback
        }
      }
    }
    return 'hybrid';
  },

  async setProviderMode(mode: AiProviderMode): Promise<void> {
    if (dbClient.getStatus().initialized) {
      await dbClient.run('INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?);', [
        MODE_SETTINGS_KEY,
        JSON.stringify(mode),
        Date.now(),
      ]);
    }
  },

  async listMemory(): Promise<AiMemoryItem[]> {
    if (!dbClient.getStatus().initialized) return [];
    const rows = await dbClient.query<{ value_json: string }>(
      'SELECT value_json FROM settings WHERE key = ?;',
      [MEMORY_SETTINGS_KEY]
    );
    if (!rows.length) return [];
    try {
      const parsed = JSON.parse(rows[0].value_json);
      return Array.isArray(parsed) ? (parsed as AiMemoryItem[]) : [];
    } catch {
      return [];
    }
  },

  async addMemory(fact: string): Promise<AiMemoryItem[]> {
    const clean = fact.trim();
    if (!clean) return this.listMemory();
    const existing = await this.listMemory();
    const next: AiMemoryItem[] = [{ id: makeId('mem'), fact: clean, createdAt: Date.now() }, ...existing].slice(0, 30);
    if (dbClient.getStatus().initialized) {
      await dbClient.run('INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?);', [
        MEMORY_SETTINGS_KEY,
        JSON.stringify(next),
        Date.now(),
      ]);
    }
    return next;
  },

  async removeMemory(id: string): Promise<AiMemoryItem[]> {
    const next = (await this.listMemory()).filter((m) => m.id !== id);
    if (dbClient.getStatus().initialized) {
      await dbClient.run('INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?);', [
        MEMORY_SETTINGS_KEY,
        JSON.stringify(next),
        Date.now(),
      ]);
    }
    return next;
  },

  async clearMemory(): Promise<void> {
    if (dbClient.getStatus().initialized) {
      await dbClient.run('INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, ?);', [
        MEMORY_SETTINGS_KEY,
        '[]',
        Date.now(),
      ]);
    }
  },

  async listConversations(): Promise<AiConversationRecord[]> {
    if (!dbClient.getStatus().initialized) return [];
    const rows = await dbClient.query<RawConvRow>(
      'SELECT * FROM ai_conversations WHERE deleted_at IS NULL ORDER BY updated_at DESC LIMIT 30;'
    );
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      provider: r.provider,
      model: r.model,
      pinned: Boolean(r.pinned),
      createdAt: Number(r.created_at),
      updatedAt: Number(r.updated_at),
    }));
  },

  async createConversation(title = 'New Conversation', provider = 'hybrid'): Promise<AiConversationRecord> {
    const now = Date.now();
    const conv: AiConversationRecord = {
      id: makeId('conv'),
      title: title.slice(0, 60),
      provider,
      model: provider === 'offline' ? 'vyc-local-rules' : 'hybrid-auto',
      pinned: false,
      createdAt: now,
      updatedAt: now,
    };
    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        `INSERT INTO ai_conversations (id, title, provider, model, pinned, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, 0, ?, ?, NULL);`,
        [conv.id, conv.title, conv.provider, conv.model, now, now]
      );
    }
    return conv;
  },

  async listMessages(conversationId: string): Promise<AiMessageRecord[]> {
    if (!dbClient.getStatus().initialized) return [];
    const rows = await dbClient.query<RawMsgRow>(
      'SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC;',
      [conversationId]
    );
    return rows.map((r) => {
      let action: AiActionProposal | null = null;
      if (r.action_json) {
        try {
          action = JSON.parse(r.action_json) as AiActionProposal;
        } catch {
          action = null;
        }
      }
      return {
        id: r.id,
        conversationId: r.conversation_id,
        role: r.role,
        content: r.content,
        action,
        offlineUsed: Boolean(r.offline_used),
        createdAt: Number(r.created_at),
      };
    });
  },

  async appendMessage(input: {
    conversationId: string;
    role: 'user' | 'assistant';
    content: string;
    action?: AiActionProposal | null;
    offlineUsed: boolean;
  }): Promise<AiMessageRecord> {
    const now = Date.now();
    const msg: AiMessageRecord = {
      id: makeId('msg'),
      conversationId: input.conversationId,
      role: input.role,
      content: input.content,
      action: input.action ?? null,
      offlineUsed: input.offlineUsed,
      createdAt: now,
    };
    if (dbClient.getStatus().initialized) {
      await dbClient.run(
        `INSERT INTO ai_messages (id, conversation_id, role, content, action_json, offline_used, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?);`,
        [
          msg.id,
          msg.conversationId,
          msg.role,
          msg.content,
          msg.action ? JSON.stringify(msg.action) : null,
          msg.offlineUsed ? 1 : 0,
          now,
        ]
      );
      await dbClient.run('UPDATE ai_conversations SET updated_at = ? WHERE id = ?;', [
        now,
        msg.conversationId,
      ]);
    }
    return msg;
  },

  async sendPrompt(input: {
    conversationId: string;
    prompt: string;
    mode: AiProviderMode;
    isOnline: boolean;
    signal?: AbortSignal;
  }): Promise<{ userMessage: AiMessageRecord; assistantMessage: AiMessageRecord }> {
    const userMessage = await this.appendMessage({
      conversationId: input.conversationId,
      role: 'user',
      content: input.prompt.trim(),
      offlineUsed: input.mode === 'offline' || !input.isOnline,
    });

    // Always try deterministic offline intent engine first for local workspace commands
    const offlineResult = await runOfflineAiPrompt(input.prompt);
    const shouldTryCloud =
      (input.mode === 'cloud' || (input.mode === 'hybrid' && offlineResult.action === null)) &&
      input.isOnline;

    if (shouldTryCloud && typeof fetch === 'function') {
      try {
        const memory = await this.listMemory();
        const res = await fetch(getAiChatApiUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: input.signal,
          body: JSON.stringify({
            prompt: input.prompt.trim(),
            memory: memory.map((m) => m.fact),
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { reply?: string };
          if (json.reply) {
            const assistantMessage = await this.appendMessage({
              conversationId: input.conversationId,
              role: 'assistant',
              content: json.reply,
              action: null,
              offlineUsed: false,
            });
            return { userMessage, assistantMessage };
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          throw err;
        }
        if (input.mode === 'cloud') {
          const assistantMessage = await this.appendMessage({
            conversationId: input.conversationId,
            role: 'assistant',
            content: 'Cloud AI service is currently unavailable. Switch to Hybrid or Offline mode to continue locally.',
            action: null,
            offlineUsed: true,
          });
          return { userMessage, assistantMessage };
        }
      }
    }

    const assistantMessage = await this.appendMessage({
      conversationId: input.conversationId,
      role: 'assistant',
      content: offlineResult.reply,
      action: offlineResult.action,
      offlineUsed: true,
    });
    return { userMessage, assistantMessage };
  },

  async executeProposedAction(
    messageId: string,
    proposal: AiActionProposal
  ): Promise<{ ok: boolean; statusText: string; openToolId?: string }> {
    if (proposal.status !== 'pending') {
      return { ok: false, statusText: `Action already ${proposal.status}.` };
    }
    const p = proposal.payload;
    let statusText = 'Completed.';
    let openToolId: string | undefined;

    if (p.type === 'create_reminder') {
      await productivityRepo.createReminder({
        title: p.title,
        triggerAt: p.triggerAt,
        recurrenceRule: p.recurrenceRule || 'none',
      });
      statusText = `Reminder scheduled for ${new Date(p.triggerAt).toLocaleString()}.`;
    } else if (p.type === 'create_task') {
      await productivityRepo.createTask({
        title: p.title,
        priority: p.priority,
        dueAt: p.dueAt ?? null,
      });
      statusText = `Task "${p.title}" added to Task Manager.`;
    } else if (p.type === 'create_note') {
      await productivityRepo.upsertNote({
        title: p.title,
        content: p.content,
      });
      statusText = `Note "${p.title}" saved to Smart Notes.`;
    } else if (p.type === 'open_tool') {
      openToolId = p.toolId;
      statusText = `Opening ${p.toolName}...`;
    }

    const updatedProposal: AiActionProposal = { ...proposal, status: 'confirmed' };
    if (dbClient.getStatus().initialized) {
      await dbClient.run('UPDATE ai_messages SET action_json = ? WHERE id = ?;', [
        JSON.stringify(updatedProposal),
        messageId,
      ]);
    }
    return { ok: true, statusText, openToolId };
  },
};
