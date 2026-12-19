import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Calculator,
  ChevronUp,
  Clock,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  QrCode,
  Sparkles,
  Wrench,
} from 'lucide-react';

export const ONBOARDING_COMPLETED_KEY = 'vyc_onboarding_completed_v1';

interface IntroductionExperienceProps {
  open: boolean;
  animationsEnabled?: boolean;
  onComplete: () => void;
  onOpenAuth: () => void;
}

const FLOATING_ICONS = [
  { Icon: Calculator, color: 'from-sky-400 to-blue-600', x: -110, y: -155, delay: 0 },
  { Icon: QrCode, color: 'from-cyan-400 to-teal-600', x: 105, y: -145, delay: 0.15 },
  { Icon: ImageIcon, color: 'from-indigo-400 to-purple-600', x: -135, y: -55, delay: 0.25 },
  { Icon: FileText, color: 'from-rose-400 to-pink-600', x: 130, y: -45, delay: 0.35 },
  { Icon: FolderOpen, color: 'from-amber-400 to-orange-500', x: -92, y: 115, delay: 0.45 },
  { Icon: Clock, color: 'from-emerald-400 to-teal-600', x: 96, y: 120, delay: 0.55 },
  { Icon: Sparkles, color: 'from-cyan-300 to-sky-600', x: 0, y: -185, delay: 0.2 },
];

