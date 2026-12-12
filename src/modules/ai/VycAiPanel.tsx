import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Brain,
  Check,
  Copy,
  Download,
  FileText,
  Languages,
  Mic,
  Plus,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { MonoButtonPrimary, MonoButtonSecondary, MonoInputClass, MonoSurface } from '../../components/ToolShell';
import { copyToClipboard, downloadText } from '../../services/storage';
import { productivityRepo } from '../productivity/productivityRepo';
import { aiService } from './aiService';
import {
  AiActionProposal,
  AiConversationRecord,
  AiMemoryItem,
  AiMessageRecord,
  AiProviderMode,
} from './aiTypes';
import { analyzePdfDocument, PdfAnalysisReport } from './aiPdfAnalyzer';
import { analyzeTextOffline, TextAnalysisResult } from './aiTextAnalyzer';
import {
  listTranslationHistory,
  SUPPORTED_LANGUAGES,
  translateText,
  TranslationHistoryItem,
} from './aiTranslator';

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
  const [aiTab, setAiTab] = useState<'chat' | 'text' | 'translate' | 'pdf'>('chat');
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

  // Text Analysis state
  const [analysisInput, setAnalysisInput] = useState('');
  const [analysisQuestion, setAnalysisQuestion] = useState('');
  const [analysisResult, setAnalysisResult] = useState<TextAnalysisResult | null>(null);

  // Translation state
  const [trSourceLang, setTrSourceLang] = useState('auto');
  const [trTargetLang, setTrTargetLang] = useState('hi');
  const [trInput, setTrInput] = useState('');
  const [trOutput, setTrOutput] = useState('');
  const [trError, setTrError] = useState('');
  const [trBusy, setTrBusy] = useState(false);
  const [trHistory, setTrHistory] = useState<TranslationHistoryItem[]>([]);

  // PDF Analysis state
  const [pdfReport, setPdfReport] = useState<PdfAnalysisReport | null>(null);
  const [pdfStatus, setPdfStatus] = useState('');
  const [pdfQuestion, setPdfQuestion] = useState('');
  const [pdfAnswer, setPdfAnswer] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void (async () => {
      const [savedMode, convs, mem, hist] = await Promise.all([
        aiService.getProviderMode(),
        aiService.listConversations(),
        aiService.listMemory(),
        listTranslationHistory(),
      ]);
      setMode(savedMode);
      setMemory(mem);
      setTrHistory(hist);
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
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  const handleConfirmAction = async (msgId: string, proposal: AiActionProposal) => {
    const res = await aiService.executeProposedAction(msgId, proposal);
    setActionFeedback((prev) => ({ ...prev, [proposal.id]: res.statusText }));
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.action ? { ...m, action: { ...m.action, status: 'confirmed' } } : m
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
        m.id === msgId && m.action ? { ...m, action: { ...m.action, status: 'cancelled' } } : m
      )
    );
  };

  const handleTranslate = async () => {
    setTrBusy(true);
    setTrError('');
    const res = await translateText({
      text: trInput,
      sourceLang: trSourceLang,
      targetLang: trTargetLang,
      isOnline,
    });
    setTrBusy(false);
    if (res.ok && res.translatedText) {
      setTrOutput(res.translatedText);
      setTrHistory(await listTranslationHistory());
      onLogHistory(`Translated text to ${trTargetLang}`);
    } else {
      setTrOutput('');
      setTrError(res.error || 'Translation failed.');
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPdfReport(null);
    setPdfAnswer('');
    setPdfStatus('Validating and extracting PDF content...');
    try {
      const report = await analyzePdfDocument(file, {
        maxPages: 25,
        onProgress: (msg) => setPdfStatus(msg),
      });
      setPdfReport(report);
      setPdfStatus(
        `Analyzed ${report.analyzedPages} of ${report.totalPages} page(s)${
          report.scannedPagesCount > 0 ? ` · ${report.scannedPagesCount} scanned` : ''
        }.`
      );
      onLogHistory(`AI PDF analysis on ${file.name}`);
    } catch (err) {
      setPdfStatus(err instanceof Error ? err.message : 'Unable to analyze PDF file.');
    }
  };

  return (
    <div className={`${MonoSurface} space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-xl bg-neutral-200/70 dark:bg-neutral-900 text-xs">
          {(
            [
              ['chat', 'Chat'],
              ['text', 'Text AI'],
              ['translate', 'Translate'],
              ['pdf', 'PDF AI'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setAiTab(id)}
              className={`px-3 py-1.5 rounded-lg font-medium ${
                aiTab === id ? 'bg-black text-white dark:bg-white dark:text-black' : 'text-neutral-500'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-black/14 dark:border-white/15 text-xs font-mono">
          {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          <span>{isOnline ? 'Online' : 'Offline Mode'}</span>
        </span>
      </div>

      {aiTab === 'chat' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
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
                  placeholder="Add preference or context..."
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

          <div className="min-h-[240px] max-h-[380px] overflow-y-auto space-y-3 p-3 rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02]">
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
                <div key={m.id} className={`flex flex-col gap-1.5 ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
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
                        <button type="button" onClick={() => speakText(m.content)} aria-label="Read aloud">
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
                          <button type="button" onClick={() => void handleConfirmAction(m.id, m.action!)} className={MonoButtonPrimary}>
                            <Check className="w-3.5 h-3.5" /> Confirm
                          </button>
                          {m.action.requiresConfirmation && (
                            <button type="button" onClick={() => handleCancelAction(m.id, m.action!)} className={MonoButtonSecondary}>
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
      )}

      {aiTab === 'text' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-neutral-500">
              Offline deterministic summarization, grammar/spelling, sentiment, entities, topic & Q&amp;A.
            </span>
            <label className={`${MonoButtonSecondary} cursor-pointer`}>
              <Upload className="w-3.5 h-3.5" /> Load .txt / .md
              <input
                type="file"
                accept=".txt,.md,.csv,.json"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) setAnalysisInput((await f.text()).slice(0, 40000));
                }}
                className="hidden"
              />
            </label>
          </div>
          <textarea
            rows={6}
            value={analysisInput}
            onChange={(e) => setAnalysisInput(e.target.value)}
            placeholder="Paste article, essay, notes, or email to analyze..."
            className={MonoInputClass}
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={analysisQuestion}
              onChange={(e) => setAnalysisQuestion(e.target.value)}
              placeholder="Optional question about the text..."
              className={`${MonoInputClass} flex-1`}
            />
            <button
              type="button"
              onClick={() => {
                if (!analysisInput.trim()) return;
                setAnalysisResult(analyzeTextOffline(analysisInput, analysisQuestion));
                onLogHistory('Ran AI Text Analysis');
              }}
              className={MonoButtonPrimary}
            >
              Analyze Text
            </button>
          </div>

          {analysisResult && (
            <div className="space-y-3 p-4 rounded-xl border border-black/12 dark:border-white/14 text-xs">
              <div className="flex flex-wrap gap-2 font-mono">
                <span className="px-2 py-0.5 rounded-full bg-black/8 dark:bg-white/10">
                  Topic: {analysisResult.classification}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-black/8 dark:bg-white/10">
                  Sentiment: {analysisResult.sentiment.label}
                </span>
              </div>
              {analysisResult.qaAnswer && (
                <div>
                  <div className="font-semibold">Answer</div>
                  <p className="text-neutral-600 dark:text-neutral-300 mt-0.5">{analysisResult.qaAnswer}</p>
                </div>
              )}
              <div>
                <div className="font-semibold">Summary</div>
                <p className="whitespace-pre-wrap text-neutral-600 dark:text-neutral-300 mt-0.5">
                  {analysisResult.summary}
                </p>
              </div>
              <div>
                <div className="font-semibold">Grammar &amp; Spelling</div>
                {analysisResult.grammarIssues.length === 0 ? (
                  <p className="text-neutral-500 mt-0.5">No obvious grammar or spelling issues detected.</p>
                ) : (
                  <ul className="list-disc pl-4 mt-0.5 space-y-0.5">
                    {analysisResult.grammarIssues.map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void copyToClipboard(JSON.stringify(analysisResult, null, 2))}
                  className={MonoButtonSecondary}
                >
                  <Copy className="w-3.5 h-3.5" /> Copy JSON
                </button>
                <button
                  type="button"
                  onClick={() => downloadText(analysisResult.summary, 'vyc-text-analysis.txt')}
                  className={MonoButtonSecondary}
                >
                  <Download className="w-3.5 h-3.5" /> Export
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {aiTab === 'translate' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
            <select value={trSourceLang} onChange={(e) => setTrSourceLang(e.target.value)} className={MonoInputClass}>
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>{l.name}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                if (trSourceLang !== 'auto') {
                  const prevSrc = trSourceLang;
                  setTrSourceLang(trTargetLang);
                  setTrTargetLang(prevSrc);
                }
              }}
              className={`${MonoButtonSecondary} justify-center`}
            >
              <ArrowLeftRight className="w-4 h-4" /> Swap
            </button>
            <select value={trTargetLang} onChange={(e) => setTrTargetLang(e.target.value)} className={MonoInputClass}>
              {SUPPORTED_LANGUAGES.filter((l) => l.code !== 'auto').map((l) => (
                <option key={l.code} value={l.code}>{l.name}</option>
              ))}
            </select>
          </div>
          <textarea
            rows={4}
            value={trInput}
            onChange={(e) => setTrInput(e.target.value)}
            placeholder="Paste text to translate..."
            className={MonoInputClass}
          />
          <div className="flex gap-2">
            <button type="button" disabled={trBusy} onClick={() => void handleTranslate()} className={MonoButtonPrimary}>
              <Languages className="w-4 h-4" /> {trBusy ? 'Translating...' : 'Translate'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTrInput('');
                setTrOutput('');
                setTrError('');
              }}
              className={MonoButtonSecondary}
            >
              Clear
            </button>
          </div>
          {trError && <p className="text-xs font-mono text-red-500">{trError}</p>}
          {trOutput && (
            <div className="p-3.5 rounded-xl border border-black/12 dark:border-white/14 space-y-2">
              <div className="text-sm whitespace-pre-wrap">{trOutput}</div>
              <button type="button" onClick={() => void copyToClipboard(trOutput)} className={MonoButtonSecondary}>
                <Copy className="w-3.5 h-3.5" /> Copy Translation
              </button>
            </div>
          )}
          {trHistory.length > 0 && (
            <div className="text-xs text-neutral-500 space-y-1">
              <div className="font-mono">Recent Translations ({trHistory.length})</div>
              {trHistory.slice(0, 3).map((h) => (
                <div key={h.id} className="truncate">
                  [{h.sourceLang} → {h.targetLang}] {h.translatedText}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {aiTab === 'pdf' && (
        <div className="space-y-4">
          <label className={`${MonoButtonPrimary} cursor-pointer w-full justify-center`}>
            <FileText className="w-4 h-4" /> Select PDF for Local AI Analysis
            <input type="file" accept=".pdf,application/pdf" onChange={handlePdfUpload} className="hidden" />
          </label>
          {pdfStatus && <p className="text-xs font-mono text-neutral-500">{pdfStatus}</p>}
          {pdfReport && (
            <div className="space-y-3 p-4 rounded-xl border border-black/12 dark:border-white/14 text-xs">
              <div className="font-semibold text-sm">{pdfReport.fileName}</div>
              {pdfReport.unreadableScannedCount > 0 && (
                <p className="text-amber-500 font-mono">
                  Note: {pdfReport.unreadableScannedCount} scanned page(s) lack OCR text in this browser/WebView.
                </p>
              )}
              <div>
                <div className="font-semibold">Summary</div>
                <p className="whitespace-pre-wrap text-neutral-600 dark:text-neutral-300 mt-0.5">
                  {pdfReport.summary}
                </p>
              </div>
              {pdfReport.importantTerms.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {pdfReport.importantTerms.map((term) => (
                    <span key={term} className="px-2 py-0.5 rounded-full bg-black/8 dark:bg-white/10">
                      {term}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={pdfQuestion}
                  onChange={(e) => setPdfQuestion(e.target.value)}
                  placeholder="Ask a question about this PDF..."
                  className={`${MonoInputClass} flex-1`}
                />
                <button
                  type="button"
                  onClick={() => {
                    const qa = analyzeTextOffline(pdfReport.combinedText, pdfQuestion);
                    setPdfAnswer(qa.qaAnswer || 'No matching answer found.');
                  }}
                  className={MonoButtonSecondary}
                >
                  Ask
                </button>
              </div>
              {pdfAnswer && <p className="p-2.5 rounded-lg bg-black/5 dark:bg-white/5">{pdfAnswer}</p>}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await productivityRepo.upsertNote({
                      title: `Summary: ${pdfReport.fileName}`,
                      content: pdfReport.summary,
                    });
                    setPdfStatus('Saved summary to Smart Notes.');
                  }}
                  className={MonoButtonSecondary}
                >
                  Save to Notes
                </button>
                <button
                  type="button"
                  onClick={() => downloadText(pdfReport.summary, `${pdfReport.fileName}-summary.txt`)}
                  className={MonoButtonSecondary}
                >
                  <Download className="w-3.5 h-3.5" /> Export Summary
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
