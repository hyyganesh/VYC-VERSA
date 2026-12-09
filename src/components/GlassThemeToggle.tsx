import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';

interface GlassThemeToggleProps {
  theme: 'dark' | 'light';
  animationsEnabled?: boolean;
  onToggle: () => void;
}

const BUBBLE_SPRING = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 13,
  mass: 0.85,
};

export const GlassThemeToggle: React.FC<GlassThemeToggleProps> = ({
  theme,
  animationsEnabled = true,
  onToggle,
}) => {
  const isDark = theme === 'dark';
  const [isPressed, setIsPressed] = useState(false);

  const springTransition = animationsEnabled ? BUBBLE_SPRING : { duration: 0 };
  const fadeTransition = animationsEnabled ? { duration: 0.18 } : { duration: 0 };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
      onClick={onToggle}
      onPointerDown={() => setIsPressed(true)}
      onPointerUp={() => setIsPressed(false)}
      onPointerLeave={() => setIsPressed(false)}
      onPointerCancel={() => setIsPressed(false)}
      className="vyc-theme-toggle relative inline-flex items-center w-[74px] h-[32px] rounded-full select-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-black/50 dark:focus-visible:ring-white/60 overflow-visible shrink-0"
      style={{
        background: isDark
          ? 'linear-gradient(180deg, rgba(30, 30, 34, 0.92) 0%, rgba(12, 12, 15, 0.96) 100%)'
          : 'linear-gradient(180deg, rgba(246, 246, 248, 0.96) 0%, rgba(226, 226, 232, 0.96) 100%)',
        border: isDark
          ? '1px solid rgba(255, 255, 255, 0.22)'
          : '1px solid rgba(0, 0, 0, 0.16)',
        boxShadow: isDark
          ? 'inset 0 2px 5px rgba(0, 0, 0, 0.72), inset 0 -1px 2px rgba(255, 255, 255, 0.14), 0 4px 14px rgba(0, 0, 0, 0.45)'
          : 'inset 0 2px 4px rgba(0, 0, 0, 0.12), inset 0 -1px 2px rgba(255, 255, 255, 0.9), 0 4px 12px rgba(0, 0, 0, 0.08)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
      }}
    >
      {/* Left Label ("Dark" shown when bubble rests on the right) */}
      <motion.span
        initial={false}
        animate={{
          opacity: isDark ? 0.95 : 0,
          x: isDark ? 0 : -4,
        }}
        transition={fadeTransition}
        className="absolute left-2.5 text-[10px] font-semibold tracking-tight text-white pointer-events-none"
      >
        Dark
      </motion.span>

      {/* Right Label ("Light" shown when bubble rests on the left) */}
      <motion.span
        initial={false}
        animate={{
          opacity: isDark ? 0 : 0.92,
          x: isDark ? 4 : 0,
        }}
        transition={fadeTransition}
        className="absolute right-2 text-[10px] font-semibold tracking-tight text-neutral-900 pointer-events-none"
      >
        Light
      </motion.span>

      {/* Sliding Oversized Spherical Glass Bubble with Elastic Bounce & Glowing Rim */}
      <motion.span
        initial={false}
        animate={{
          x: isDark ? 40 : -2,
          scale: animationsEnabled && isPressed ? 0.93 : 1,
        }}
        transition={springTransition}
        className="absolute top-1/2 -translate-y-1/2 left-0 w-[36px] h-[36px] rounded-full flex items-center justify-center pointer-events-none"
        style={{
          background: isDark
            ? 'radial-gradient(circle at 32% 26%, rgba(255, 255, 255, 0.42) 0%, rgba(215, 215, 222, 0.18) 38%, rgba(45, 45, 52, 0.42) 82%, rgba(255, 255, 255, 0.24) 100%)'
            : 'radial-gradient(circle at 32% 26%, rgba(255, 255, 255, 0.96) 0%, rgba(244, 244, 248, 0.62) 45%, rgba(205, 205, 214, 0.46) 86%, rgba(255, 255, 255, 0.85) 100%)',
          border: isDark
            ? '1px solid rgba(255, 255, 255, 0.56)'
            : '1px solid rgba(255, 255, 255, 0.95)',
          boxShadow: isDark
            ? '0 0 16px rgba(255, 255, 255, 0.34), 0 6px 14px rgba(0, 0, 0, 0.62), inset 0 2px 3px rgba(255, 255, 255, 0.58), inset 0 -3px 6px rgba(0, 0, 0, 0.42)'
            : '0 0 14px rgba(255, 255, 255, 0.82), 0 5px 12px rgba(0, 0, 0, 0.18), inset 0 2px 4px rgba(255, 255, 255, 0.98), inset 0 -3px 5px rgba(0, 0, 0, 0.10)',
          backdropFilter: 'blur(12px) saturate(140%)',
          WebkitBackdropFilter: 'blur(12px) saturate(140%)',
        }}
      >
        {/* Top curved glass specular highlight */}
        <span
          aria-hidden="true"
          className="absolute top-[3px] left-[6px] right-[6px] h-[11px] rounded-full pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(255, 255, 255, 0.72) 0%, rgba(255, 255, 255, 0.0) 100%)',
          }}
        />
        {/* Bottom inner glass bounce arc */}
        <span
          aria-hidden="true"
          className="absolute bottom-[3px] left-[9px] right-[9px] h-[5px] rounded-full pointer-events-none opacity-60"
          style={{
            background: isDark
              ? 'linear-gradient(0deg, rgba(255, 255, 255, 0.38) 0%, rgba(255, 255, 255, 0) 100%)'
              : 'linear-gradient(0deg, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0) 100%)',
          }}
        />

        {/* Animated Sun / Moon Icon */}
        <AnimatePresence mode="wait" initial={false}>
          {isDark ? (
            <motion.span
              key="sun"
              initial={animationsEnabled ? { opacity: 0, rotate: -45, scale: 0.72 } : false}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={animationsEnabled ? { opacity: 0, rotate: 45, scale: 0.72 } : { opacity: 0 }}
              transition={fadeTransition}
              className="relative z-10 flex items-center justify-center"
            >
              <Sun
                className="w-[18px] h-[18px] text-white"
                strokeWidth={2.2}
                style={{ filter: 'drop-shadow(0 0 6px rgba(255, 255, 255, 0.85))' }}
              />
            </motion.span>
          ) : (
            <motion.span
              key="moon"
              initial={animationsEnabled ? { opacity: 0, rotate: 45, scale: 0.72 } : false}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={animationsEnabled ? { opacity: 0, rotate: -45, scale: 0.72 } : { opacity: 0 }}
              transition={fadeTransition}
              className="relative z-10 flex items-center justify-center"
            >
              <Moon
                className="w-[17px] h-[17px] text-neutral-900"
                strokeWidth={2.2}
                style={{ filter: 'drop-shadow(0 0 4px rgba(255, 255, 255, 0.85))' }}
              />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.span>
    </button>
  );
};
