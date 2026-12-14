import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';

interface GlassThemeToggleProps {
  theme: 'dark' | 'light';
  animationsEnabled?: boolean;
  onToggle: () => void;
}

/**
 * Minimal circular frosted-glass theme toggle button.
 * Displays Sun in light mode and Moon in dark mode with a smooth icon transition.
 */
export const GlassThemeToggle: React.FC<GlassThemeToggleProps> = ({
  theme,
  animationsEnabled = true,
  onToggle,
}) => {
  const isDark = theme === 'dark';

  return (
    <motion.button
      type="button"
      whileTap={animationsEnabled ? { scale: 0.9 } : undefined}
      whileHover={animationsEnabled ? { scale: 1.05 } : undefined}
      transition={
        animationsEnabled
          ? { type: 'spring', stiffness: 420, damping: 24 }
          : { duration: 0 }
      }
      onClick={onToggle}
      aria-label={isDark ? 'Switch to Light theme' : 'Switch to Dark theme'}
      title={isDark ? 'Dark mode (tap for Light)' : 'Light mode (tap for Dark)'}
      className="vyc-spatial-toggle relative w-10 h-10 sm:w-11 sm:h-11 rounded-full inline-flex items-center justify-center shrink-0 border border-black/15 dark:border-white/22 text-black dark:text-white bg-white/75 dark:bg-white/[0.08] backdrop-blur-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),0_6px_18px_rgba(0,0,0,0.12)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.24),0_6px_20px_rgba(0,0,0,0.5)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-black/50 dark:focus-visible:ring-white/60"
    >
      <AnimatePresence mode="wait" initial={false}>
        {isDark ? (
          <motion.span
            key="moon"
            initial={animationsEnabled ? { opacity: 0, rotate: -35, scale: 0.7 } : false}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={animationsEnabled ? { opacity: 0, rotate: 35, scale: 0.7 } : undefined}
            transition={animationsEnabled ? { duration: 0.18 } : { duration: 0 }}
            className="flex items-center justify-center"
          >
            <Moon className="w-[18px] h-[18px]" strokeWidth={2} />
          </motion.span>
        ) : (
          <motion.span
            key="sun"
            initial={animationsEnabled ? { opacity: 0, rotate: 35, scale: 0.7 } : false}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={animationsEnabled ? { opacity: 0, rotate: -35, scale: 0.7 } : undefined}
            transition={animationsEnabled ? { duration: 0.18 } : { duration: 0 }}
            className="flex items-center justify-center"
          >
            <Sun className="w-[18px] h-[18px]" strokeWidth={2} />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
};
