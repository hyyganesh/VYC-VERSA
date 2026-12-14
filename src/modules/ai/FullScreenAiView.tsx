import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Copy,
  FileText,
  Languages,
  Mic,
  Paperclip,
  Plus,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  User,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ColorThemeId, UserProfile } from '../../types/tool';
import { useSubBackHandler } from '../../services/navigationStack';
import { notify } from '../../services/notifications';
import { copyToClipboard, downloadText } from '../../services/storage';
import { AiOrb, AiOrbState } from './AiOrb';
import { detectNaturalAiAction, executeAiAction, ParsedAiAction } from './aiActionExecutor';
import { analyzePdfDocument, PdfAnalysisReport } from './aiPdfAnalyzer';
import { aiService } from './aiService';
import { analyzeTextOffline, TextAnalysisResult } from './aiTextAnalyzer';
import {
  listTranslationHistory,
  SUPPORTED_LANGUAGES,
  translateText,
  TranslationHistoryItem,
} from './aiTranslator';
import { AiActionProposal, AiConversationRecord, AiMessageRecord, AiProviderMode } from './aiTypes';

interface FullScreenAiViewProps {
  open: boolean;
  isOnline: boolean;
  userProfile: UserProfile;
  animationsEnabled?: boolean;
  onClose: () => void;
  onOpenProfileMenu: () => void;
  onOpenTool: (toolId: string) => void;
  onThemeChange: (update: { theme?: 'dark' | 'light'; colorTheme?: ColorThemeId }) => void;
  onLogHistory: (summary: string) => void;
}

interface AttachedItem {
  name: string;
  kind: 'image' | 'pdf' | 'text';
  summary: string;
  previewUrl?: string;
}

const QUICK_COMMANDS = [
  'Open calculator',
  'Convert PDF to images',
  'Start a 5 min timer',
  'Open file manager',
];

