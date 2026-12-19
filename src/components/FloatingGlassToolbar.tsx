import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Heart,
  Image as ImageIcon,
  Moon,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import { computeGlassSurfaceStyle, VISUAL_PRESET_LIST } from '../services/visualPresets';
import { VisualExperienceSettings, VisualPreset } from '../types/tool';

export interface FloatingQuickAction {
  id: string;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick: () => void;
}

interface FloatingGlassToolbarProps {
  settings: VisualExperienceSettings;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onEdit: () => void;
  onSearch: () => void;
  onSelectPreset?: (preset: VisualPreset) => void;
  onOpenVisualSettings?: () => void;
  onOpenImageLab?: () => void;
  onToggleTheme?: () => void;
  theme?: 'dark' | 'light';
  extraQuickActions?: FloatingQuickAction[];
  className?: string;
  compact?: boolean;
}

// Tuned WWDC25 Liquid Glass springs: crisp initial response, controlled overshoot, fast settle
const MORPH_EXPAND_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 22,
  mass: 0.78,
};

const MORPH_COLLAPSE_SPRING = {
  type: 'spring' as const,
  stiffness: 430,
  damping: 24,
  mass: 0.72,
};

const RELEASE_BOUNCE_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 18,
  mass: 0.68,
};

const INSTANT_TRANSITION = { duration: 0 };

