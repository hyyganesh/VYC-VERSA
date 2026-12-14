import React from 'react';
import { motion } from 'motion/react';

export type AiOrbState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'speaking'
  | 'responding'
  | 'interrupted'
  | 'reconnecting'
  | 'error';

interface AiOrbProps {
  state: AiOrbState;
  animationsEnabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Lightweight GPU-accelerated animated AI Orb with soft blue/cyan illumination
 * and distinct motion states for all Vyc AI Live states.
 */
export const AiOrb: React.FC<AiOrbProps> = ({
  state,
  animationsEnabled = true,
  size = 'lg',
}) => {
  const dims =
    size === 'sm'
      ? 'w-14 h-14'
      : size === 'md'
        ? 'w-24 h-24'
        : 'w-32 h-32 sm:w-36 sm:h-36';

  const normalizedState = state === 'responding' ? 'speaking' : state;

  const orbAnimate = !animationsEnabled
    ? { scale: 1, opacity: 1 }
    : normalizedState === 'listening'
      ? { scale: [1, 1.13, 1], opacity: [0.92, 1, 0.92] }
      : normalizedState === 'processing'
        ? { scale: [0.96, 1.05, 0.96], opacity: 1 }
        : normalizedState === 'speaking'
          ? { scale: [1, 1.08, 0.98, 1.06, 1], opacity: 1 }
          : normalizedState === 'interrupted'
            ? { scale: [1.08, 0.94, 1], opacity: [1, 0.85, 1] }
            : normalizedState === 'reconnecting'
              ? { scale: [0.95, 1.03, 0.95], opacity: [0.65, 1, 0.65] }
              : normalizedState === 'error'
                ? { scale: [1, 1.04, 1], opacity: [0.85, 1, 0.85] }
                : { scale: [1, 1.04, 1], opacity: [0.92, 1, 0.92] };

  const orbTransition = !animationsEnabled
    ? { duration: 0 }
    : normalizedState === 'listening'
      ? { duration: 1.05, repeat: Infinity, ease: 'easeInOut' as const }
      : normalizedState === 'processing'
        ? { duration: 1.35, repeat: Infinity, ease: 'easeInOut' as const }
        : normalizedState === 'speaking'
          ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' as const }
          : normalizedState === 'interrupted'
            ? { duration: 0.4 }
            : normalizedState === 'reconnecting'
              ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' as const }
              : normalizedState === 'error'
                ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' as const }
                : { duration: 4.0, repeat: Infinity, ease: 'easeInOut' as const };

  const haloGradient =
    normalizedState === 'error'
      ? 'radial-gradient(circle, rgba(244,63,94,0.48) 0%, rgba(190,18,60,0.22) 52%, transparent 74%)'
      : normalizedState === 'reconnecting' || normalizedState === 'interrupted'
        ? 'radial-gradient(circle, rgba(251,191,36,0.44) 0%, rgba(56,189,248,0.24) 52%, transparent 74%)'
        : 'radial-gradient(circle, rgba(236,72,153,0.34) 0%, rgba(56,189,248,0.42) 44%, rgba(37,99,235,0.22) 64%, transparent 78%)';

  const sphereGradient =
    normalizedState === 'error'
      ? 'radial-gradient(circle at 32% 28%, #FFE4E6 0%, #FB7185 26%, #E11D48 62%, #1E0711 100%)'
      : 'radial-gradient(circle at 30% 26%, #FCE7F3 0%, #F472B6 24%, #38BDF8 56%, #1D4ED8 82%, #09142B 100%)';

  return (
    <div
      className={`relative ${dims} flex items-center justify-center select-none pointer-events-none`}
      aria-hidden="true"
    >
      <motion.div
        animate={
          animationsEnabled
            ? {
                scale: normalizedState === 'listening' ? [1, 1.3, 1] : [1, 1.12, 1],
                opacity: normalizedState === 'listening' ? [0.45, 0.88, 0.45] : [0.35, 0.6, 0.35],
              }
            : { scale: 1, opacity: 0.45 }
        }
        transition={
          animationsEnabled
            ? { duration: normalizedState === 'listening' ? 1.05 : 3.6, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0 }
        }
        className="absolute inset-0 rounded-full"
        style={{ background: haloGradient, filter: 'blur(14px)' }}
      />

      {(normalizedState === 'processing' || normalizedState === 'reconnecting') && animationsEnabled && (
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: normalizedState === 'reconnecting' ? 2.4 : 1.5, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-1 rounded-full"
          style={{
            background:
              normalizedState === 'reconnecting'
                ? 'conic-gradient(from 0deg, transparent 0deg, rgba(251,191,36,0.85) 90deg, rgba(56,189,248,0.4) 180deg, transparent 270deg)'
                : 'conic-gradient(from 0deg, transparent 0deg, rgba(103,232,249,0.92) 90deg, rgba(59,130,246,0.4) 180deg, transparent 270deg)',
            maskImage: 'radial-gradient(circle, transparent 58%, black 62%)',
            WebkitMaskImage: 'radial-gradient(circle, transparent 58%, black 62%)',
          }}
        />
      )}

      <motion.div
        animate={orbAnimate}
        transition={orbTransition}
        className={`relative w-[72%] h-[72%] rounded-full overflow-hidden border ${
          normalizedState === 'error' ? 'border-rose-300/50' : 'border-cyan-300/45'
        }`}
        style={{
          background: sphereGradient,
          boxShadow:
            normalizedState === 'error'
              ? '0 0 32px rgba(244,63,94,0.55), inset 0 2px 10px rgba(255,255,255,0.55), inset 0 -10px 22px rgba(30,7,17,0.75)'
              : '0 0 32px rgba(56,189,248,0.55), inset 0 2px 10px rgba(255,255,255,0.65), inset 0 -10px 22px rgba(3,7,18,0.75)',
        }}
      >
        <motion.div
          animate={animationsEnabled ? { rotate: [0, 360] } : { rotate: 0 }}
          transition={
            animationsEnabled
              ? { duration: normalizedState === 'speaking' ? 3.2 : 8, repeat: Infinity, ease: 'linear' }
              : { duration: 0 }
          }
          className="absolute -inset-2 opacity-65"
          style={{
            background:
              'radial-gradient(ellipse at 28% 24%, rgba(255,255,255,0.6) 0%, transparent 45%), radial-gradient(ellipse at 74% 72%, rgba(34,211,238,0.5) 0%, transparent 50%)',
          }}
        />
      </motion.div>
    </div>
  );
};
