export type VoiceRecognitionCallbacks = {
  lang?: string;
  onStart?: () => void;
  onResult: (transcript: string) => void;
  onError: (reason: string) => void;
  onEnd?: () => void;
};

interface SpeechRecInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onerror: (ev?: { error?: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

let activeRecognition: SpeechRecInstance | null = null;

export const SpeechRecognitionService = {
  requestNativeAudioPermission(): boolean {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as { VycAppBridge?: { requestAudioPermission?: () => boolean } };
    if (w.VycAppBridge?.requestAudioPermission) {
      return w.VycAppBridge.requestAudioPermission();
    }
    return true;
  },

  isSupported(): boolean {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  },

  startListening(cb: VoiceRecognitionCallbacks): boolean {
    if (typeof window === 'undefined') {
      cb.onError('Speech recognition is unavailable outside browser context.');
      return false;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      cb.onError('Speech recognition is not supported on this device/WebView.');
      return false;
    }

    this.requestNativeAudioPermission();
    this.stopListening();

    try {
      const rec = new Rec();
      rec.lang = cb.lang || 'en-US';
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (ev) => {
        const transcript = Array.from(ev.results)
          .map((r) => r[0]?.transcript || '')
          .join(' ')
          .trim();
        if (transcript) {
          cb.onResult(transcript);
        }
      };
      rec.onerror = (ev) => {
        activeRecognition = null;
        const code = ev?.error || 'unknown';
        const message =
          code === 'not-allowed' || code === 'service-not-allowed'
            ? 'Microphone permission denied. Please grant mic access in device settings.'
            : code === 'no-speech'
              ? 'No speech detected. Tap the mic and speak clearly.'
              : code === 'network'
                ? 'Speech recognition network error.'
                : `Voice capture error (${code}).`;
        cb.onError(message);
      };
      rec.onend = () => {
        activeRecognition = null;
        cb.onEnd?.();
      };
      activeRecognition = rec;
      cb.onStart?.();
      rec.start();
      return true;
    } catch (err) {
      activeRecognition = null;
      cb.onError(err instanceof Error ? err.message : 'Unable to start microphone.');
      return false;
    }
  },

  stopListening(): void {
    if (!activeRecognition) return;
    try {
      activeRecognition.abort();
    } catch {
      // ignore
    }
    activeRecognition = null;
  },

  async recordAndTranscribeOpenAi(apiKey: string, lang?: string): Promise<string> {
    this.requestNativeAudioPermission();
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      throw new Error('Audio recording is not supported on this device.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(stream);
    const audioBlob = await new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onerror = () => reject(new Error('Audio recording failed.'));
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
      };
      recorder.start();
      setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, 4500);
    });

    const form = new FormData();
    form.append('file', audioBlob, 'voice.webm');
    form.append('model', 'whisper-1');
    if (lang) form.append('language', lang.split('-')[0]);

    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
    if (!res.ok) {
      throw new Error(`OpenAI Whisper failed (HTTP ${res.status}).`);
    }
    const json = (await res.json()) as { text?: string };
    return (json.text || '').trim();
  },
};

export const TextToSpeechService = {
  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  },

  speak(
    text: string,
    opts?: {
      lang?: string;
      rate?: number;
      onStart?: () => void;
      onEnd?: () => void;
      onError?: () => void;
    }
  ): boolean {
    if (!this.isSupported() || !text.trim()) return false;
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(text);
      if (opts?.lang) utt.lang = opts.lang;
      if (opts?.rate) utt.rate = Math.max(0.6, Math.min(2.0, opts.rate));
      utt.onstart = () => opts?.onStart?.();
      utt.onend = () => opts?.onEnd?.();
      utt.onerror = () => opts?.onError?.();
      window.speechSynthesis.speak(utt);
      return true;
    } catch {
      opts?.onError?.();
      return false;
    }
  },

  stop(): void {
    if (!this.isSupported()) return;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  },
};

/**
 * Low-latency sentence-by-sentence TTS streamer for ANY AI provider (Gemini, Groq,
 * OpenRouter, Anthropic, Custom OpenAI, Vyc Hybrid) during real-time talking sessions.
 */
export class SentenceSpeechStreamer {
  private spokenLen = 0;
  private queue: string[] = [];
  private speaking = false;
  private cancelled = false;
  private finishedStream = false;
  private opts: {
    lang?: string;
    rate?: number;
    onSpeakingStart?: () => void;
    onAllDone?: () => void;
  };

  constructor(opts: {
    lang?: string;
    rate?: number;
    onSpeakingStart?: () => void;
    onAllDone?: () => void;
  }) {
    this.opts = opts;
  }

  pushPartialText(fullText: string): void {
    if (this.cancelled) return;
    const unseen = fullText.slice(this.spokenLen);
    const match = unseen.match(/^([\s\S]*?[.!?\n])(?:\s+|$)/);
    if (match && match[1].trim().length >= 2) {
      const sentence = match[1].trim();
      this.spokenLen += match[0].length;
      this.queue.push(sentence);
      this.drain();
    }
  }