export const FloatingGlassToolbar: React.FC<FloatingGlassToolbarProps> = ({
  settings,
  isFavorite,
  onToggleFavorite,
  onEdit,
  onSearch,
  onSelectPreset,
  onOpenVisualSettings,
  onOpenImageLab,
  onToggleTheme,
  theme = 'dark',
  extraQuickActions,
  className = '',
  compact = false,
}) => {
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [hasBouncePulse, setHasBouncePulse] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const bounceTimerRef = useRef<number | null>(null);
  const lastToggleRef = useRef(0);

  const animated = settings.animationsEnabled;
  const baseGlassStyle = computeGlassSurfaceStyle(settings);

  useEffect(() => {
    return () => {
      if (bounceTimerRef.current !== null) window.clearTimeout(bounceTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!quickMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setQuickMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickMenuOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [quickMenuOpen]);

  const triggerElasticPulse = () => {
    if (!animated) return;
    setHasBouncePulse(true);
    if (bounceTimerRef.current !== null) window.clearTimeout(bounceTimerRef.current);
    bounceTimerRef.current = window.setTimeout(() => setHasBouncePulse(false), 320);
  };

  const handleToggleQuickMenu = () => {
    const now = Date.now();
    if (now - lastToggleRef.current < 110) return;
    lastToggleRef.current = now;
    triggerElasticPulse();
    setQuickMenuOpen((prev) => !prev);
  };

  const handleContainerPointerDown = () => {
    if (!animated) return;
    setIsPressed(true);
  };

  const handleContainerPointerRelease = () => {
    if (!animated) return;
    if (isPressed) {
      setIsPressed(false);
      triggerElasticPulse();
    }
  };

  const btnSize = compact ? 'w-[40px] h-[40px]' : 'w-[44px] h-[44px]';
  const iconSize = compact ? 'w-[18px] h-[18px]' : 'w-[19px] h-[19px]';
  const collapsedWidth = compact ? 52 : 56;
  const collapsedHeight = compact ? 190 : 212;
  const expandedWidth = 266;
  const expandedHeight = onSelectPreset ? 256 : 196;

  const morphTransition = animated
    ? quickMenuOpen
      ? MORPH_EXPAND_SPRING
      : MORPH_COLLAPSE_SPRING
    : INSTANT_TRANSITION;
  const iconSpring = animated ? RELEASE_BOUNCE_SPRING : INSTANT_TRANSITION;

  const squashScaleX = !animated
    ? 1
    : isPressed
      ? 0.945
      : hasBouncePulse
        ? 1.032
        : 1;
  const squashScaleY = !animated
    ? 1
    : isPressed
      ? 0.958
      : hasBouncePulse
        ? 1.022
        : 1;

  const itemTap = animated ? { scale: 0.86 } : undefined;
  const itemHover = animated ? { scale: 1.07 } : undefined;

  return (
    <div ref={containerRef} className={`relative inline-flex items-end justify-end ${className}`}>
      {/* ONE Continuous Morphing WWDC25 Liquid Glass Object (expands & contracts in-place from bottom-right) */}
      <motion.div
        data-pressed={isPressed}
        onPointerDown={handleContainerPointerDown}
        onPointerUp={handleContainerPointerRelease}
        onPointerCancel={() => setIsPressed(false)}
        onPointerLeave={() => setIsPressed(false)}
        initial={false}
        animate={{
          width: quickMenuOpen ? expandedWidth : collapsedWidth,
          height: quickMenuOpen ? expandedHeight : collapsedHeight,
          borderRadius: quickMenuOpen ? 28 : 999,
          scaleX: squashScaleX,
          scaleY: squashScaleY,
        }}
        transition={{
          width: morphTransition,
          height: morphTransition,
          borderRadius: morphTransition,
          scaleX: iconSpring,
          scaleY: iconSpring,
        }}
        style={{
          transformOrigin: 'bottom right',
          backdropFilter: baseGlassStyle.backdropFilter,
          WebkitBackdropFilter: baseGlassStyle.WebkitBackdropFilter,
          maxWidth: 'calc(100vw - 24px)',
        }}
        role={quickMenuOpen ? 'menu' : 'toolbar'}
        aria-orientation={quickMenuOpen ? undefined : 'vertical'}
        aria-label={quickMenuOpen ? 'Expanded quick visual actions' : 'Floating visual controls'}
        className="vyc-wwdc-mini-bar relative overflow-hidden touch-manipulation select-none text-[var(--vyc-ink)]"
      >
        {/* Top specular highlight rim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/85 dark:via-white/45 to-transparent z-10"
        />

        {/* Compact Vertical Mini Bar Content (Heart -> Edit -> Search -> Plus) */}
        <AnimatePresence initial={false}>
          {!quickMenuOpen && (
            <motion.div
              key="compact-mini-bar"
              initial={animated ? { opacity: 0, scale: 0.88 } : { opacity: 1 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={animated ? { opacity: 0, scale: 0.86 } : { opacity: 0 }}
              transition={animated ? { duration: 0.14 } : INSTANT_TRANSITION}
              className="absolute inset-0 flex flex-col items-center justify-between py-1.5 z-20"
            >
              {/* 1. Favorites (Heart) */}
              <motion.button
                type="button"
                whileHover={itemHover}
                whileTap={itemTap}
                transition={iconSpring}
                onClick={onToggleFavorite}
                aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                aria-pressed={isFavorite}
                title={isFavorite ? 'Favourited' : 'Favourite'}
                className={`${btnSize} rounded-full flex items-center justify-center transition-colors ${
                  isFavorite
                    ? 'bg-[#3291ff]/18 text-[#007AFF] dark:text-[#38BDF8]'
                    : 'text-[#007AFF] dark:text-white hover:bg-black/5 dark:hover:bg-white/12'
                } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3291ff]`}
              >
                <Heart
                  className={iconSize}
                  strokeWidth={2}
                  fill={isFavorite ? 'currentColor' : 'none'}
                />
              </motion.button>

              {/* 2. Edit (Pencil) */}
              <motion.button
                type="button"
                whileHover={itemHover}
                whileTap={itemTap}
                transition={iconSpring}
                onClick={onEdit}
                aria-label="Edit visual preset and controls"
                title="Edit"
                className={`${btnSize} rounded-full flex items-center justify-center text-[#007AFF] dark:text-white hover:bg-black/5 dark:hover:bg-white/12 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3291ff]`}
              >
                <Pencil className={iconSize} strokeWidth={2} />
              </motion.button>

              {/* 3. Search */}
              <motion.button
                type="button"
                whileHover={itemHover}
                whileTap={itemTap}
                transition={iconSpring}
                onClick={onSearch}
                aria-label="Search tools"
                title="Search"
                className={`${btnSize} rounded-full flex items-center justify-center text-[#007AFF] dark:text-white hover:bg-black/5 dark:hover:bg-white/12 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3291ff]`}
              >
                <Search className={iconSize} strokeWidth={2} />
              </motion.button>

              {/* 4. Add / Expand (Plus) */}
              <motion.button
                type="button"
                whileHover={itemHover}
                whileTap={itemTap}
                transition={iconSpring}
                onClick={handleToggleQuickMenu}
                aria-label="Expand quick actions"
                aria-expanded={false}
                title="Expand"
                className={`relative ${btnSize} rounded-full flex items-center justify-center text-white bg-[#3291ff] border border-white/55 shadow-[inset_0_1px_1px_rgba(255,255,255,0.65),0_6px_16px_-4px_rgba(50,145,255,0.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3291ff]`}
              >
                <Plus className={iconSize} strokeWidth={2.3} />
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Expanded Glass Menu Content (morphs natively inside the same physical glass surface) */}
        <AnimatePresence initial={false}>
          {quickMenuOpen && (
            <motion.div
              key="expanded-mini-bar"
              initial={animated ? { opacity: 0, scale: 0.9, y: 10 } : { opacity: 1 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={animated ? { opacity: 0, scale: 0.92, y: 8 } : { opacity: 0 }}
              transition={animated ? { ...MORPH_EXPAND_SPRING, delay: 0.03 } : INSTANT_TRANSITION}
              className="absolute inset-0 p-3.5 flex flex-col justify-between z-20"
            >
              <div className="space-y-2.5 overflow-y-auto vyc-no-scrollbar">
                {/* Header Row with Collapse Button */}
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--vyc-ink-muted)]">
                    Quick Controls
                  </span>
                  <motion.button
                    type="button"
                    whileTap={itemTap}
                    transition={iconSpring}
                    onClick={handleToggleQuickMenu}
                    aria-label="Close quick actions"
                    aria-expanded={true}
                    className="w-7 h-7 rounded-full flex items-center justify-center bg-black/8 dark:bg-white/14 text-[var(--vyc-ink)] hover:bg-black/14 dark:hover:bg-white/22 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={2.4} />
                  </motion.button>
                </div>

                {onSelectPreset && (
                  <div>
                    <div className="px-0.5 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-[var(--vyc-ink-muted)]">
                      Visual Preset
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {VISUAL_PRESET_LIST.map((preset) => {
                        const active = settings.preset === preset.id;
                        return (
                          <motion.button
                            key={preset.id}
                            type="button"
                            whileTap={itemTap}
                            transition={iconSpring}
                            onClick={() => onSelectPreset(preset.id)}
                            className={`min-h-[34px] rounded-full px-2 text-[11px] font-semibold border transition-colors ${
                              active
                                ? 'bg-[#3291ff] text-white border-white/60 shadow-sm'
                                : 'bg-white/55 dark:bg-white/10 text-[var(--vyc-ink)] border-white/70 dark:border-white/18 hover:bg-white/75 dark:hover:bg-white/18'
                            }`}
                          >
                            {preset.label}
                          </motion.button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  {onOpenImageLab && (
                    <motion.button
                      type="button"
                      whileTap={itemTap}
                      transition={iconSpring}
                      onClick={() => {
                        setQuickMenuOpen(false);
                        onOpenImageLab();
                      }}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-2xl bg-white/55 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/18 border border-white/70 dark:border-white/18 text-xs font-medium text-[var(--vyc-ink)] text-left"
                    >
                      <ImageIcon className="w-3.5 h-3.5 shrink-0 text-[#007AFF] dark:text-[#38BDF8]" />
                      <span className="truncate">Image Lab</span>
                    </motion.button>
                  )}

                  {onToggleTheme && (
                    <motion.button
                      type="button"
                      whileTap={itemTap}
                      transition={iconSpring}
                      onClick={() => onToggleTheme()}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-2xl bg-white/55 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/18 border border-white/70 dark:border-white/18 text-xs font-medium text-[var(--vyc-ink)] text-left"
                    >
                      {theme === 'dark' ? (
                        <Sun className="w-3.5 h-3.5 shrink-0 text-[#007AFF] dark:text-[#38BDF8]" />
                      ) : (
                        <Moon className="w-3.5 h-3.5 shrink-0 text-[#007AFF] dark:text-[#38BDF8]" />
                      )}
                      <span className="truncate">{theme === 'dark' ? 'Light' : 'Dark'}</span>
                    </motion.button>
                  )}

                  {onOpenVisualSettings && (
                    <motion.button
                      type="button"
                      whileTap={itemTap}
                      transition={iconSpring}
                      onClick={() => {
                        setQuickMenuOpen(false);
                        onOpenVisualSettings();
                      }}
                      className="flex items-center gap-2 px-2.5 py-2 rounded-2xl bg-white/55 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/18 border border-white/70 dark:border-white/18 text-xs font-medium text-[var(--vyc-ink)] text-left col-span-2"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 text-[#007AFF] dark:text-[#38BDF8]" />
                      <span className="truncate">Visual Experience Settings</span>
                    </motion.button>
                  )}

                  {extraQuickActions?.map((action) => (
                    <motion.button
                      key={action.id}
                      type="button"
                      whileTap={itemTap}
                      transition={iconSpring}
                      onClick={() => {
                        setQuickMenuOpen(false);
                        action.onClick();
                      }}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-2xl border text-xs font-medium text-left ${
                        action.active
                          ? 'bg-[#3291ff] text-white border-white/60'
                          : 'bg-white/55 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/18 border-white/70 dark:border-white/18 text-[var(--vyc-ink)]'
                      }`}
                    >
                      {action.icon}
                      <span className="truncate">{action.label}</span>
                    </motion.button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
