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

const BOUNCE_SPRING = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 22,
  mass: 0.58,
};

const PANEL_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 26,
  mass: 0.65,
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
  const [isFlashing, setIsFlashing] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const animated = settings.animationsEnabled;
  const glassStyle = computeGlassSurfaceStyle(settings);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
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

  const handleToggleQuickMenu = () => {
    if (animated) {
      setIsFlashing(true);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setIsFlashing(false), 200);
    }
    setQuickMenuOpen((prev) => !prev);
  };

  const btnSize = compact ? 'w-[40px] h-[40px]' : 'w-[44px] h-[44px]';
  const iconSize = compact ? 'w-[18px] h-[18px]' : 'w-[19px] h-[19px]';
  const pillPadding = compact ? 'p-1.5 gap-1.5' : 'p-1.5 gap-2';

  const tapMotion = animated ? { scale: 0.84 } : undefined;
  const hoverMotion = animated ? { scale: 1.07 } : undefined;
  const springOrInstant = animated ? BOUNCE_SPRING : INSTANT_TRANSITION;

  return (
    <div ref={containerRef} className={`relative inline-flex items-end ${className}`}>
      {/* Expandable Glass Quick-Action Popover opening cleanly to the left of the right-side vertical pill */}
      <AnimatePresence>
        {quickMenuOpen && (
          <motion.div
            key="floating-quick-menu"
            initial={animated ? { opacity: 0, scale: 0.9, x: 10 } : { opacity: 1, scale: 1, x: 0 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={animated ? { opacity: 0, scale: 0.92, x: 8 } : { opacity: 0 }}
            transition={animated ? PANEL_SPRING : INSTANT_TRANSITION}
            style={{
              ...glassStyle,
              transformOrigin: 'bottom right',
            }}
            role="menu"
            aria-label="Quick visual actions"
            className="absolute bottom-0 right-[calc(100%+10px)] z-30 w-[238px] max-w-[calc(100vw-88px)] rounded-[24px] border p-3 text-white overflow-hidden"
          >
            {/* Specular top highlight rim */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent"
            />

            {onSelectPreset && (
              <div className="mb-2.5">
                <div className="px-1 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-white/60">
                  Visual Preset
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {VISUAL_PRESET_LIST.map((preset) => {
                    const active = settings.preset === preset.id;
                    return (
                      <motion.button
                        key={preset.id}
                        type="button"
                        whileTap={tapMotion}
                        transition={springOrInstant}
                        onClick={() => {
                          onSelectPreset(preset.id);
                        }}
                        className={`min-h-[34px] rounded-xl px-2 text-[11px] font-semibold border transition-colors ${
                          active
                            ? 'bg-white text-black border-white'
                            : 'bg-white/10 text-white border-white/15 hover:bg-white/20'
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
                  whileTap={tapMotion}
                  transition={springOrInstant}
                  onClick={() => {
                    setQuickMenuOpen(false);
                    onOpenImageLab();
                  }}
                  className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/12 text-xs font-medium text-white text-left"
                >
                  <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Image Lab</span>
                </motion.button>
              )}

              {onToggleTheme && (
                <motion.button
                  type="button"
                  whileTap={tapMotion}
                  transition={springOrInstant}
                  onClick={() => {
                    onToggleTheme();
                  }}
                  className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/12 text-xs font-medium text-white text-left"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{theme === 'dark' ? 'Light' : 'Dark'}</span>
                </motion.button>
              )}

              {onOpenVisualSettings && (
                <motion.button
                  type="button"
                  whileTap={tapMotion}
                  transition={springOrInstant}
                  onClick={() => {
                    setQuickMenuOpen(false);
                    onOpenVisualSettings();
                  }}
                  className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/12 text-xs font-medium text-white text-left col-span-2"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Visual Experience Settings</span>
                </motion.button>
              )}

              {extraQuickActions?.map((action) => (
                <motion.button
                  key={action.id}
                  type="button"
                  whileTap={tapMotion}
                  transition={springOrInstant}
                  onClick={() => {
                    setQuickMenuOpen(false);
                    action.onClick();
                  }}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-medium text-left ${
                    action.active
                      ? 'bg-white text-black border-white'
                      : 'bg-white/10 hover:bg-white/20 border-white/12 text-white'
                  }`}
                >
                  {action.icon}
                  <span className="truncate">{action.label}</span>
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Vertical Floating Rounded Pill-Shaped Glass Container (Heart -> Edit -> Search -> Plus) */}
      <div
        style={glassStyle}
        role="toolbar"
        aria-orientation="vertical"
        aria-label="Floating visual controls"
        className={`relative rounded-full border flex flex-col items-center ${pillPadding} overflow-hidden`}
      >
        {/* Top & left subtle liquid-glass specular reflections */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2.5 top-0 h-px bg-gradient-to-r from-transparent via-white/55 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-4 left-0 w-px bg-gradient-to-b from-white/30 via-white/10 to-transparent"
        />

        {/* 1. Favorites (Heart) */}
        <motion.button
          type="button"
          whileHover={hoverMotion}
          whileTap={tapMotion}
          transition={springOrInstant}
          onClick={onToggleFavorite}
          aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          aria-pressed={isFavorite}
          title={isFavorite ? 'Favourited' : 'Favourite'}
          className={`${btnSize} rounded-full flex items-center justify-center text-white transition-colors ${
            isFavorite ? 'bg-white/22' : 'hover:bg-white/14'
          } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80`}
        >
          <Heart
            className={iconSize}
            strokeWidth={1.9}
            fill={isFavorite ? 'currentColor' : 'none'}
          />
        </motion.button>

        {/* 2. Edit (Pencil) */}
        <motion.button
          type="button"
          whileHover={hoverMotion}
          whileTap={tapMotion}
          transition={springOrInstant}
          onClick={onEdit}
          aria-label="Edit visual preset and controls"
          title="Edit"
          className={`${btnSize} rounded-full flex items-center justify-center text-white hover:bg-white/14 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80`}
        >
          <Pencil className={iconSize} strokeWidth={1.9} />
        </motion.button>

        {/* 3. Search */}
        <motion.button
          type="button"
          whileHover={hoverMotion}
          whileTap={tapMotion}
          transition={springOrInstant}
          onClick={onSearch}
          aria-label="Search tools"
          title="Search"
          className={`${btnSize} rounded-full flex items-center justify-center text-white hover:bg-white/14 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80`}
        >
          <Search className={iconSize} strokeWidth={1.9} />
        </motion.button>

        {/* 4. Add (Plus) — slightly prominent with subtle white glow on touch */}
        <motion.button
          type="button"
          data-flashing={animated && isFlashing}
          whileHover={hoverMotion}
          whileTap={tapMotion}
          animate={animated ? { scale: isFlashing ? 1.07 : 1 } : { scale: 1 }}
          transition={springOrInstant}
          onClick={handleToggleQuickMenu}
          aria-label={quickMenuOpen ? 'Close quick actions' : 'Add or quick actions'}
          aria-expanded={quickMenuOpen}
          title="Add"
          className={`vyc-glass-flash relative ${btnSize} rounded-full flex items-center justify-center text-white border transition-colors overflow-hidden ${
            quickMenuOpen
              ? 'bg-white/24 border-white/40 shadow-[0_0_16px_rgba(255,255,255,0.22)]'
              : 'bg-white/14 border-white/22 hover:bg-white/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]'
          } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80`}
        >
          <motion.span
            animate={animated ? { rotate: quickMenuOpen ? 90 : 0 } : { rotate: 0 }}
            transition={springOrInstant}
            className="relative z-10 flex items-center justify-center"
          >
            {quickMenuOpen ? (
              <X className={iconSize} strokeWidth={2.2} />
            ) : (
              <Plus className={iconSize} strokeWidth={2.2} />
            )}
          </motion.span>
        </motion.button>
      </div>
    </div>
  );
};
