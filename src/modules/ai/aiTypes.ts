export type AiProviderMode = 'hybrid' | 'offline' | 'cloud';

export type AiActionPayload =
  | {
      type: 'create_reminder';
      title: string;
      triggerAt: number;
      recurrenceRule?: 'none' | 'daily' | 'weekly' | 'monthly';
    }
  | {
      type: 'create_task';
      title: string;
      priority: 'low' | 'medium' | 'high';
      dueAt?: number | null;
    }
  | {
      type: 'create_note';
      title: string;
      content: string;
    }
  | {
      type: 'open_tool';
      toolId: string;
      toolName: string;
    };

export interface AiActionProposal {
  id: string;
  label: string;
  summary: string;
  requiresConfirmation: boolean;
  status: 'pending' | 'confirmed' | 'cancelled';
  payload: AiActionPayload;
}

export interface AiConversationRecord {
  id: string;
  title: string;
  provider: string;
  model: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface AiMessageRecord {
  id: string;
  conversationId: string;
  role: 'system' | 'user' | 'assistant';
  content: string;
  action: AiActionProposal | null;
  offlineUsed: boolean;
  createdAt: number;
}

export interface AiMemoryItem {
  id: string;
  fact: string;
  createdAt: number;
}