  finish(fullText: string): void {
    if (this.cancelled) return;
    this.finishedStream = true;
    const rem = fullText.slice(this.spokenLen).trim();
    if (rem) {
      this.spokenLen = fullText.length;
      this.queue.push(rem);
    }
    if (!this.speaking && this.queue.length === 0) {
      this.opts.onAllDone?.();
    } else {
      this.drain();
    }
  }

  cancel(): void {
    this.cancelled = true;
    this.queue = [];
    this.speaking = false;
    TextToSpeechService.stop();
  }

  private drain(): void {
    if (this.cancelled || this.speaking || this.queue.length === 0) return;
    if (!TextToSpeechService.isSupported()) {
      this.queue = [];
      if (this.finishedStream) this.opts.onAllDone?.();
      return;
    }
    const nextSentence = this.queue.shift()!;
    this.speaking = true;
    this.opts.onSpeakingStart?.();
    const utt = new SpeechSynthesisUtterance(nextSentence);
    if (this.opts.lang) utt.lang = this.opts.lang;
    if (this.opts.rate) utt.rate = Math.max(0.6, Math.min(2.0, this.opts.rate));
    utt.onend = () => {
      this.speaking = false;
      if (this.queue.length > 0 && !this.cancelled) {
        this.drain();
      } else if (this.finishedStream && !this.cancelled) {
        this.opts.onAllDone?.();
      }
    };
    utt.onerror = () => {
      this.speaking = false;
      if (this.queue.length > 0 && !this.cancelled) {
        this.drain();
      } else if (this.finishedStream && !this.cancelled) {
        this.opts.onAllDone?.();
      }
    };
    window.speechSynthesis.speak(utt);
  }
}

/**
 * Full-duplex WebRTC Realtime Voice Session for OpenAI Realtime API.
 */
export class OpenAIRealtimeWebRTCSession {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private stream: MediaStream | null = null;
  private audioEl: HTMLAudioElement | null = null;

  async connect(opts: {
    apiKey: string;
    instructions?: string;
    onTranscript?: (role: 'user' | 'assistant', text: string) => void;
    onState?: (state: 'listening' | 'speaking' | 'error') => void;
    onError?: (msg: string) => void;
  }): Promise<void> {
    SpeechRecognitionService.requestNativeAudioPermission();
    if (typeof RTCPeerConnection === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('WebRTC audio is not supported on this browser/WebView.');
    }

    const pc = new RTCPeerConnection();
    this.pc = pc;

    const audioEl = document.createElement('audio');
    audioEl.autoplay = true;
    this.audioEl = audioEl;
    pc.ontrack = (e) => {
      audioEl.srcObject = e.streams[0];
    };

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.stream = stream;
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));

    const dc = pc.createDataChannel('oai-events');
    this.dc = dc;
    let assistantBuf = '';
    dc.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as {
          type?: string;
          delta?: string;
          transcript?: string;
        };
        if (msg.type === 'input_audio_buffer.speech_started') {
          opts.onState?.('listening');
        } else if (msg.type === 'response.audio_transcript.delta' && msg.delta) {
          assistantBuf += msg.delta;
          opts.onState?.('speaking');
        } else if (msg.type === 'response.audio_transcript.done') {
          if (assistantBuf.trim()) {
            opts.onTranscript?.('assistant', assistantBuf.trim());
          }
          assistantBuf = '';
          opts.onState?.('listening');
        } else if (msg.type === 'conversation.item.input_audio_transcription.completed' && msg.transcript) {
          opts.onTranscript?.('user', msg.transcript.trim());
        }
      } catch {
        // ignore non-JSON events
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    const sdpRes = await fetch(
      'https://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-12-17',
      {
        method: 'POST',
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${opts.apiKey}`,
          'Content-Type': 'application/sdp',
        },
      }
    );

    if (!sdpRes.ok) {
      this.disconnect();
      throw new Error(`OpenAI Realtime rejected connection (HTTP ${sdpRes.status}).`);
    }

    const answerSdp = await sdpRes.text();
    await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
    opts.onState?.('listening');
  }

  interrupt(): void {
    if (this.dc && this.dc.readyState === 'open') {
      try {
        this.dc.send(JSON.stringify({ type: 'response.cancel' }));
      } catch {
        // ignore
      }
    }
  }

  disconnect(): void {
    try {
      this.dc?.close();
      this.pc?.close();
      this.stream?.getTracks().forEach((t) => t.stop());
      if (this.audioEl) {
        this.audioEl.srcObject = null;
      }
    } catch {
      // ignore
    }
    this.dc = null;
    this.pc = null;
    this.stream = null;
    this.audioEl = null;
  }
}
