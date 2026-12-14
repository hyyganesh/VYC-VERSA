import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Copy,
  FileText,
  History,
  KeyRound,
  Languages,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Radio,
  RotateCcw,
  Send,
  Settings,
  Share2,
  ShieldCheck,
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
import { ColorThemeId, ToolCategoryId, UserProfile } from '../../types/tool';
import { useSubBackHandler } from '../../services/navigationStack';
import { notify } from '../../services/notifications';
import { copyToClipboard, downloadText, shareContent } from '../../services/storage';
import { AiOrb, AiOrbState } from './AiOrb';
import { AiActionExecutionResult, detectNaturalAiAction, executeAiAction, ParsedAiAction } from './aiActionExecutor';
import { analyzePdfDocument, PdfAnalysisReport } from './aiPdfAnalyzer';
import {
  AI_PROVIDER_MODELS,
  AiProviderId,
  AIProviderManager,
  AiProviderSettings,
  ByokProviderId,
  detectProviderFromApiKey,
  streamProviderResponse,
} from './aiProviders';
import { aiService } from './aiService';
import { analyzeTextOffline, TextAnalysisResult } from './aiTextAnalyzer';
import {
  listTranslationHistory,
  SUPPORTED_LANGUAGES,
  translateText,
  TranslationHistoryItem,
} from './aiTranslator';
import { AiActionProposal, AiConversationRecord, AiMessageRecord } from './aiTypes';
import {
  OpenAIRealtimeWebRTCSession,
  SentenceSpeechStreamer,
  SpeechRecognitionService,
  TextToSpeechService,
} from './realtimeVoiceService';

interface FullScreenAiViewProps {
  open: boolean;
  isOnline: boolean;
  userProfile: UserProfile;
  animationsEnabled?: boolean;
  onClose: () => void;
  onOpenProfileMenu: () => void;
  onOpenTool: (toolId: string) => void;
  onOpenFiles?: () => void;
  onOpenCategory?: (categoryId: ToolCategoryId) => void;
  onOpenSettings?: () => void;
  onGoBack?: () => void;
  onGoHome?: () => void;
  onThemeChange: (update: { theme?: 'dark' | 'light'; colorTheme?: ColorThemeId }) => void;
  onLogHistory: (summary: string) => void;
}

type AiScreenTab = 'chat' | 'live' | 'text' | 'translate' | 'pdf' | 'history' | 'settings';

interface AttachedItem {
  name: string;
  kind: 'image' | 'pdf' | 'text';
  summary: string;
}

const QUICK_COMMANDS = [
  'Open calculator',
  'Find my PDF files',
  'Show my downloaded images',
  'Start a 5 min timer',
  'Open Vyc Files',
];

