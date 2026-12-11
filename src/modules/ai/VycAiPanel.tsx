import React, { useEffect, useRef, useState } from 'react';
import {
  Brain,
  Check,
  Mic,
  Plus,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface } from '../../components/ToolShell';
import { aiService } from './aiService';
import {
  AiActionProposal,
  AiConversationRecord,
  AiMemoryItem,
  AiMessageRecord,
  AiProviderMode,
} from './aiTypes';

const AI_QUICK_PROMPTS = [
  'Remind me to study tomorrow at 7 AM',
  'Plan my day',
  'Add high priority task Submit report',
  'Calculate 15% of 2400',
  'Convert 10 km to miles',
];

export const VycAiPanel: React.FC<{
  isOnline: boolean;
  onLogHistory: (s: string) => void;
}> = ({ isOnline, onLogHistory }) => {
  const [mode, setMode] = useState<AiProviderMode>('hybrid');
  const [conversations, setConversations] = useState<AiConversationRecord[]>([]);
  const [activeConvId, setActiveConvId] = useState<string>('');
  const [messages, setMessages] = useState<AiMessageRecord[]>([]);
  const [prompt, setPrompt] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [showMemory, setShowMemory] = useState(false);
  const [memory, setMemory] = useState<AiMemoryItem[]>([]);
  const [memoryDraft, setMemoryDraft] = useState('');
  const [actionFeedback, setActionFeedback] = useState<Record<string, string>>({});

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void (async () => {
      const [savedMode, convs, mem] = await Promise.all([
        aiService.getProviderMode(),
        aiService.listConversations(),
        aiService.listMemory(),
      ]);
      setMode(savedMode);
      setMemory(mem);
      if (convs.length > 0) {
        setConversations(convs);
        setActiveConvId(convs[0].id);
        setMessages(await aiService.listMessages(convs[0].id));
      } else {
        const created = await aiService.createConversation('Vyc AI Workspace', savedMode);
        setConversations([created]);
        setActiveConvId(created.id);
      }
    })();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSelectConv = async (id: string) => {
    setActiveConvId(id);
    setMessages(await aiService.listMessages(id));
  };

  const handleNewConv = async () => {
    const conv = await aiService.createConversation(`Chat ${conversations.length + 1}`, mode);
    setConversations((prev) => [conv, ...prev]);
    setActiveConvId(conv.id);
    setMessages([]);
  };

  const handleSend = async (customPrompt?: string) => {
    const text = (customPrompt ?? prompt).trim();
    if (!text || isSending || !activeConvId) return;
    setPrompt('');
    setIsSending(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const { userMessage, assistantMessage } = await aiService.sendPrompt({
        conversationId: activeConvId,
        prompt: text,
        mode,
        isOnline,
        signal: controller.signal,
      });
      setMessages((prev) => [...prev, userMessage, assistantMessage]);
      onLogHistory(`Asked Vyc AI: "${text.slice(0, 42)}"`);
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            conversationId: activeConvId,
            role: 'assistant',
            content: 'Unable to complete request. Try Offline or Hybrid mode.',
            action: null,
            offlineUsed: true,
            createdAt: Date.now(),
          },
        ]);
      }
    } finally {
      abortRef.current = null;
      setIsSending(false);
    }
  };

  const handleCancelRequest = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsSending(false);
  };

  const handleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = 'en-US';
    rec.interimResults = false;
    rec.onresult = (ev) => {
      const transcript = Array.from(ev.results)
        .map((r) => r[0]?.transcript || '')
        .join(' ')
        .trim();
      if (transcript) {
        setPrompt((p) => `${p ? `${p} ` : ''}${transcript}`);
      }
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    setIsListening(true);
    rec.start();
  };

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  };

  const handleConfirmAction = async (msgId: string, proposal: AiActionProposal) => {
    const res = await aiService.executeProposedAction(msgId, proposal);
    setActionFeedback((prev) => ({ ...prev, [proposal.id]: res.statusText }));
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.action
          ? { ...m, action: { ...m.action, status: 'confirmed' } }
          : m
      )
    );
    if (res.openToolId) {
      window.dispatchEvent(new CustomEvent('vyc:open-tool', { detail: { toolId: res.openToolId } }));
    }
  };

  const handleCancelAction = (msgId: string, proposal: AiActionProposal) => {
    setActionFeedback((prev) => ({ ...prev, [proposal.id]: 'Cancelled.' }));
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.action
          ? { ...m, action: { ...m.action, status: 'cancelled' } }
          : m
      )
    );
  };

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-black/14 dark:border-white/15 text-xs font-mono">
            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>{isOnline ? 'Online' : 'Offline Mode'}</span>
          </span>
          <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 text-xs">
            {(['hybrid', 'offline', 'cloud'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  void aiService.setProviderMode(m);
                }}
                className={`px-2.5 py-1 rounded-lg capitalize ${
                  mode === m ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowMemory((v) => !v)} className={MonoButtonSecondary}>
            <Brain className="w-3.5 h-3.5" /> Memory ({memory.length})
          </button>
          <button type="button" onClick={() => void handleNewConv()} className={MonoButtonSecondary}>
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        </div>
      </div>

      {conversations.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto vyc-no-scrollbar">
          {conversations.slice(0, 8).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => void handleSelectConv(c.id)}
              className={`px-2.5 py-1 rounded-full text-xs whitespace-nowrap border ${
                activeConvId === c.id
                  ? 'bg-black text-white dark:bg-white dark:text-black border-transparent'
                  : 'border-black/14 dark:border-white/14 text-neutral-500'
              }`}
            >
              {c.title}
            </button>
          ))}
        </div>
      )}

      {showMemory && (
        <div className="p-3.5 rounded-xl border border-black/12 dark:border-white/14 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-mono text-neutral-500">
            <span>User-Controlled AI Memory</span>
            {memory.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  await aiService.clearMemory();
                  setMemory([]);
                }}
                className="hover:text-black dark:hover:text-white"
              >
                Clear All
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={memoryDraft}
              onChange={(e) => setMemoryDraft(e.target.value)}
              placeholder="Add preference or context (e.g. Study hours 7-9 AM)"
              className={`${MonoInputClass} text-xs py-1.5`}
            />
            <button
              type="button"
              onClick={async () => {
                if (!memoryDraft.trim()) return;
                setMemory(await aiService.addMemory(memoryDraft.trim()));
                setMemoryDraft('');
              }}
              className={MonoButtonSecondary}
            >
              Save
            </button>
          </div>
          {memory.map((item) => (
            <div key={item.id} className="flex items-center justify-between text-xs py-1">
              <span>• {item.fact}</span>
              <button
                type="button"
                onClick={async () => setMemory(await aiService.removeMemory(item.id))}
                className="text-neutral-500 hover:text-black dark:hover:text-white"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="min-h-[260px] max-h-[420px] overflow-y-auto space-y-3 p-3 rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02]">
        {messages.length === 0 ? (
          <div className="py-8 text-center space-y-3">
            <Sparkles className="w-6 h-6 mx-auto text-neutral-500" />
            <p className="text-sm font-medium">Vyc AI Assistant (Offline + Hybrid Cloud)</p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {AI_QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void handleSend(q)}
                  className="px-2.5 py-1 rounded-full border border-black/12 dark:border-white/14 text-xs text-neutral-600 dark:text-neutral-300 hover:border-black/35 dark:hover:border-white/35"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col gap-1.5 ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-black text-white dark:bg-white dark:text-black'
                    : 'border border-black/12 dark:border-white/14 bg-white dark:bg-[#0D0D0D]'
                }`}
              >
                {m.content}
                {m.role === 'assistant' && (
                  <div className="mt-1.5 flex items-center justify-between gap-3 text-[10px] font-mono text-neutral-500">
                    <span>{m.offlineUsed ? 'Offline Engine' : 'Cloud Proxy'}</span>
                    <button
                      type="button"
                      onClick={() => speakText(m.content)}
                      aria-label="Read response aloud"
                      className="hover:text-black dark:hover:text-white"
                    >
                      <Volume2 className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>

              {m.action && (
                <div className="max-w-[88%] p-3 rounded-xl border border-black/15 dark:border-white/15 bg-neutral-50 dark:bg-[#111] space-y-2 text-xs">
                  <div className="font-semibold">{m.action.label}</div>
                  <div className="text-neutral-500">{m.action.summary}</div>
                  {m.action.status === 'pending' ? (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleConfirmAction(m.id, m.action!)}
                        className={MonoButtonPrimary}
                      >
                        <Check className="w-3.5 h-3.5" /> Confirm
                      </button>
                      {m.action.requiresConfirmation && (
                        <button
                          type="button"
                          onClick={() => handleCancelAction(m.id, m.action!)}
                          className={MonoButtonSecondary}
                        >
                          <X className="w-3.5 h-3.5" /> Cancel
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="font-mono text-neutral-500">
                      {actionFeedback[m.action.id] || `Status: ${m.action.status}`}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSend();
        }}
        className="flex gap-2"
      >
        <button
          type="button"
          onClick={handleVoiceInput}
          aria-label="Voice input"
          className={`${MonoButtonSecondary} ${isListening ? 'bg-black text-white dark:bg-white dark:text-black' : ''}`}
        >
          <Mic className="w-4 h-4" />
        </button>
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask Vyc AI (tasks, reminders, math, notes, tools)..."
          className={`${MonoInputClass} flex-1`}
        />
        {isSending ? (
          <button type="button" onClick={handleCancelRequest} className={MonoButtonSecondary} aria-label="Stop generation">
            <Square className="w-4 h-4" />
          </button>
        ) : (
          <button type="submit" className={MonoButtonPrimary} aria-label="Send prompt">
            <Send className="w-4 h-4" />
          </button>
        )}
      </form>
    </div>
  );
};
