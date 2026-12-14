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