export const IntroductionExperience: React.FC<IntroductionExperienceProps> = ({
  open,
  animationsEnabled = true,
  onComplete,
  onOpenAuth,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [orbExpanded, setOrbExpanded] = useState(false);

  if (!open) return null;

  const finishOnboarding = () => {
    try {
      localStorage.setItem(ONBOARDING_COMPLETED_KEY, '1');
    } catch {
      // ignore storage errors
    }
    onComplete();
  };

  return (
    <motion.div
      initial={animationsEnabled ? { opacity: 0 } : { opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={animationsEnabled ? { opacity: 0 } : { opacity: 0 }}
      className="fixed inset-0 z-[70] flex flex-col justify-between overflow-hidden select-none text-slate-900"
      style={{
        background:
          'radial-gradient(circle at 50% 24%, #E0F7FA 0%, #DCEAE2 36%, #AECDCB 72%, #7BA3A8 100%)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Vyc Versa"
    >
      {/* Subtle ocean ambient glow rings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[520px] rounded-full opacity-55"
        style={{
          background: 'radial-gradient(circle, rgba(56,189,248,0.38) 0%, rgba(14,165,233,0.08) 55%, transparent 72%)',
          filter: 'blur(26px)',
        }}
      />

      {/* Top Skip control */}
      <div className="relative z-20 pt-[calc(env(safe-area-inset-top)+14px)] px-5 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          {[1, 2, 3, 4].map((dot) => (
            <span
              key={dot}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                step === dot ? 'w-6 bg-slate-900' : 'w-1.5 bg-slate-900/25'
              }`}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={finishOnboarding}
          className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/55 backdrop-blur-md border border-white/70 text-slate-800 hover:bg-white/80"
        >
          Skip
        </button>
      </div>

      {/* Center Stage */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="intro-1"
              initial={animationsEnabled ? { opacity: 0, y: 18 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animationsEnabled ? { opacity: 0, y: -18 } : undefined}
              className="relative flex flex-col items-center justify-center space-y-8 w-full max-w-sm"
            >
              {/* Floating colorful tool icons */}
              <div className="relative w-64 h-64 flex items-center justify-center">
                {FLOATING_ICONS.map(({ Icon, color, x, y, delay }, idx) => (
                  <motion.div
                    key={idx}
                    initial={animationsEnabled ? { opacity: 0, scale: 0.4, x: 0, y: 0 } : { opacity: 1, x, y }}
                    animate={
                      animationsEnabled
                        ? {
                            opacity: 1,
                            scale: 1,
                            x,
                            y: [y - 5, y + 6, y - 5],
                          }
                        : { opacity: 1, x, y }
                    }
                    transition={
                      animationsEnabled
                        ? {
                            opacity: { duration: 0.5, delay },
                            scale: { duration: 0.5, delay },
                            y: { duration: 3.4 + idx * 0.25, repeat: Infinity, ease: 'easeInOut' },
                          }
                        : { duration: 0 }
                    }
                    className={`absolute w-11 h-11 rounded-full bg-gradient-to-br ${color} text-white flex items-center justify-center shadow-lg border border-white/65`}
                  >
                    <Icon className="w-5 h-5" />
                  </motion.div>
                ))}

                {/* Central Liquid-Glass Orb */}
                <motion.button
                  type="button"
                  onClick={() => setStep(2)}
                  aria-label="Tap orb to continue"
                  animate={animationsEnabled ? { scale: [1, 1.06, 1] } : undefined}
                  transition={animationsEnabled ? { duration: 3.2, repeat: Infinity, ease: 'easeInOut' } : undefined}
                  className="relative w-28 h-28 rounded-full flex items-center justify-center border border-white/85 shadow-[0_14px_40px_rgba(14,165,233,0.38),inset_0_2px_10px_rgba(255,255,255,0.9)] cursor-pointer"
                  style={{
                    background:
                      'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.95) 0%, rgba(125,211,252,0.72) 45%, rgba(14,165,233,0.55) 100%)',
                    backdropFilter: 'blur(18px)',
                  }}
                >
                  <Sparkles className="w-8 h-8 text-sky-900" />
                </motion.button>
              </div>

              <div className="space-y-2">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                  A new era of software is here.
                </h1>
                <p className="text-sm text-slate-700">
                  Intelligent tools, live AI voice, and files unified in one workspace.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/75 backdrop-blur-md border border-white/90 text-xs font-semibold text-slate-900 shadow-md"
              >
                <ChevronUp className="w-4 h-4" /> Tap or swipe up to enter
              </button>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="intro-2"
              initial={animationsEnabled ? { opacity: 0, scale: 0.94 } : false}
              animate={{ opacity: 1, scale: 1 }}
              exit={animationsEnabled ? { opacity: 0, scale: 1.04 } : undefined}
              className="flex flex-col items-center space-y-7 max-w-sm"
            >
              <motion.button
                type="button"
                onClick={() => {
                  setOrbExpanded(true);
                  setTimeout(() => setStep(3), 420);
                }}
                animate={
                  orbExpanded
                    ? { scale: 1.32 }
                    : animationsEnabled
                      ? { scale: [1, 1.05, 1] }
                      : { scale: 1 }
                }
                transition={{ duration: orbExpanded ? 0.35 : 3, repeat: orbExpanded ? 0 : Infinity }}
                className="relative w-36 h-36 rounded-full flex flex-col items-center justify-center border-2 border-white/90 shadow-[0_0_55px_rgba(14,165,233,0.48),inset_0_3px_14px_rgba(255,255,255,0.95)] cursor-pointer"
                style={{
                  background:
                    'radial-gradient(circle at 30% 25%, #FFFFFF 0%, #BAE6FD 36%, #38BDF8 74%, #0284C7 100%)',
                }}
              >
                <span className="text-sm font-black tracking-[0.22em] text-slate-900">VYC</span>
                <span className="text-[10px] font-bold tracking-[0.28em] text-sky-900">VERSA</span>
              </motion.button>

              <div className="space-y-2">
                <h2 className="text-2xl font-bold text-slate-900">Touch the Vyc Orb</h2>
                <p className="text-sm text-slate-700">
                  Fluid glass intelligence built to run tools, answer questions, and organize your files.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-slate-900 text-white text-sm font-semibold shadow-lg"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="intro-3"
              initial={animationsEnabled ? { opacity: 0, y: 16 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animationsEnabled ? { opacity: 0, y: -16 } : undefined}
              className="flex flex-col items-center space-y-6 max-w-sm"
            >
              <div className="relative w-56 h-48 flex items-center justify-center">
                {FLOATING_ICONS.slice(0, 6).map(({ Icon, color, x, y }, idx) => (
                  <motion.div
                    key={idx}
                    animate={
                      animationsEnabled
                        ? { x: x * 0.72, y: [y * 0.65 - 4, y * 0.65 + 4, y * 0.65 - 4] }
                        : { x: x * 0.72, y: y * 0.65 }
                    }
                    transition={animationsEnabled ? { duration: 3 + idx * 0.2, repeat: Infinity } : undefined}
                    className={`absolute w-10 h-10 rounded-full bg-gradient-to-br ${color} text-white flex items-center justify-center shadow-md border border-white/70`}
                  >
                    <Icon className="w-4 h-4" />
                  </motion.div>
                ))}
                <div className="w-20 h-20 rounded-full bg-white/85 backdrop-blur-xl border border-white flex items-center justify-center shadow-xl">
                  <Layers className="w-7 h-7 text-sky-700" />
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="text-3xl font-bold tracking-tight text-slate-900">Meet Vyc Versa</h2>
                <p className="text-sm text-slate-700">
                  Your intelligent personal productivity platform with 135+ offline tools, Vyc AI Live, and Vyc Files.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-slate-900 text-white text-sm font-semibold shadow-lg"
              >
                Explore Capabilities <ArrowRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div
              key="intro-4"
              initial={animationsEnabled ? { opacity: 0, y: 16 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={animationsEnabled ? { opacity: 0, y: -16 } : undefined}
              className="w-full max-w-md space-y-5"
            >
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/60 border border-white/80 text-[11px] font-bold text-sky-900">
                  Vyc Versa v3.0.3 · 135+ Tools · Offline-First
                </div>
                <h2 className="text-2xl font-bold text-slate-900">Everything in One Place</h2>
                <p className="text-xs text-slate-700">
                  Zero ad tracking · Android &amp; iOS · Local SQLite + Optional Cloud Sync.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-left">
                {[
                  { Icon: Wrench, title: '135+ Tools', desc: 'Converters, PDF, Image, QR & Calc' },
                  { Icon: Sparkles, title: 'Vyc AI Live', desc: 'Voice & text control over tools' },
                  { Icon: FolderOpen, title: 'Vyc Files', desc: 'Device & app storage manager' },
                  { Icon: Clock, title: 'Productivity', desc: 'Tasks, notes, calendar & timers' },
                ].map(({ Icon, title, desc }) => (
                  <div key={title} className="p-3.5 rounded-2xl bg-white/65 backdrop-blur-md border border-white/80 shadow-sm">
                    <Icon className="w-5 h-5 text-sky-800 mb-1.5" />
                    <div className="text-xs font-bold text-slate-900">{title}</div>
                    <div className="text-[11px] text-slate-700 mt-0.5">{desc}</div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    finishOnboarding();
                    onOpenAuth();
                  }}
                  className="w-full py-3 rounded-full bg-white text-slate-900 text-sm font-semibold border border-white shadow-md hover:bg-white/90"
                >
                  Sign In / Cloud Sync Account
                </button>
                <button
                  type="button"
                  onClick={finishOnboarding}
                  className="w-full py-3 rounded-full bg-slate-900 text-white text-sm font-semibold shadow-lg hover:bg-slate-800"
                >
                  Continue as Guest (Enter Vyc Versa)
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom spacer */}
      <div className="pb-[calc(env(safe-area-inset-bottom)+18px)] text-center text-[11px] text-slate-700/80">
        Vyc Versa 3.0 · Ocean Productivity Platform
      </div>
    </motion.div>
  );
};