export const FullScreenAiView: React.FC<FullScreenAiViewProps> = ({
  open,
  isOnline,
  userProfile,
  animationsEnabled = true,
  onClose,
  onOpenProfileMenu,
  onOpenTool,
  onOpenFiles,
  onOpenCategory,
  onOpenSettings,
  onGoBack,
  onGoHome,
  onThemeChange,
  onLogHistory,
}) => {
  const [aiTab, setAiTab] = useState<AiScreenTab>('chat');
  const [providerSettings, setProviderSettings] = useState<AiProviderSettings>({
    provider: 'vyc-hybrid',
    model: 'vyc-hybrid-auto',
    responseLanguage: 'en-US',
    speechSpeed: 1.0,
    voiceName: '',
  });
  const [openAiKeyInput, setOpenAiKeyInput] = useState('');
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [anyKeyInput, setAnyKeyInput] = useState('');
  const [anyKeyProvider, setAnyKeyProvider] = useState<ByokProviderId>('groq');
  const [hasOpenAiKey, setHasOpenAiKey] = useState(false);
  const [hasGeminiKey, setHasGeminiKey] = useState(false);
  const [hasAnyOtherKey, setHasAnyOtherKey] = useState(false);
  const [keyStatusMsg, setKeyStatusMsg] = useState('');
  const [validatingKey, setValidatingKey] = useState(false);
  const webrtcRef = useRef<OpenAIRealtimeWebRTCSession | null>(null);
  const sentenceStreamerRef = useRef<SentenceSpeechStreamer | null>(null);

  const [conversations, setConversations] = useState<AiConversationRecord[]>([]);
  const [activeConvId, setActiveConvId] = useState('');
  const [messages, setMessages] = useState<AiMessageRecord[]>([]);
  const [prompt, setPrompt] = useState('');
  const [orbPhase, setOrbPhase] = useState<AiOrbState>('idle');
  const [liveErrorMsg, setLiveErrorMsg] = useState<string | null>(null);
  const [showAiProfileMenu, setShowAiProfileMenu] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [liveLoopActive, setLiveLoopActive] = useState(false);
  const [liveTranscripts, setLiveTranscripts] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([]);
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
  const liveLoopRef = useRef(false);
  liveLoopRef.current = liveLoopActive;

  useSubBackHandler('fullscreen-vyc-ai', open, () => {
    if (!open) return false;
    if (aiTab !== 'chat') {
      setAiTab('chat');
      return true;
    }
    TextToSpeechService.stop();
    SpeechRecognitionService.stopListening();
    setLiveLoopActive(false);
    onClose();
    return true;
  });

  useEffect(() => {
    if (!open) return;
    let mounted = true;
    void (async () => {
      const [cfg, oKey, gKey, convs, hist] = await Promise.all([
        AIProviderManager.getSettings(),
        AIProviderManager.getApiKey('openai'),
        AIProviderManager.getApiKey('gemini'),
        aiService.listConversations(),
        listTranslationHistory(),
      ]);
      if (!mounted) return;
      setProviderSettings(cfg);
      setHasOpenAiKey(Boolean(oKey));
      setHasGeminiKey(Boolean(gKey));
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
    if (open && aiTab === 'chat') {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, aiTab]);

  const interruptAi = useCallback(() => {
    TextToSpeechService.stop();
    abortRef.current?.abort();
    abortRef.current = null;
    SpeechRecognitionService.stopListening();
    setOrbPhase('interrupted');
    setTimeout(() => {
      setOrbPhase((cur) => (cur === 'interrupted' ? 'idle' : cur));
    }, 650);
  }, []);

  const speakResponse = useCallback(
    (text: string, continueLive = false) => {
      const started = TextToSpeechService.speak(text, {
        lang: providerSettings.responseLanguage,
        rate: providerSettings.speechSpeed,
        onStart: () => setOrbPhase('speaking'),
        onEnd: () => {
          setOrbPhase('idle');
          if (continueLive && liveLoopRef.current) {
            setTimeout(() => {
              if (liveLoopRef.current) startLiveMicTurn();
            }, 250);
          }
        },
        onError: () => setOrbPhase('idle'),
      });
      if (!started) {
        setOrbPhase('idle');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [providerSettings.responseLanguage, providerSettings.speechSpeed]
  );

  const applyActionExecutionEffects = useCallback(
    (res: AiActionExecutionResult) => {
      if (!res.ok) return;
      if (res.themeUpdate) onThemeChange(res.themeUpdate);
      if (res.targetLang) setTrTargetLang(res.targetLang);
      if (res.aiTab) setAiTab(res.aiTab);
      if (res.openFiles) {
        TextToSpeechService.stop();
        SpeechRecognitionService.stopListening();
        setLiveLoopActive(false);
        onClose();
        onOpenFiles?.();
        return;
      }
      if (res.openCategoryId) {
        onClose();
        onOpenCategory?.(res.openCategoryId);
        return;
      }
      if (res.openSettings) {
        onClose();
        onOpenSettings?.();
        return;
      }
      if (res.goHome) {
        onClose();
        onGoHome?.();
        return;
      }
      if (res.goBack) {
        onClose();
        onGoBack?.();
        return;
      }
      if (res.openToolId) {
        TextToSpeechService.stop();
        SpeechRecognitionService.stopListening();
        setLiveLoopActive(false);
        onClose();
        onOpenTool(res.openToolId);
      }
    },
    [onClose, onGoBack, onGoHome, onOpenCategory, onOpenFiles, onOpenSettings, onOpenTool, onThemeChange]
  );

  const handleRunParsedAction = async (msgId: string, act: ParsedAiAction) => {
    const result = await executeAiAction(act);
    setActionStatusMap((prev) => ({ ...prev, [msgId]: result.message }));
    if (result.ok) {
      applyActionExecutionEffects(result);
      onLogHistory(`AI Action: ${act.label}`);
    } else {
      notify({ type: 'error', title: 'Action Failed', message: result.message, source: 'Vyc AI' });
    }
  };

  const handleSend = async (customText?: string, fromVoiceLive = false) => {
    const rawText = (customText ?? prompt).trim();
    if ((!rawText && !attachment) || orbPhase === 'processing') return;
    if (!customText) setPrompt('');

    const combinedText = attachment
      ? `${rawText || `Analyze attached ${attachment.kind}: ${attachment.name}`}\n\n${attachment.summary}`
      : rawText;
    const displayPrompt = attachment ? `${rawText || 'Analyze attachment'} (${attachment.name})` : rawText;
    setAttachment(null);

    if (fromVoiceLive) {
      setLiveTranscripts((prev) => [...prev, { role: 'user', text: displayPrompt }]);
    }

    let convId = activeConvId;
    if (!convId) {
      const conv = await aiService.createConversation(displayPrompt.slice(0, 36) || 'Vyc AI Chat');
      setConversations((c) => [conv, ...c]);
      convId = conv.id;
      setActiveConvId(convId);
    }

    // 1. Check centralized AI Action Registry first
    const detected = detectNaturalAiAction(rawText);
    if (detected) {
      const userMsg = await aiService.appendMessage({
        conversationId: convId,
        role: 'user',
        content: displayPrompt,
        offlineUsed: true,
      });
      if (!detected.requiresConfirmation) {
        const res = await executeAiAction(detected);
        const botMsg = await aiService.appendMessage({
          conversationId: convId,
          role: 'assistant',
          content: res.ok ? res.message : `Could not complete action: ${res.message}`,
          offlineUsed: true,
        });
        setMessages((prev) => [...prev, userMsg, botMsg]);
        if (fromVoiceLive) {
          setLiveTranscripts((prev) => [...prev, { role: 'assistant', text: botMsg.content }]);
          speakResponse(botMsg.content, false);
        }
        applyActionExecutionEffects(res);
        return;
      }

      const confirmMsg = await aiService.appendMessage({
        conversationId: convId,
        role: 'assistant',
        content: `Confirm action: ${detected.label} — ${detected.description}`,
        offlineUsed: true,
      });
      setPendingActionMap((prev) => ({ ...prev, [confirmMsg.id]: detected }));
      setMessages((prev) => [...prev, userMsg, confirmMsg]);
      if (fromVoiceLive) {
        setLiveTranscripts((prev) => [...prev, { role: 'assistant', text: confirmMsg.content }]);
        speakResponse(confirmMsg.content, false);
      }
      return;
    }

    // 2. Provider Streaming Completion
    const userMsg = await aiService.appendMessage({
      conversationId: convId,
      role: 'user',
      content: displayPrompt,
      offlineUsed: providerSettings.provider === 'vyc-hybrid' && !isOnline,
    });
    const streamMsgId = `stream-${Date.now()}`;
    const placeholderAssistant: AiMessageRecord = {
      id: streamMsgId,
      conversationId: convId,
      role: 'assistant',
      content: '...',
      action: null,
      offlineUsed: false,
      createdAt: Date.now(),
    };
    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    setOrbPhase('processing');

    const controller = new AbortController();
    abortRef.current = controller;

    // Start low-latency sentence-by-sentence voice streaming for ANY provider when in AI Live or Auto-Speak!
    sentenceStreamerRef.current?.cancel();
    const shouldStreamVoice = fromVoiceLive || autoSpeak;
    const streamer = shouldStreamVoice
      ? new SentenceSpeechStreamer({
          lang: providerSettings.responseLanguage,
          rate: providerSettings.speechSpeed,
          onSpeakingStart: () => setOrbPhase('speaking'),
          onAllDone: () => {
            setOrbPhase('idle');
            if (fromVoiceLive && liveLoopRef.current) {
              setTimeout(() => {
                if (liveLoopRef.current) void startLiveMicTurn();
              }, 240);
            }
          },
        })
      : null;
    sentenceStreamerRef.current = streamer;

    try {
      const historyTurns = [...messages.slice(-10), userMsg].map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const result = await streamProviderResponse({
        turns: historyTurns,
        settings: providerSettings,
        isOnline,
        signal: controller.signal,
        onToken: (partial) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === streamMsgId ? { ...m, content: partial } : m))
          );
          streamer?.pushPartialText(partial);
        },
      });

      const savedAssistant = await aiService.appendMessage({
        conversationId: convId,
        role: 'assistant',
        content: result.text,
        offlineUsed: result.offlineUsed,
      });
      setMessages((prev) => prev.map((m) => (m.id === streamMsgId ? savedAssistant : m)));
      onLogHistory(`Vyc AI (${providerSettings.provider}): ${displayPrompt.slice(0, 32)}`);

      if (fromVoiceLive) {
        setLiveTranscripts((prev) => [...prev, { role: 'assistant', text: result.text }]);
      }
      if (streamer) {
        streamer.finish(result.text);
      } else {
        setOrbPhase('idle');
      }
    } catch (err) {
      const aborted = err instanceof Error && err.name === 'AbortError';
      const errText = aborted
        ? 'Interrupted.'
        : err instanceof Error
          ? err.message
          : 'AI request failed.';
      setOrbPhase(aborted ? 'interrupted' : 'error');
      setMessages((prev) =>
        prev.map((m) => (m.id === streamMsgId ? { ...m, content: errText } : m))
      );
      if (fromVoiceLive) {
        setLiveTranscripts((prev) => [...prev, { role: 'assistant', text: errText }]);
      }
    } finally {
      abortRef.current = null;
    }
  };

  const startLiveMicTurn = async () => {
    setLiveErrorMsg(null);
    if (orbPhase === 'speaking') {
      interruptAi();
    }
    if (!SpeechRecognitionService.isSupported()) {
      const oKey = await AIProviderManager.getApiKey('openai');
      if (oKey) {
        try {
          setOrbPhase('listening');
          const text = await SpeechRecognitionService.recordAndTranscribeOpenAi(oKey, providerSettings.responseLanguage);
          if (text) {
            if (aiTab === 'live') void handleSend(text, true);
            else {
              setPrompt((p) => `${p ? `${p} ` : ''}${text}`);
              setOrbPhase('idle');
            }
          } else {
            setOrbPhase('idle');
            setLiveErrorMsg('No speech detected. Tap to speak again.');
          }
        } catch (err) {
          setOrbPhase('error');
          setLiveErrorMsg(err instanceof Error ? err.message : 'Voice transcription failed.');
        }
        return;
      }
      setOrbPhase('idle');
      setLiveErrorMsg('Native speech recognition is unavailable on this WebView. Add an OpenAI API key in AI Settings for Whisper voice input, or use text chat.');
      return;
    }

    SpeechRecognitionService.startListening({
      lang: providerSettings.responseLanguage,
      onStart: () => setOrbPhase('listening'),
      onResult: (transcript) => {
        if (aiTab === 'live') {
          void handleSend(transcript, true);
        } else {
          setPrompt((p) => `${p ? `${p} ` : ''}${transcript}`);
          setOrbPhase('idle');
        }
      },
      onError: (reason) => {
        setLiveLoopActive(false);
        if (reason.toLowerCase().includes('no speech')) {
          setOrbPhase('idle');
          setLiveErrorMsg('No speech detected — tap Start Live Voice and speak.');
        } else {
          setOrbPhase('error');
          setLiveErrorMsg(reason);
        }
      },
      onEnd: () => {
        setOrbPhase((cur) => (cur === 'listening' ? 'idle' : cur));
      },
    });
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

  const handleSaveAndValidateKey = async (target: ByokProviderId, rawKey: string, customUrl?: string) => {
    setValidatingKey(true);
    setKeyStatusMsg(`Validating ${target} API key...`);
    const check = await AIProviderManager.validateApiKey(target, rawKey, customUrl);
    setValidatingKey(false);
    if (!check.ok) {
      setKeyStatusMsg(check.error || 'Validation failed.');
      return;
    }
    await AIProviderManager.setApiKey(target, rawKey);
    if (target === 'openai') {
      setHasOpenAiKey(true);
      setOpenAiKeyInput('');
    } else if (target === 'gemini') {
      setHasGeminiKey(true);
      setGeminiKeyInput('');
    } else {
      setHasAnyOtherKey(true);
      setAnyKeyInput('');
    }
    const updated = await AIProviderManager.saveSettings({
      provider: target,
      model: AI_PROVIDER_MODELS[target][0].id,
      ...(customUrl ? { customBaseUrl: customUrl } : {}),
    });
    setProviderSettings(updated);
    setKeyStatusMsg(`${target} key validated and connected! Ready for real-time AI talking.`);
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
    setOrbPhase('processing');
    const res = await translateText({
      text: trInput,
      sourceLang: trSourceLang,
      targetLang: trTargetLang,
      isOnline,
    });
    setTrBusy(false);
    setOrbPhase('idle');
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

  if (!open) return null;

  const displayName = userProfile.username?.trim() || 'there';
  const activeKeyMissing =
    (providerSettings.provider === 'openai' && !hasOpenAiKey) ||
    (providerSettings.provider === 'gemini' && !hasGeminiKey);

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
        <header className="pt-[calc(env(safe-area-inset-top)+10px)] px-3 sm:px-4 pb-3 flex items-center justify-between gap-2 border-b border-white/10 backdrop-blur-xl bg-black/25">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                TextToSpeechService.stop();
                SpeechRecognitionService.stopListening();
                setLiveLoopActive(false);
                onClose();
              }}
              aria-label="Back to Vyc Versa"
              className="w-9 h-9 rounded-full flex items-center justify-center bg-white/10 border border-white/15 hover:bg-white/15"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[11px]">
              {isOnline ? <Wifi className="w-3 h-3 text-cyan-400" /> : <WifiOff className="w-3 h-3 text-amber-400" />}
              <span>{providerSettings.provider}</span>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-full bg-white/[0.07] border border-white/12 overflow-x-auto vyc-no-scrollbar">
            {(
              [
                ['chat', 'Chat'],
                ['live', 'AI Live'],
                ['text', 'Text'],
                ['translate', 'Translate'],
                ['pdf', 'PDF'],
                ['history', 'History'],
                ['settings', 'Settings'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setAiTab(id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  aiTab === id ? 'bg-sky-500 text-white shadow-sm' : 'text-white/70 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAutoSpeak((v) => !v);
                if (autoSpeak) TextToSpeechService.stop();
              }}
              aria-label={autoSpeak ? 'Mute AI voice output' : 'Enable AI voice output'}
              className={`w-9 h-9 rounded-full flex items-center justify-center border ${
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
                className="w-9 h-9 rounded-full flex items-center justify-center bg-white/10 border border-white/15 text-white/75"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAiProfileMenu((v) => !v)}
                aria-label="Account profile and AI settings"
                aria-expanded={showAiProfileMenu}
                className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center bg-white/10 border border-white/20"
              >
                {userProfile.avatarDataUrl ? (
                  <img src={userProfile.avatarDataUrl} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-4 h-4" />
                )}
              </button>
              {showAiProfileMenu && (
                <div className="absolute right-0 mt-2 w-44 rounded-2xl p-1.5 bg-[#0B1426]/95 border border-white/15 backdrop-blur-2xl shadow-2xl z-50 space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAiProfileMenu(false);
                      onClose();
                      onOpenProfileMenu();
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium flex items-center gap-2 hover:bg-white/10"
                  >
                    <User className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAiProfileMenu(false);
                      setAiTab('settings');
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium flex items-center gap-2 hover:bg-white/10"
                  >
                    <Settings className="w-3.5 h-3.5 text-cyan-300" />
                    <span>AI Settings</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Honest API Setup Banner if OpenAI/Gemini selected with no key */}
        {activeKeyMissing && aiTab !== 'settings' && (
          <div className="mx-4 mt-3 p-3 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-between gap-2 text-xs">
            <span>
              <strong>{providerSettings.provider === 'openai' ? 'OpenAI' : 'Gemini'}</strong> selected with no API key configured.
            </span>
            <button
              type="button"
              onClick={() => setAiTab('settings')}
              className="px-3 py-1 rounded-xl bg-amber-500 text-black font-semibold shrink-0"
            >
              Open AI Settings
            </button>
          </div>
        )}

        {confirmClearChat && (
          <div className="mx-4 mt-3 p-3 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-between gap-2 text-xs">
            <span>Start a fresh conversation?</span>
            <div className="flex gap-2 shrink-0">
              <button type="button" onClick={() => void handleClearChat()} className="px-3 py-1.5 rounded-xl bg-sky-500 text-white font-semibold">
                New Chat
              </button>
              <button type="button" onClick={() => setConfirmClearChat(false)} className="px-3 py-1.5 rounded-xl bg-white/10 text-white/80">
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
                <div className="min-h-[52vh] flex flex-col items-center justify-center text-center space-y-5 py-4">
                  <AiOrb state={orbPhase} animationsEnabled={animationsEnabled} size="lg" />
                  <div className="space-y-1.5">
                    <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Hello, {displayName}</h1>
                    <p className="text-sm sm:text-base text-sky-200/75">How can I help you today?</p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 max-w-md pt-1">
                    {QUICK_COMMANDS.map((cmd) => (
                      <button
                        key={cmd}
                        type="button"
                        onClick={() => void handleSend(cmd)}
                        className="px-3.5 py-2 rounded-full text-xs font-medium bg-white/[0.08] border border-cyan-400/25 hover:bg-sky-500/20 transition-colors"
                      >
                        {cmd}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setAiTab('live')}
                      className="px-3.5 py-2 rounded-full text-xs font-semibold bg-sky-500/25 border border-cyan-300/45 text-cyan-200 inline-flex items-center gap-1.5"
                    >
                      <Radio className="w-3.5 h-3.5" /> Start Vyc AI Live
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 pb-2">
                  <div className="flex items-center justify-between gap-3 px-2">
                    <div className="flex items-center gap-3">
                      <AiOrb state={orbPhase} animationsEnabled={animationsEnabled} size="sm" />
                      <div>
                        <div className="text-xs font-semibold text-cyan-300">Vyc AI</div>
                        <div className="text-[11px] text-white/60 capitalize">{orbPhase}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAiTab('live')}
                      className="px-3 py-1.5 rounded-full bg-sky-500/20 border border-cyan-400/35 text-xs font-semibold text-cyan-200 inline-flex items-center gap-1.5"
                    >
                      <Radio className="w-3.5 h-3.5" /> AI Live
                    </button>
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
                              <button type="button" onClick={() => void copyToClipboard(m.content)} className="inline-flex items-center gap-1 hover:text-white">
                                <Copy className="w-3 h-3" /> Copy
                              </button>
                              <button type="button" onClick={() => speakResponse(m.content)} className="inline-flex items-center gap-1 hover:text-white">
                                <Volume2 className="w-3 h-3" /> Listen
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const idx = messages.findIndex((x) => x.id === m.id);
                                  const prevUser = [...messages.slice(0, idx)].reverse().find((x) => x.role === 'user');
                                  if (prevUser) void handleSend(prevUser.content);
                                }}
                                className="inline-flex items-center gap-1 hover:text-white"
                              >
                                <RotateCcw className="w-3 h-3" /> Retry
                              </button>
                            </div>
                          )}

                          {pendingAct && !actStatus && (
                            <div className="flex gap-2 pt-1">
                              <button type="button" onClick={() => void handleRunParsedAction(m.id, pendingAct)} className="px-3 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-semibold flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Confirm
                              </button>
                              <button type="button" onClick={() => setActionStatusMap((p) => ({ ...p, [m.id]: 'Cancelled.' }))} className="px-3 py-1.5 rounded-xl bg-white/10 text-white/80 text-xs flex items-center gap-1">
                                <X className="w-3.5 h-3.5" /> Cancel
                              </button>
                            </div>
                          )}

                          {actStatus && <div className="text-[11px] text-cyan-300 font-medium">{actStatus}</div>}

                          {m.action && m.action.status === 'pending' && (
                            <div className="flex gap-2 pt-1">
                              <button type="button" onClick={() => void handleConfirmLegacyAction(m.id, m.action!)} className="px-3 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-semibold">
                                Confirm
                              </button>
                              <button type="button" onClick={() => setActionStatusMap((p) => ({ ...p, [m.action!.id]: 'Cancelled.' }))} className="px-3 py-1.5 rounded-xl bg-white/10 text-white/80 text-xs">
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

          {aiTab === 'live' && (
            <div className="min-h-[68vh] flex flex-col items-center justify-between py-4 space-y-6">
              <div className="text-center space-y-1">
                <div className="text-xs uppercase tracking-[0.22em] text-cyan-300 font-semibold">Vyc AI Live</div>
                <div className="text-sm text-white/75 capitalize">State: {orbPhase}</div>
              </div>

              <AiOrb state={orbPhase} animationsEnabled={animationsEnabled} size="lg" />

              {liveErrorMsg && (
                <div className="w-full max-w-md rounded-2xl p-3 bg-rose-500/15 border border-rose-400/35 text-xs text-rose-200 space-y-2 text-center">
                  <div>{liveErrorMsg}</div>
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLiveErrorMsg(null);
                        setLiveLoopActive(true);
                        startLiveMicTurn();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-sky-500 text-white font-semibold"
                    >
                      Retry Voice
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLiveErrorMsg(null);
                        setOrbPhase('idle');
                        setAiTab('chat');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/10 text-white"
                    >
                      Use Text Chat
                    </button>
                  </div>
                </div>
              )}

              {liveTranscripts.length > 0 && (
                <div className="w-full max-w-lg max-h-44 overflow-y-auto space-y-2 rounded-2xl p-3 bg-white/[0.06] border border-white/10 text-xs">
                  {liveTranscripts.slice(-6).map((item, i) => (
                    <div key={i} className={item.role === 'user' ? 'text-cyan-200' : 'text-white/90'}>
                      <strong>{item.role === 'user' ? 'You: ' : 'Vyc AI: '}</strong>
                      {item.text}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={async () => {
                    if (liveLoopActive) {
                      setLiveLoopActive(false);
                      webrtcRef.current?.disconnect();
                      webrtcRef.current = null;
                      sentenceStreamerRef.current?.cancel();
                      interruptAi();
                    } else {
                      setLiveLoopActive(true);
                      if (providerSettings.provider === 'openai' && isOnline) {
                        const oKey = await AIProviderManager.getApiKey('openai');
                        if (oKey) {
                          try {
                            const rtc = new OpenAIRealtimeWebRTCSession();
                            webrtcRef.current = rtc;
                            await rtc.connect({
                              apiKey: oKey,
                              onState: (s) => setOrbPhase(s),
                              onTranscript: (role, text) =>
                                setLiveTranscripts((prev) => [...prev, { role, text }]),
                            });
                            return;
                          } catch {
                            webrtcRef.current = null;
                            // Fallback cleanly to sentence-streaming voice loop
                          }
                        }
                      }
                      void startLiveMicTurn();
                    }
                  }}
                  className={`px-6 py-3.5 rounded-full font-semibold text-sm flex items-center gap-2 transition-colors ${
                    liveLoopActive ? 'bg-rose-500 text-white' : 'bg-sky-500 text-white'
                  }`}
                >
                  {liveLoopActive ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {liveLoopActive ? 'End Live Session' : 'Start Live Voice'}
                </button>

                {(orbPhase === 'speaking' || orbPhase === 'processing') && (
                  <button
                    type="button"
                    onClick={() => {
                      webrtcRef.current?.interrupt();
                      sentenceStreamerRef.current?.cancel();
                      interruptAi();
                      if (liveLoopActive && !webrtcRef.current) void startLiveMicTurn();
                    }}
                    className="px-4 py-3.5 rounded-full bg-amber-500 text-black font-semibold text-xs"
                  >
                    Interrupt
                  </button>
                )}
              </div>
            </div>
          )}

          {aiTab === 'history' && (
            <div className="space-y-3 rounded-3xl p-4 bg-white/[0.06] border border-white/12">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <History className="w-4 h-4 text-cyan-400" /> AI Conversation History
                </h2>
                <button type="button" onClick={() => void handleClearChat()} className="px-3 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-semibold">
                  + New Conversation
                </button>
              </div>
              {conversations.length === 0 ? (
                <div className="text-xs text-white/60 py-4">No saved conversations yet.</div>
              ) : (
                conversations.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={async () => {
                      setActiveConvId(c.id);
                      setMessages(await aiService.listMessages(c.id));
                      setAiTab('chat');
                    }}
                    className={`w-full text-left p-3 rounded-2xl border transition-colors ${
                      c.id === activeConvId ? 'bg-sky-500/20 border-cyan-400/50' : 'bg-white/[0.04] border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">{c.title}</div>
                    <div className="text-[11px] text-white/55">{new Date(c.updatedAt).toLocaleString()}</div>
                  </button>
                ))
              )}
            </div>
          )}

          {aiTab === 'settings' && (
            <div className="space-y-4 rounded-3xl p-4 bg-white/[0.06] border border-white/12">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold flex items-center gap-2">
                  <Settings className="w-4 h-4 text-cyan-400" /> AI Provider &amp; Voice Settings (BYOK)
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] text-cyan-300">
                  <ShieldCheck className="w-3.5 h-3.5" /> Encrypted Storage
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['vyc-hybrid', 'openai', 'gemini', 'groq', 'openrouter', 'anthropic', 'custom-openai'] as AiProviderId[]).map((pid) => (
                  <button
                    key={pid}
                    type="button"
                    onClick={async () => {
                      const updated = await AIProviderManager.saveSettings({
                        provider: pid,
                        model: AI_PROVIDER_MODELS[pid][0].id,
                      });
                      setProviderSettings(updated);
                    }}
                    className={`py-2 px-2 rounded-xl text-[11px] font-semibold border capitalize ${
                      providerSettings.provider === pid
                        ? 'bg-sky-500 text-white border-transparent'
                        : 'bg-white/5 border-white/10 text-white/80'
                    }`}
                  >
                    {pid === 'vyc-hybrid' ? 'Vyc Hybrid' : pid === 'custom-openai' ? 'Custom API' : pid}
                  </button>
                ))}
              </div>

              {/* Universal Quick Connect Any API Key */}
              <div className="p-3 rounded-2xl bg-sky-500/10 border border-cyan-400/25 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-cyan-300">Quick Connect Any API Key</span>
                  <span className="text-[11px] opacity-75">
                    {hasAnyOtherKey ? 'Connected' : 'Auto-detects provider'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="password"
                    value={anyKeyInput}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAnyKeyInput(val);
                      if (val.trim().length >= 4) {
                        setAnyKeyProvider(detectProviderFromApiKey(val));
                      }
                    }}
                    placeholder="Paste any API key (gsk_, sk-or-, sk-ant-, AIza, sk-...)"
                    className="flex-1 min-w-[180px] rounded-xl px-3 py-2 text-xs bg-black/40 border border-white/15 outline-none"
                  />
                  <select
                    aria-label="Provider type"
                    value={anyKeyProvider}
                    onChange={(e) => setAnyKeyProvider(e.target.value as ByokProviderId)}
                    className="rounded-xl px-2.5 py-2 text-xs bg-black/50 border border-white/15"
                  >
                    <option value="groq" className="bg-slate-900">Groq</option>
                    <option value="openrouter" className="bg-slate-900">OpenRouter</option>
                    <option value="anthropic" className="bg-slate-900">Anthropic</option>
                    <option value="openai" className="bg-slate-900">OpenAI</option>
                    <option value="gemini" className="bg-slate-900">Gemini</option>
                    <option value="custom-openai" className="bg-slate-900">Custom URL</option>
                  </select>
                  <button
                    type="button"
                    disabled={validatingKey}
                    onClick={() => void handleSaveAndValidateKey(anyKeyProvider, anyKeyInput, providerSettings.customBaseUrl)}
                    className="px-3 py-2 rounded-xl bg-sky-500 text-white text-xs font-semibold"
                  >
                    Connect
                  </button>
                </div>
                {anyKeyProvider === 'custom-openai' && (
                  <input
                    type="url"
                    value={providerSettings.customBaseUrl || ''}
                    onChange={async (e) => {
                      setProviderSettings(await AIProviderManager.saveSettings({ customBaseUrl: e.target.value }));
                    }}
                    placeholder="Custom OpenAI-compatible Base URL (e.g. https://api.deepseek.com/v1)"
                    className="w-full rounded-xl px-3 py-2 text-xs bg-black/40 border border-white/15 outline-none"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-white/70">Active Model</label>
                <select
                  aria-label="Select AI Model"
                  value={providerSettings.model}
                  onChange={async (e) => {
                    setProviderSettings(await AIProviderManager.saveSettings({ model: e.target.value }));
                  }}
                  className="w-full rounded-xl px-3 py-2 text-xs bg-black/50 border border-white/15"
                >
                  {AI_PROVIDER_MODELS[providerSettings.provider].map((m) => (
                    <option key={m.id} value={m.id} className="bg-slate-900">
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* OpenAI Key */}
              <div className="p-3 rounded-2xl bg-black/35 border border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-cyan-400" /> OpenAI API Key
                  </span>
                  <span className={hasOpenAiKey ? 'text-emerald-400' : 'text-white/55'}>
                    {hasOpenAiKey ? 'Configured' : 'Not set'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={openAiKeyInput}
                    onChange={(e) => setOpenAiKeyInput(e.target.value)}
                    placeholder="sk-..."
                    className="flex-1 rounded-xl px-3 py-2 text-xs bg-white/5 border border-white/15 outline-none"
                  />
                  <button
                    type="button"
                    disabled={validatingKey}
                    onClick={() => void handleSaveAndValidateKey('openai', openAiKeyInput)}
                    className="px-3 py-2 rounded-xl bg-sky-500 text-white text-xs font-semibold"
                  >
                    Validate
                  </button>
                  {hasOpenAiKey && (
                    <button
                      type="button"
                      onClick={async () => {
                        await AIProviderManager.removeApiKey('openai');
                        setHasOpenAiKey(false);
                        setKeyStatusMsg('OpenAI key removed.');
                      }}
                      className="px-3 py-2 rounded-xl bg-rose-500/20 text-rose-300 text-xs"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {/* Gemini Key */}
              <div className="p-3 rounded-2xl bg-black/35 border border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-cyan-400" /> Google Gemini API Key
                  </span>
                  <span className={hasGeminiKey ? 'text-emerald-400' : 'text-white/55'}>
                    {hasGeminiKey ? 'Configured' : 'Not set'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    value={geminiKeyInput}
                    onChange={(e) => setGeminiKeyInput(e.target.value)}
                    placeholder="AIza..."
                    className="flex-1 rounded-xl px-3 py-2 text-xs bg-white/5 border border-white/15 outline-none"
                  />
                  <button
                    type="button"
                    disabled={validatingKey}
                    onClick={() => void handleSaveAndValidateKey('gemini', geminiKeyInput)}
                    className="px-3 py-2 rounded-xl bg-sky-500 text-white text-xs font-semibold"
                  >
                    Validate
                  </button>
                  {hasGeminiKey && (
                    <button
                      type="button"
                      onClick={async () => {
                        await AIProviderManager.removeApiKey('gemini');
                        setHasGeminiKey(false);
                        setKeyStatusMsg('Gemini key removed.');
                      }}
                      className="px-3 py-2 rounded-xl bg-rose-500/20 text-rose-300 text-xs"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {/* Voice & Language Preferences */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <label className="text-white/70">Voice / Response Language</label>
                  <select
                    aria-label="Response language"
                    value={providerSettings.responseLanguage}
                    onChange={async (e) => {
                      setProviderSettings(await AIProviderManager.saveSettings({ responseLanguage: e.target.value }));
                    }}
                    className="w-full rounded-xl px-3 py-2 bg-black/50 border border-white/15"
                  >
                    <option value="en-US" className="bg-slate-900">English (US)</option>
                    <option value="hi-IN" className="bg-slate-900">Hindi (India)</option>
                    <option value="te-IN" className="bg-slate-900">Telugu (India)</option>
                    <option value="es-ES" className="bg-slate-900">Spanish</option>
                    <option value="fr-FR" className="bg-slate-900">French</option>
                    <option value="de-DE" className="bg-slate-900">German</option>
                    <option value="ja-JP" className="bg-slate-900">Japanese</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-white/70">Speech Speed ({providerSettings.speechSpeed.toFixed(1)}x)</label>
                  <input
                    type="range"
                    min={0.7}
                    max={1.5}
                    step={0.1}
                    value={providerSettings.speechSpeed}
                    onChange={async (e) => {
                      setProviderSettings(await AIProviderManager.saveSettings({ speechSpeed: Number(e.target.value) }));
                    }}
                    className="w-full"
                  />
                </div>
              </div>

              {keyStatusMsg && (
                <div className="p-2.5 rounded-xl bg-white/10 text-xs text-cyan-200">{keyStatusMsg}</div>
              )}
            </div>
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
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={trBusy}
                  onClick={() => void handleTranslate()}
                  className="px-4 py-2 rounded-xl bg-sky-500 text-white text-xs font-semibold"
                >
                  {trBusy ? 'Translating...' : 'Translate'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    SpeechRecognitionService.startListening({
                      lang: trSourceLang === 'auto' ? 'en-US' : trSourceLang,
                      onResult: (txt) => setTrInput((p) => `${p ? `${p} ` : ''}${txt}`),
                      onError: (msg) => setTrError(msg),
                    });
                  }}
                  className="px-3 py-2 rounded-xl bg-white/10 text-xs inline-flex items-center gap-1"
                >
                  <Mic className="w-3.5 h-3.5" /> Dictate
                </button>
              </div>
              {trError && <div className="text-xs text-rose-400">{trError}</div>}
              {trOutput && (
                <div className="rounded-2xl p-3 bg-black/40 border border-white/10 text-xs space-y-2">
                  <div className="whitespace-pre-wrap">{trOutput}</div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button type="button" onClick={() => void copyToClipboard(trOutput)} className="inline-flex items-center gap-1 text-cyan-300">
                      <Copy className="w-3 h-3" /> Copy
                    </button>
                    <button
                      type="button"
                      onClick={() => TextToSpeechService.speak(trOutput, { lang: trTargetLang, rate: providerSettings.speechSpeed })}
                      className="inline-flex items-center gap-1 text-cyan-300"
                    >
                      <Volume2 className="w-3 h-3" /> Pronounce
                    </button>
                    <button
                      type="button"
                      onClick={() => void shareContent('Vyc AI Translation', trOutput)}
                      className="inline-flex items-center gap-1 text-cyan-300"
                    >
                      <Share2 className="w-3 h-3" /> Share
                    </button>
                  </div>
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
                  <button type="button" onClick={() => downloadText(pdfReport.summary, `${pdfReport.fileName}-summary.txt`)} className="inline-flex items-center gap-1 text-cyan-300">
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
              <label className="w-10 h-10 rounded-full flex items-center justify-center bg-white/10 hover:bg-white/15 cursor-pointer shrink-0" title="Attach image, PDF, or text file">
                <Paperclip className="w-4 h-4" />
                <input type="file" accept="image/*,application/pdf,.pdf,.txt,.md,.json,.csv" className="hidden" onChange={handleAttachmentPick} />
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
                onClick={startLiveMicTurn}
                aria-label="Voice input"
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  orbPhase === 'listening' ? 'bg-cyan-400 text-slate-950 animate-pulse' : 'bg-white/10 hover:bg-white/15'
                }`}
              >
                <Mic className="w-4 h-4" />
              </button>

              {orbPhase === 'processing' ? (
                <button type="button" onClick={interruptAi} aria-label="Stop" className="w-10 h-10 rounded-full flex items-center justify-center bg-rose-500 text-white shrink-0">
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
