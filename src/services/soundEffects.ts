export type NotificationSoundId = 'web-pulse' | 'default' | 'cyber-ping' | 'soft-bell' | 'silent';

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
    val === 'silent'
  );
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
      default:
        break;
    }
  } catch {
    // Audio playback may be blocked prior to user interaction or unavailable in tests
  }
}
