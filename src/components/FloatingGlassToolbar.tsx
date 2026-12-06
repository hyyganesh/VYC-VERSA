import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  Image as ImageIcon,
  Moon,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
  Square,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { activityManager, ActivitySnapshot, formatActivityMs } from '../services/activityManager';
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
  onOpenTool?: (toolId: string) => void;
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
  onOpenTool,
  onToggleTheme,
  theme = 'dark',
  extraQuickActions,
  className = '',
  compact = false,
}) => {
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [tuckedAside, setTuckedAside] = useState(false);
  const [isFlashing, setIsFlashing] = useState(false);
  const [activitySnapshot, setActivitySnapshot] = useState<ActivitySnapshot>(() =>
    activityManager.getSnapshot()
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const hadLiveTimerRef = useRef<boolean>(false);

  useEffect(() => {
    return activityManager.subscribe((nextSnap) => {
      setActivitySnapshot(nextSnap);
      const hasLive = nextSnap.activities.some(
        (a) => a.status === 'running' || a.status === 'paused'
      );
      if (hasLive) {
        hadLiveTimerRef.current = true;
        setTuckedAside(false);
      } else if (
        hadLiveTimerRef.current &&
        nextSnap.activities.every((a) => a.status !== 'running' && a.status !== 'paused')
      ) {
        // When an active timer finishes (time's up), automatically close the popup & slide minibar to the side
        hadLiveTimerRef.current = false;
        setQuickMenuOpen(false);
        setTuckedAside(true);
      }
    });
  }, []);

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

  const currentActivity =
    activitySnapshot.activities.find((a) => a.id === activitySnapshot.selectedActivityId) ||
    activitySnapshot.activities[0] ||
    null;
  const previousList = activitySnapshot.previousActivities.slice(0, 2);

  return (
    <div ref={containerRef} className={`relative inline-flex flex-col items-end gap-2 ${className}`}>
      <AnimatePresence>
        {!tuckedAside && currentActivity && (
          <motion.button
            key={`minibar-timer-pill-${currentActivity.id}`}
            type="button"
            initial={animated ? { opacity: 0, x: 24, scale: 0.9 } : { opacity: 1 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={animated ? { opacity: 0, x: 48, scale: 0.85 } : { opacity: 0 }}
            transition={animated ? { type: 'spring', stiffness: 460, damping: 28 } : INSTANT_TRANSITION}
            onClick={handleToggleQuickMenu}
            title={`${currentActivity.taskName} (${currentActivity.status})`}
            className="px-2.5 py-1 rounded-full bg-black/80 backdrop-blur-xl border border-white/25 text-[10px] font-mono font-semibold text-white flex items-center gap-1.5 shadow-md hover:scale-105 transition-transform"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                currentActivity.status === 'running' ? 'bg-white animate-pulse' : 'bg-white/60'
              }`}
            />
            <span>
              {currentActivity.status === 'completed'
                ? 'Done'
                : formatActivityMs(currentActivity.remainingMs)}
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {tuckedAside ? (
        <motion.button
          type="button"
          initial={animated ? { opacity: 0, x: 20 } : { opacity: 1 }}
          animate={{ opacity: 0.92, x: 10 }}
          whileHover={animated ? { x: 4, opacity: 1 } : undefined}
          whileTap={tapMotion}
          transition={springOrInstant}
          onClick={() => setTuckedAside(false)}
          aria-label="Show floating quick toolbar"
          title="Show quick toolbar"
          style={glassStyle}
          className="h-12 w-7 rounded-l-2xl border border-r-0 text-white flex items-center justify-center shadow-lg"
        >
          <ChevronLeft className="w-4 h-4" />
        </motion.button>
      ) : (
      <div className="relative inline-flex items-end">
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

            {(currentActivity || previousList.length > 0) && (
              <div className="mb-2.5 pb-2.5 border-b border-white/15 space-y-2">
                <div className="px-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-white/60">
                  <span>Activity Monitor</span>
                  {activitySnapshot.activities.length > 1 && (
                    <span>{activitySnapshot.activities.length} active</span>
                  )}
                </div>

                {currentActivity && (
                  <div className="rounded-2xl bg-white/10 border border-white/15 p-2.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickMenuOpen(false);
                          onOpenTool?.(currentActivity.toolId);
                        }}
                        className="text-xs font-semibold text-white truncate text-left hover:underline"
                      >
                        {currentActivity.taskName}
                      </button>
                      <span className="font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-white text-black shrink-0">
                        {currentActivity.status === 'completed'
                          ? 'Done'
                          : formatActivityMs(currentActivity.remainingMs)}
                      </span>
                    </div>

                    {currentActivity.durationMs > 0 && (
                      <div className="h-1 rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-white transition-all duration-300"
                          style={{
                            width: `${Math.max(
                              4,
                              Math.min(
                                100,
                                Math.round(
                                  ((currentActivity.durationMs - currentActivity.remainingMs) /
                                    Math.max(1, currentActivity.durationMs)) *
                                    100
                                )
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    )}

                    {activitySnapshot.activities.length > 1 && (
                      <div className="flex items-center gap-1 overflow-x-auto vyc-no-scrollbar">
                        {activitySnapshot.activities.map((act) => (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() => activityManager.selectActivity(act.id)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-mono whitespace-nowrap ${
                              act.id === currentActivity.id
                                ? 'bg-white text-black font-semibold'
                                : 'bg-white/10 text-white/80'
                            }`}
                          >
                            {act.taskName}
                          </button>
                        ))}
                      </div>
                    )}

                    {(currentActivity.status === 'running' || currentActivity.status === 'paused') && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            currentActivity.status === 'running'
                              ? activityManager.pauseActivity(currentActivity.id)
                              : activityManager.resumeActivity(currentActivity.id)
                          }
                          className="flex-1 py-1 rounded-xl bg-white text-black text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                        >
                          {currentActivity.status === 'running' ? (
                            <Pause className="w-3 h-3" />
                          ) : (
                            <Play className="w-3 h-3" />
                          )}
                          <span>{currentActivity.status === 'running' ? 'Pause' : 'Resume'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => activityManager.stopActivity(currentActivity.id)}
                          className="px-2.5 py-1 rounded-xl bg-white/15 text-white text-[11px] font-medium inline-flex items-center gap-1"
                        >
                          <Square className="w-2.5 h-2.5" />
                          <span>Stop</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {previousList.length > 0 && (
                  <div className="space-y-1">
                    <div className="px-1 text-[9px] font-mono uppercase tracking-wider text-white/50">
                      Previous Values
                    </div>
                    {previousList.map((prev) => (
                      <button
                        key={`${prev.id}-${prev.completedAt || prev.startTimestamp}`}
                        type="button"
                        onClick={() => {
                          setQuickMenuOpen(false);
                          onOpenTool?.(prev.toolId);
                        }}
                        className="w-full rounded-xl bg-white/[0.07] hover:bg-white/14 border border-white/10 px-2.5 py-1.5 text-left flex items-center justify-between gap-2"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[11px] text-white/90 truncate">
                          {prev.completionStatus === 'success' ? (
                            <CheckCircle2 className="w-3 h-3 shrink-0 text-white/80" />
                          ) : (
                            <Timer className="w-3 h-3 shrink-0 text-white/70" />
                          )}
                          <span className="truncate">{prev.previousValueSummary || prev.taskName}</span>
                        </span>
                        <span className="text-[9px] font-mono text-white/55 shrink-0 uppercase">
                          {prev.status}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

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

        {/* 5. Tuck aside to right edge */}
        <motion.button
          type="button"
          whileHover={hoverMotion}
          whileTap={tapMotion}
          transition={springOrInstant}
          onClick={() => {
            setQuickMenuOpen(false);
            setTuckedAside(true);
          }}
          aria-label="Hide floating toolbar to side"
          title="Move to side"
          className="w-8 h-5 rounded-full flex items-center justify-center text-white/75 hover:text-white hover:bg-white/14 transition-colors"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </motion.button>
      </div>
      </div>
      )}
    </div>
  );
};
