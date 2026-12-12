export type NotificationSoundId = 'web-pulse' | 'default' | 'cyber-ping' | 'soft-bell' | 'custom' | 'silent';

export interface CustomNotificationAudio {
  name: string;
  mime: string;
  dataUrl: string;
}

const CUSTOM_AUDIO_STORAGE_KEY = 'vyc_versa_custom_notif_audio_v1';
const MAX_CUSTOM_AUDIO_BYTES = 5 * 1024 * 1024; // 5 MB limit

export interface NotificationSoundOption {
  id: NotificationSoundId;
  name: string;
  description: string;
}

export const NOTIFICATION_SOUND_OPTIONS: NotificationSoundOption[] = [
  {
    id: 'web-pulse',
    name: 'Web Shooter Pulse',
    description: 'Signature Spider-Man dual-zip chime',
  },
  {
    id: 'default',
    name: 'Crystal Chime',
    description: 'Clean two-note utility alert tone',
  },
  {
    id: 'cyber-ping',
    name: 'Cyber Ping',
    description: 'Crisp futuristic harmonic pulse',
  },
  {
    id: 'soft-bell',
    name: 'Soft Studio Bell',
    description: 'Gentle ambient resonance',
  },
  {
    id: 'custom',
    name: 'Custom Audio File',
    description: 'Use your own MP3, WAV, OGG, or M4A tone',
  },
  {
    id: 'silent',
    name: 'Silent',
    description: 'Visual banners only with no audio',
  },
];

export const DEFAULT_NOTIFICATION_SOUND: NotificationSoundId = 'web-pulse';

export function isValidNotificationSound(val: unknown): val is NotificationSoundId {
  return (
    val === 'web-pulse' ||
    val === 'default' ||
    val === 'cyber-ping' ||
    val === 'soft-bell' ||
    val === 'custom' ||
    val === 'silent'
  );
}

export function getCustomAudioInfo(): CustomNotificationAudio | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CUSTOM_AUDIO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CustomNotificationAudio;
    if (parsed?.dataUrl && parsed?.name) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function clearCustomAudio(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CUSTOM_AUDIO_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export async function validateAndSaveCustomAudio(file: File): Promise<{ ok: boolean; audio?: CustomNotificationAudio; error?: string }> {
  const lower = file.name.toLowerCase();
  const isAudioType =
    (file.type && file.type.startsWith('audio/')) ||
    /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/.test(lower);
  if (!isAudioType) {
    return { ok: false, error: 'Unsupported file format. Choose MP3, WAV, OGG, M4A, AAC, or FLAC.' };
  }
  if (file.size > MAX_CUSTOM_AUDIO_BYTES) {
    return { ok: false, error: 'Audio file exceeds the 5 MB size limit.' };
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read audio file.'));
    reader.readAsDataURL(file);
  });
  const payload: CustomNotificationAudio = {
    name: file.name,
    mime: file.type || 'audio/mpeg',
    dataUrl,
  };
  try {
    window.localStorage.setItem(CUSTOM_AUDIO_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    return { ok: false, error: 'Browser storage full — try a smaller audio clip under 2 MB.' };
  }
  return { ok: true, audio: payload };
}

let sharedAudioCtx: AudioContext | null = null;
let lastPlayedAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function scheduleTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  startOffsetSec: number,
  durationSec: number,
  type: OscillatorType,
  peakGain: number
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playNotificationSound(
  soundId: NotificationSoundId = DEFAULT_NOTIFICATION_SOUND,
  forceTest = false
): void {
  if (soundId === 'silent') return;
  const nowMs = Date.now();
  if (!forceTest && nowMs - lastPlayedAt < 350) return;
  lastPlayedAt = nowMs;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (soundId) {
      case 'web-pulse':
        // Quick web-zip sweep followed by bright harmonic snap
        scheduleTone(ctx, 520, 1280, 0, 0.09, 'triangle', 0.14);
        scheduleTone(ctx, 784, 1568, 0.085, 0.14, 'sine', 0.16);
        scheduleTone(ctx, 1175, 1175, 0.17, 0.22, 'sine', 0.12);
        break;
      case 'default':
        scheduleTone(ctx, 880, 880, 0, 0.13, 'sine', 0.14);
        scheduleTone(ctx, 1174.66, 1174.66, 0.11, 0.2, 'sine', 0.13);
        break;
      case 'cyber-ping':
        scheduleTone(ctx, 987.77, 1318.51, 0, 0.18, 'sine', 0.15);
        scheduleTone(ctx, 1480, 1480, 0.12, 0.24, 'triangle', 0.08);
        break;
      case 'soft-bell':
        scheduleTone(ctx, 698.46, 698.46, 0, 0.36, 'sine', 0.16);
        scheduleTone(ctx, 1046.5, 1046.5, 0.04, 0.28, 'sine', 0.07);
        break;
      case 'custom': {
        const custom = getCustomAudioInfo();
        if (custom?.dataUrl && typeof Audio !== 'undefined') {
          const audio = new Audio(custom.dataUrl);
          void audio.play().catch(() => {
            scheduleTone(ctx, 880, 880, 0, 0.13, 'sine', 0.14);
          });
        } else {
          scheduleTone(ctx, 880, 880, 0, 0.13, 'sine', 0.14);
        }
        break;
      }
      default:
        break;
    }
  } catch {
    // Audio playback may be blocked prior to user interaction or unavailable in tests
  }
}