export const FullScreenAiView: React.FC<FullScreenAiViewProps> = ({
  open,
  isOnline,
  userProfile,
  animationsEnabled = true,
  onClose,
  onOpenProfileMenu,
  onOpenTool,
  onThemeChange,
  onLogHistory,
}) => {
  const [aiTab, setAiTab] = useState<'chat' | 'text' | 'translate' | 'pdf'>('chat');
  const [mode, setMode] = useState<AiProviderMode>('hybrid');
  const [conversations, setConversations] = useState<AiConversationRecord[]>([]);
  const [activeConvId, setActiveConvId] = useState('');
  const [messages, setMessages] = useState<AiMessageRecord[]>([]);
  const [prompt, setPrompt] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [confirmClearChat, setConfirmClearChat] = useState(false);
  const [attachment, setAttachment] = useState<AttachedItem | null>(null);
  const [pendingActionMap, setPendingActionMap] = useState<Record<string, ParsedAiAction>>({});
  const [actionStatusMap, setActionStatusMap] = useState<Record<string, string>>({});

  // Text AI
  const [analysisInput, setAnalysisInput] = useState('');
  const [analysisQuestion, setAnalysisQuestion] = useState('');
  const [analysisResult, setAnalysisResult] = useState<TextAnalysisResult | null>(null);

  // Translate AI
  const [trSourceLang, setTrSourceLang] = useState('auto');
  const [trTargetLang, setTrTargetLang] = useState('hi');
  const [trInput, setTrInput] = useState('');
  const [trOutput, setTrOutput] = useState('');
  const [trError, setTrError] = useState('');
  const [trBusy, setTrBusy] = useState(false);
  const [trHistory, setTrHistory] = useState<TranslationHistoryItem[]>([]);

  // PDF AI
  const [pdfReport, setPdfReport] = useState<PdfAnalysisReport | null>(null);
  const [pdfStatus, setPdfStatus] = useState('');
  const [pdfQuestion, setPdfQuestion] = useState('');
  const [pdfAnswer, setPdfAnswer] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useSubBackHandler('fullscreen-vyc-ai', open, () => {
    if (!open) return false;
    onClose();
    return true;
  });

  useEffect(() => {
    if (!open) return;
    let mounted = true;
    void (async () => {
      const [m, convs, hist] = await Promise.all([
        aiService.getProviderMode(),
        aiService.listConversations(),
        listTranslationHistory(),
      ]);
      if (!mounted) return;
      setMode(m);
      setConversations(convs);
      setTrHistory(hist);
      if (convs.length > 0) {
        const cid = convs[0].id;
        setActiveConvId(cid);
        setMessages(await aiService.listMessages(cid));
      } else {
        const conv = await aiService.createConversation('Vyc AI Chat');
        if (!mounted) return;
        setConversations([conv]);
        setActiveConvId(conv.id);
        setMessages([]);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [open]);

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const orbState: AiOrbState = isListening
    ? 'listening'
    : isSending || trBusy
      ? 'processing'
      : isSpeaking
        ? 'responding'
        : 'idle';

  const speakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      notify({ type: 'info', title: 'Voice Output Unavailable', message: 'Text-to-speech is not supported on this browser.', source: 'Vyc AI' });
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(text);
      utt.onstart = () => setIsSpeaking(true);
      utt.onend = () => setIsSpeaking(false);
      utt.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utt);
    } catch {
      setIsSpeaking(false);
    }
  };

  const handleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      notify({
        type: 'info',
        title: 'Voice Input Unavailable',
        message: 'Speech recognition is not supported on this device/browser. Type your request below.',
        source: 'Vyc AI',
      });
      return;
    }

    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: (ev?: { error?: string }) => void;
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
      rec.onerror = (ev) => {
        setIsListening(false);
        const reason = ev?.error === 'not-allowed'
          ? 'Microphone permission denied.'
          : ev?.error === 'no-speech'
            ? 'No speech detected. Please try again.'
            : 'Voice input could not complete.';
        notify({ type: 'error', title: 'Voice Input', message: reason, source: 'Vyc AI' });
      };
      rec.onend = () => setIsListening(false);
      setIsListening(true);
      rec.start();
    } catch (err) {
      setIsListening(false);
      notify({
        type: 'error',
        title: 'Voice Input Failed',
        message: err instanceof Error ? err.message : 'Unable to access microphone.',
        source: 'Vyc AI',
      });
    }
  };

  const handleAttachmentPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.type.startsWith('image/')) {
        const previewUrl = URL.createObjectURL(file);
        const dims = await new Promise<string>((resolve) => {
          const img = new Image();
          img.onload = () => resolve(`${img.naturalWidth}x${img.naturalHeight}`);
          img.onerror = () => resolve('unknown dimensions');
          img.src = previewUrl;
        });
        setAttachment({
          name: file.name,
          kind: 'image',
          previewUrl,
          summary: `[Attached Image: ${file.name}, ${dims}, ${(file.size / 1024).toFixed(1)} KB]`,
        });
      } else if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        setPdfStatus('Reading PDF attachment...');
        const report = await analyzePdfDocument(file, {});
        setAttachment({
          name: file.name,
          kind: 'pdf',
          summary: `[Attached PDF: ${file.name}, ${report.totalPages} page(s)]\nSummary: ${report.summary}\nKey points: ${report.keyPoints.slice(0, 4).join(' | ')}`,
        });
        setPdfStatus('');
      } else {
        const text = (await file.text()).slice(0, 3500);
        setAttachment({
          name: file.name,
          kind: 'text',
          summary: `[Attached File: ${file.name}]\n${text}`,
        });
      }
    } catch (err) {
      notify({
        type: 'error',
        title: 'Attachment Failed',
        message: err instanceof Error ? err.message : 'Could not read selected file.',
        source: 'Vyc AI',
      });
    }
  };

  const handleRunParsedAction = async (msgId: string, act: ParsedAiAction) => {
    const result = await executeAiAction(act);
    setActionStatusMap((prev) => ({ ...prev, [msgId]: result.message }));
    if (result.ok) {
      if (result.themeUpdate) onThemeChange(result.themeUpdate);
      if (result.aiTab) setAiTab(result.aiTab);
      if (result.openToolId) {
        onClose();
        onOpenTool(result.openToolId);
      }
      onLogHistory(`AI Action: ${act.label}`);
    } else {
      notify({ type: 'error', title: 'Action Failed', message: result.message, source: 'Vyc AI' });
    }
  };

  const handleSend = async (customText?: string) => {
    const rawText = (customText ?? prompt).trim();
    if ((!rawText && !attachment) || isSending) return;
    if (!customText) setPrompt('');

    const combinedText = attachment
      ? `${rawText || `Analyze attached ${attachment.kind}: ${attachment.name}`}\n\n${attachment.summary}`
      : rawText;
    const displayPrompt = attachment ? `${rawText || 'Analyze attachment'} (${attachment.name})` : rawText;
    setAttachment(null);

    let convId = activeConvId;
    if (!convId) {
      const conv = await aiService.createConversation(displayPrompt.slice(0, 36) || 'Vyc AI Chat');
      setConversations((c) => [conv, ...c]);
      convId = conv.id;
      setActiveConvId(convId);
    }

    // Check internal AI Action System first
    const detected = detectNaturalAiAction(rawText);
    if (detected) {
      const userMsg: AiMessageRecord = {
        id: `usr-${Date.now()}`,
        conversationId: convId,
        role: 'user',
        content: displayPrompt,
        action: null,
        offlineUsed: true,
        createdAt: Date.now(),
      };
      const botMsgId = `bot-${Date.now() + 1}`;
      if (!detected.requiresConfirmation) {
        const res = await executeAiAction(detected);
        const botMsg: AiMessageRecord = {
          id: botMsgId,
          conversationId: convId,
          role: 'assistant',
          content: res.ok ? res.message : `Could not complete action: ${res.message}`,
          action: null,
          offlineUsed: true,
          createdAt: Date.now(),
        };
        setMessages((prev) => [...prev, userMsg, botMsg]);
        if (res.ok && res.aiTab) setAiTab(res.aiTab);
        if (res.ok && res.openToolId) {
          onClose();
          onOpenTool(res.openToolId);
        }
        return;
      }

      const confirmMsg: AiMessageRecord = {
        id: botMsgId,
        conversationId: convId,
        role: 'assistant',
        content: `Confirm action: ${detected.label} — ${detected.description}`,
        action: null,
        offlineUsed: true,
        createdAt: Date.now(),
      };
      setPendingActionMap((prev) => ({ ...prev, [botMsgId]: detected }));
      setMessages((prev) => [...prev, userMsg, confirmMsg]);
      return;
    }

    setIsSending(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await aiService.sendPrompt({
        conversationId: convId,
        prompt: combinedText,
        mode,
        isOnline,
        signal: controller.signal,
      });
      setMessages((prev) => [...prev, res.userMessage, res.assistantMessage]);
      if (autoSpeak) speakText(res.assistantMessage.content);
      onLogHistory(`Vyc AI: ${displayPrompt.slice(0, 36)}`);
    } catch (err) {
      const msg = err instanceof Error && err.name === 'AbortError'
        ? 'Request cancelled.'
        : err instanceof Error
          ? err.message
          : 'Unable to complete AI request.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          conversationId: convId,
          role: 'assistant',
          content: msg,
          action: null,
          offlineUsed: true,
          createdAt: Date.now(),
        },
      ]);
    } finally {
      abortRef.current = null;
      setIsSending(false);
    }
  };

  const handleConfirmLegacyAction = async (msgId: string, proposal: AiActionProposal) => {
    const res = await aiService.executeProposedAction(msgId, proposal);
    setActionStatusMap((prev) => ({ ...prev, [proposal.id]: res.statusText }));
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId && m.action ? { ...m, action: { ...m.action, status: 'confirmed' } } : m))
    );
    if (res.openToolId) {
      onClose();
      onOpenTool(res.openToolId);
    }
  };

  const handleClearChat = async () => {
    const conv = await aiService.createConversation('New Vyc AI Chat');
    setConversations((c) => [conv, ...c]);
    setActiveConvId(conv.id);
    setMessages([]);
    setPendingActionMap({});
    setActionStatusMap({});
    setConfirmClearChat(false);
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
        onProgress: (p: string) => setPdfStatus(p),
      });
      setPdfReport(report);
      setPdfStatus('');
      onLogHistory(`AI PDF Analysis: ${file.name}`);
    } catch (err) {
      setPdfStatus(err instanceof Error ? err.message : 'Unable to analyze PDF.');
    }
  };

  if (!open) return null;

  const displayName = userProfile.username?.trim() || 'there';

  return (
    <AnimatePresence>
      <motion.div
        initial={animationsEnabled ? { opacity: 0, y: 18 } : { opacity: 1 }}
        animate={{ opacity: 1, y: 0 }}
        exit={animationsEnabled ? { opacity: 0, y: 18 } : { opacity: 0 }}
        transition={animationsEnabled ? { duration: 0.24 } : { duration: 0 }}
        className="fixed inset-0 z-50 flex flex-col text-white overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 50% 18%, rgba(14, 165, 233, 0.20) 0%, rgba(15, 23, 42, 0.55) 36%, #020611 78%)',
          backgroundColor: '#020611',
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Vyc AI Assistant"
      >
        {/* Top Futuristic Toolbar */}
        <header className="pt-[calc(env(safe-area-inset-top)+10px)] px-4 pb-3 flex items-center justify-between gap-2 border-b border-white/10 backdrop-blur-xl bg-black/25">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to Vyc Versa"
              className="w-10 h-10 rounded-full flex items-center justify-center bg-white/10 border border-white/15 hover:bg-white/15 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[11px]">
              {isOnline ? <Wifi className="w-3 h-3 text-cyan-400" /> : <WifiOff className="w-3 h-3 text-amber-400" />}
              <span>{isOnline ? 'Online' : 'Offline Mode'}</span>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-full bg-white/[0.07] border border-white/12">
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
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                  aiTab === id ? 'bg-sky-500 text-white shadow-sm' : 'text-white/70 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setAutoSpeak((v) => !v);
                if (autoSpeak && 'speechSynthesis' in window) window.speechSynthesis.cancel();
              }}
              aria-label={autoSpeak ? 'Mute AI voice output' : 'Enable AI voice output'}
              title={autoSpeak ? 'Voice Output On' : 'Voice Output Off'}
              className={`w-9 h-9 rounded-full flex items-center justify-center border transition-colors ${
                autoSpeak ? 'bg-sky-500/25 border-sky-400/50 text-cyan-300' : 'bg-white/10 border-white/15 text-white/75'
              }`}
            >
              {autoSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            {aiTab === 'chat' && (
              <button
                type="button"
                onClick={() => setConfirmClearChat((v) => !v)}
                aria-label="Clear chat"
                title="Clear chat"
                className="w-9 h-9 rounded-full flex items-center justify-center bg-white/10 border border-white/15 text-white/75 hover:text-white"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenProfileMenu}
              aria-label="Account profile"
              className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center bg-white/10 border border-white/20"
            >
              {userProfile.avatarDataUrl ? (
                <img src={userProfile.avatarDataUrl} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <User className="w-4 h-4" />
              )}
            </button>
          </div>
        </header>

        {/* Clear Chat Confirmation Banner */}
        {confirmClearChat && (
          <div className="mx-4 mt-3 p-3 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-between gap-2 text-xs">
            <span>Start a fresh conversation? Current history stays saved in History.</span>
            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleClearChat()}
                className="px-3 py-1.5 rounded-xl bg-sky-500 text-white font-semibold"
              >
                New Chat
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearChat(false)}
                className="px-3 py-1.5 rounded-xl bg-white/10 text-white/80"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 max-w-3xl w-full mx-auto space-y-4">
          {aiTab === 'chat' && (
            <>
              {messages.length === 0 ? (
                <div className="min-h-[55vh] flex flex-col items-center justify-center text-center space-y-5 py-6">
                  <AiOrb state={orbState} animationsEnabled={animationsEnabled} size="lg" />
                  <div className="space-y-1.5">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                      Hello, {displayName}
                    </h1>
                    <p className="text-sm sm:text-base text-sky-200/75">
                      How can I help you today?
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 max-w-md pt-2">
                    {QUICK_COMMANDS.map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        onClick={() => void handleSend(cmd)}
                        className="px-3.5 py-2 rounded-full text-xs font-medium bg-white/[0.08] border border-cyan-400/25 hover:bg-sky-500/20 hover:border-cyan-300/45 transition-colors"
                      >
                        {cmd}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4 pb-2">
                  <div className="flex items-center justify-between gap-3 px-2">
                    <div className="flex items-center gap-3">
                      <AiOrb state={orbState} animationsEnabled={animationsEnabled} size="sm" />
                      <div>
                        <div className="text-xs font-semibold text-cyan-300">Vyc AI</div>
                        <div className="text-[11px] text-white/60 capitalize">{orbState}</div>
                      </div>
                    </div>
                    <select
                      aria-label="Conversation history"
                      value={activeConvId}
                      onChange={async (e) => {
                        setActiveConvId(e.target.value);
                        setMessages(await aiService.listMessages(e.target.value));
                      }}
                      className="rounded-xl px-2.5 py-1.5 text-xs bg-white/10 border border-white/15 outline-none max-w-[180px]"
                    >
                      {conversations.map((c) => (
                        <option key={c.id} value={c.id} className="bg-slate-900 text-white">
                          {c.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {messages.map((m) => {
                    const pendingAct = pendingActionMap[m.id];
                    const actStatus = actionStatusMap[m.id];
                    return (
                      <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs sm:text-sm space-y-2 backdrop-blur-md ${
                            m.role === 'user'
                              ? 'bg-sky-500 text-white'
                              : 'bg-white/[0.08] border border-white/12 text-white/95'
                          }`}
                        >
                          <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                          {m.role === 'assistant' && (
                            <div className="flex items-center gap-2 pt-1 text-[11px] text-white/60">
                              <button
                                type="button"
                                onClick={() => void copyToClipboard(m.content)}
                                className="inline-flex items-center gap-1 hover:text-white"
                              >
                                <Copy className="w-3 h-3" /> Copy
                              </button>
                              <button
                                type="button"
                                onClick={() => speakText(m.content)}
                                className="inline-flex items-center gap-1 hover:text-white"
                              >
                                <Volume2 className="w-3 h-3" /> Listen
                              </button>
                            </div>
                          )}

                          {pendingAct && !actStatus && (
                            <div className="flex gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => void handleRunParsedAction(m.id, pendingAct)}
                                className="px-3 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-semibold flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" /> Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setActionStatusMap((p) => ({ ...p, [m.id]: 'Cancelled.' }))}
                                className="px-3 py-1.5 rounded-xl bg-white/10 text-white/80 text-xs flex items-center gap-1"
                              >
                                <X className="w-3.5 h-3.5" /> Cancel
                              </button>
                            </div>
                          )}

                          {actStatus && <div className="text-[11px] text-cyan-300 font-medium">{actStatus}</div>}

                          {m.action && m.action.status === 'pending' && (
                            <div className="flex gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => void handleConfirmLegacyAction(m.id, m.action!)}
                                className="px-3 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-semibold"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setActionStatusMap((p) => ({ ...p, [m.action!.id]: 'Cancelled.' }))}
                                className="px-3 py-1.5 rounded-xl bg-white/10 text-white/80 text-xs"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={endRef} />
                </div>
              )}
            </>
          )}

          {aiTab === 'text' && (
            <div className="space-y-3 rounded-3xl p-4 bg-white/[0.06] border border-white/12">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400" /> AI Text Analysis (Offline)
                </h2>
                <label className="text-xs px-3 py-1.5 rounded-xl bg-white/10 cursor-pointer">
                  Load File
                  <input
                    type="file"
                    accept=".txt,.md,.csv,.json"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) setAnalysisInput(await f.text());
                    }}
                  />
                </label>
              </div>
              <textarea
                rows={5}
                value={analysisInput}
                onChange={(e) => setAnalysisInput(e.target.value)}
                placeholder="Paste text to summarize, check grammar, extract key points, or ask a question..."
                className="w-full rounded-2xl p-3 text-sm bg-black/40 border border-white/15 outline-none focus:border-cyan-400"
              />
              <input
                type="text"
                value={analysisQuestion}
                onChange={(e) => setAnalysisQuestion(e.target.value)}
                placeholder="Optional question about the text..."
                className="w-full rounded-xl px-3 py-2 text-sm bg-black/40 border border-white/15 outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const res = analyzeTextOffline(analysisInput, analysisQuestion);
                  setAnalysisResult(res);
                  onLogHistory('AI Text Analysis');
                }}
                className="px-4 py-2 rounded-xl bg-sky-500 text-white text-xs font-semibold"
              >
                Analyze Text
              </button>
              {analysisResult && (
                <div className="rounded-2xl p-3.5 bg-black/40 border border-white/10 text-xs space-y-2">
                  <div><strong>Summary:</strong> {analysisResult.summary}</div>
                  <div><strong>Sentiment:</strong> {analysisResult.sentiment.label} · <strong>Topic:</strong> {analysisResult.classification}</div>
                  {analysisResult.qaAnswer && <div><strong>Answer:</strong> {analysisResult.qaAnswer}</div>}
                  {analysisResult.keyPoints.length > 0 && (
                    <ul className="list-disc pl-4 space-y-1">
                      {analysisResult.keyPoints.map((kp, idx) => <li key={idx}>{kp}</li>)}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          {aiTab === 'translate' && (
            <div className="space-y-3 rounded-3xl p-4 bg-white/[0.06] border border-white/12">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Languages className="w-4 h-4 text-cyan-400" /> AI Translator
                </h2>
                <span className="text-[11px] text-white/60">
                  {isOnline ? 'Online Cloud Translation' : 'Offline (No local model installed)'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Source language"
                  value={trSourceLang}
                  onChange={(e) => setTrSourceLang(e.target.value)}
                  className="flex-1 rounded-xl px-3 py-2 text-xs bg-black/40 border border-white/15"
                >
                  <option value="auto" className="bg-slate-900">Auto-detect</option>
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code} className="bg-slate-900">{l.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label="Swap languages"
                  onClick={() => {
                    if (trSourceLang === 'auto') return;
                    const prev = trSourceLang;
                    setTrSourceLang(trTargetLang);
                    setTrTargetLang(prev);
                  }}
                  className="p-2 rounded-xl bg-white/10"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                </button>
                <select
                  aria-label="Target language"
                  value={trTargetLang}
                  onChange={(e) => setTrTargetLang(e.target.value)}
                  className="flex-1 rounded-xl px-3 py-2 text-xs bg-black/40 border border-white/15"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code} className="bg-slate-900">{l.name}</option>
                  ))}
                </select>
              </div>
              <textarea
                rows={4}
                value={trInput}
                onChange={(e) => setTrInput(e.target.value)}
                placeholder="Enter text to translate..."
                className="w-full rounded-2xl p-3 text-sm bg-black/40 border border-white/15 outline-none"
              />
              <button
                type="button"
                disabled={trBusy}
                onClick={() => void handleTranslate()}
                className="px-4 py-2 rounded-xl bg-sky-500 text-white text-xs font-semibold"
              >
                {trBusy ? 'Translating...' : 'Translate'}
              </button>
              {trError && <div className="text-xs text-rose-400">{trError}</div>}
              {trOutput && (
                <div className="rounded-2xl p-3 bg-black/40 border border-white/10 text-xs space-y-2">
                  <div className="whitespace-pre-wrap">{trOutput}</div>
                  <button
                    type="button"
                    onClick={() => void copyToClipboard(trOutput)}
                    className="inline-flex items-center gap-1 text-cyan-300"
                  >
                    <Copy className="w-3 h-3" /> Copy Translation
                  </button>
                </div>
              )}
              {trHistory.length > 0 && (
                <div className="text-[11px] text-white/60 pt-1">
                  Recent: {trHistory.slice(0, 3).map((h) => `${h.sourceLang}→${h.targetLang}`).join(' · ')}
                </div>
              )}
            </div>
          )}

          {aiTab === 'pdf' && (
            <div className="space-y-3 rounded-3xl p-4 bg-white/[0.06] border border-white/12">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <FileText className="w-4 h-4 text-cyan-400" /> AI PDF Analysis
                </h2>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> Choose PDF
                  <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={handlePdfUpload} />
                </label>
              </div>
              {pdfStatus && <div className="text-xs text-cyan-300">{pdfStatus}</div>}
              {pdfReport && (
                <div className="space-y-3 text-xs rounded-2xl p-3.5 bg-black/40 border border-white/10">
                  <div><strong>Pages:</strong> {pdfReport.totalPages} · <strong>Scanned:</strong> {pdfReport.scannedPagesCount}</div>
                  <div><strong>Summary:</strong> {pdfReport.summary}</div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={pdfQuestion}
                      onChange={(e) => setPdfQuestion(e.target.value)}
                      placeholder="Ask a question about this PDF..."
                      className="flex-1 rounded-xl px-3 py-1.5 bg-white/5 border border-white/15 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const qa = analyzeTextOffline(pdfReport.combinedText, pdfQuestion);
                        setPdfAnswer(qa.qaAnswer || 'No direct match found in PDF text.');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-sky-500 text-white font-semibold"
                    >
                      Ask
                    </button>
                  </div>
                  {pdfAnswer && <div className="text-cyan-200">{pdfAnswer}</div>}
                  <button
                    type="button"
                    onClick={() => downloadText(pdfReport.summary, `${pdfReport.fileName}-summary.txt`)}
                    className="inline-flex items-center gap-1 text-cyan-300"
                  >
                    <Plus className="w-3 h-3" /> Export Summary
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Glass Input Bar (Chat tab) */}
        {aiTab === 'chat' && (
          <footer className="px-4 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-2 max-w-3xl w-full mx-auto space-y-2">
            {attachment && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-white/10 border border-cyan-400/30 text-xs">
                <span className="truncate">Attached: {attachment.name}</span>
                <button type="button" onClick={() => setAttachment(null)} aria-label="Remove attachment">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <div className="flex items-center gap-2 p-2 rounded-full bg-white/[0.09] border border-white/20 backdrop-blur-2xl shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
              <label
                className="w-10 h-10 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/15 cursor-pointer shrink-0"
                title="Attach image, PDF, or text file"
              >
                <Paperclip className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/*,application/pdf,.pdf,.txt,.md,.json,.csv"
                  className="hidden"
                  onChange={handleAttachmentPick}
                />
              </label>

              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder="Ask anything..."
                className="flex-1 bg-transparent text-sm text-white placeholder:text-white/50 outline-none px-2"
              />

              <button
                type="button"
                onClick={handleVoiceInput}
                aria-label={isListening ? 'Listening' : 'Voice input'}
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  isListening ? 'bg-cyan-400 text-slate-950 animate-pulse' : 'bg-white/10 hover:bg-white/15'
                }`}
              >
                <Mic className="w-4 h-4" />
              </button>

              {isSending ? (
                <button
                  type="button"
                  onClick={() => abortRef.current?.abort()}
                  aria-label="Stop"
                  className="w-10 h-10 rounded-full flex items-center justify-center bg-rose-500 text-white shrink-0"
                >
                  <Square className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSend()}
                  disabled={!prompt.trim() && !attachment}
                  aria-label="Send"
                  className="w-10 h-10 rounded-full flex items-center justify-center bg-sky-500 text-white disabled:opacity-40 shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </div>
          </footer>
        )}
      </motion.div>
    </AnimatePresence>
  );
};
