import React from 'react';
import { motion } from 'motion/react';

export type AiOrbState = 'idle' | 'listening' | 'processing' | 'responding';

interface AiOrbProps {
  state: AiOrbState;
  animationsEnabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

/**
 * Lightweight GPU-accelerated animated AI Orb with soft blue/cyan illumination
 * and distinct motion states for idle, listening, processing, and responding.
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

  const orbAnimate = !animationsEnabled
    ? { scale: 1, opacity: 1 }
    : state === 'listening'
      ? { scale: [1, 1.12, 1], opacity: [0.9, 1, 0.9] }
      : state === 'processing'
        ? { scale: [0.96, 1.05, 0.96], opacity: 1 }
        : state === 'responding'
          ? { scale: [1, 1.08, 0.99, 1.05, 1], opacity: 1 }
          : { scale: [1, 1.04, 1], opacity: [0.92, 1, 0.92] };

  const orbTransition = !animationsEnabled
    ? { duration: 0 }
    : state === 'listening'
      ? { duration: 1.1, repeat: Infinity, ease: 'easeInOut' as const }
      : state === 'processing'
        ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' as const }
        : state === 'responding'
          ? { duration: 1.5, repeat: Infinity, ease: 'easeInOut' as const }
          : { duration: 4.0, repeat: Infinity, ease: 'easeInOut' as const };

  return (
    <div
      className={`relative ${dims} flex items-center justify-center select-none pointer-events-none`}
      aria-hidden="true"
    >
      {/* Soft ambient cyan/blue outer halo */}
      <motion.div
        animate={
          animationsEnabled
            ? {
                scale: state === 'listening' ? [1, 1.28, 1] : [1, 1.12, 1],
                opacity: state === 'listening' ? [0.45, 0.85, 0.45] : [0.35, 0.6, 0.35],
              }
            : { scale: 1, opacity: 0.45 }
        }
        transition={
          animationsEnabled
            ? { duration: state === 'listening' ? 1.1 : 3.6, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0 }
        }
        className="absolute inset-0 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(56,189,248,0.45) 0%, rgba(37,99,235,0.22) 52%, transparent 74%)',
          filter: 'blur(14px)',
        }}
      />

      {/* Rotating conic light ring when processing */}
      {state === 'processing' && animationsEnabled && (
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-1 rounded-full"
          style={{
            background:
              'conic-gradient(from 0deg, transparent 0deg, rgba(103,232,249,0.9) 90deg, rgba(59,130,246,0.4) 180deg, transparent 270deg)',
            maskImage: 'radial-gradient(circle, transparent 58%, black 62%)',
            WebkitMaskImage: 'radial-gradient(circle, transparent 58%, black 62%)',
          }}
        />
      )}

      {/* Core glowing sphere */}
      <motion.div
        animate={orbAnimate}
        transition={orbTransition}
        className="relative w-[72%] h-[72%] rounded-full overflow-hidden border border-cyan-300/45"
        style={{
          background:
            'radial-gradient(circle at 32% 28%, #E0F2FE 0%, #38BDF8 24%, #2563EB 60%, #09142B 100%)',
          boxShadow:
            '0 0 32px rgba(56,189,248,0.55), inset 0 2px 10px rgba(255,255,255,0.65), inset 0 -10px 22px rgba(3,7,18,0.75)',
        }}
      >
        {/* Subtle flowing inner highlight */}
        <motion.div
          animate={
            animationsEnabled
              ? { rotate: [0, 360] }
              : { rotate: 0 }
          }
          transition={
            animationsEnabled
              ? { duration: state === 'responding' ? 3.5 : 8, repeat: Infinity, ease: 'linear' }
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
