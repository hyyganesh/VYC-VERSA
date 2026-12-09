import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeftRight,
  Bookmark,
  Calculator,
  Clock,
  Code2,
  FileText,
  FolderArchive,
  Globe,
  Home,
  Image,
  Layers,
  Plus,
  QrCode,
  Search,
  Shield,
  Timer,
  Type,
  X,
} from 'lucide-react';
import { NavTab, ToolCategoryId } from '../types/tool';

interface QuickShortcut {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  action: { type: 'tool'; toolId: string } | { type: 'category'; categoryId: ToolCategoryId } | { type: 'tab'; tab: NavTab };
}

const QUICK_LAUNCH_TILES: QuickShortcut[] = [
  { id: 'ql-calc', label: 'Calc', icon: Calculator, action: { type: 'tool', toolId: 'standard-calculator' } },
  { id: 'ql-convert', label: 'Convert', icon: ArrowLeftRight, action: { type: 'category', categoryId: 'converters' } },
  { id: 'ql-qr', label: 'QR Code', icon: QrCode, action: { type: 'tool', toolId: 'qr-code-generator' } },
  { id: 'ql-image', label: 'Images', icon: Image, action: { type: 'category', categoryId: 'image' } },
  { id: 'ql-pdf', label: 'PDF', icon: FileText, action: { type: 'tool', toolId: 'images-to-pdf' } },
  { id: 'ql-text', label: 'Text', icon: Type, action: { type: 'category', categoryId: 'text' } },
  { id: 'ql-files', label: 'ZIP', icon: FolderArchive, action: { type: 'tool', toolId: 'zip-creator' } },
  { id: 'ql-timer', label: 'Timer', icon: Timer, action: { type: 'tool', toolId: 'stopwatch' } },
  { id: 'ql-dev', label: 'JSON', icon: Code2, action: { type: 'tool', toolId: 'json-formatter' } },
  { id: 'ql-net', label: 'Network', icon: Globe, action: { type: 'category', categoryId: 'network' } },
  { id: 'ql-vault', label: 'Vault', icon: Shield, action: { type: 'tool', toolId: 'local-privacy-vault' } },
  { id: 'ql-all', label: 'All 130', icon: Layers, action: { type: 'tab', tab: 'explore' } },
];

interface FloatingDockProps {
  activeTab: NavTab;
  activeToolId: string | null;
  isDrawerOpen: boolean;
  animationsEnabled?: boolean;
  onOpenSearch: () => void;
  onToggleDrawer: (open: boolean) => void;
  onSelectTab: (tab: NavTab) => void;
  onOpenTool: (toolId: string) => void;
  onSelectCategory: (categoryId: ToolCategoryId) => void;
}

const DOCK_TABS: Array<{
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'explore', label: 'Explore', icon: Layers },
  { id: 'favorites', label: 'Favorites', icon: Bookmark },
  { id: 'history', label: 'History', icon: Clock },
];

const MORPH_SPRING = {
  type: 'spring' as const,
  stiffness: 490,
  damping: 25,
  mass: 0.62,
};

const BOUNCE_SPRING = {
  type: 'spring' as const,
  stiffness: 560,
  damping: 19,
  mass: 0.55,
};

export const FloatingDock: React.FC<FloatingDockProps> = ({
  activeTab,
  activeToolId,
  isDrawerOpen,
  animationsEnabled = true,
  onOpenSearch,
  onToggleDrawer,
  onSelectTab,
  onOpenTool,
  onSelectCategory,
}) => {
  const [isFlashing, setIsFlashing] = useState(false);
  const flashTimerRef = useRef<number | null>(null);

  const morphTransition = animationsEnabled ? MORPH_SPRING : { duration: 0 };
  const bounceTransition = animationsEnabled ? BOUNCE_SPRING : { duration: 0 };
  const tapMotion = animationsEnabled ? { scale: 0.84 } : undefined;
  const hoverMotion = animationsEnabled ? { scale: 1.09 } : undefined;

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onToggleDrawer(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDrawerOpen, onToggleDrawer]);

  const triggerFlashAndToggle = () => {
    if (animationsEnabled) {
      setIsFlashing(true);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setIsFlashing(false), 210);
    }
    onToggleDrawer(!isDrawerOpen);
  };

  const handleShortcutClick = (tile: QuickShortcut) => {
    onToggleDrawer(false);
    if (tile.action.type === 'tool') {
      onOpenTool(tile.action.toolId);
    } else if (tile.action.type === 'category') {
      onSelectCategory(tile.action.categoryId);
    } else {
      onSelectTab(tile.action.tab);
    }
  };

  return (
    <>
      <AnimatePresence>
        {isDrawerOpen && (
          <motion.div
            key="dock-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => onToggleDrawer(false)}
            className="fixed inset-0 z-40 bg-black/50 dark:bg-black/70 backdrop-blur-[2px]"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <div className="fixed bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 w-full max-w-[448px] px-3.5 pb-[env(safe-area-inset-bottom)] pointer-events-none">
        <div className="relative flex items-end justify-between gap-2.5 sm:gap-3 pointer-events-auto">
          {/* Bottom Navigation Pill <-> 4x3 Quick-Launch Drawer */}
          <motion.div
            initial={false}
            animate={{
              height: isDrawerOpen ? 276 : 58,
              borderRadius: isDrawerOpen ? 28 : 29,
            }}
            transition={morphTransition}
            style={{ transformOrigin: 'bottom right', willChange: 'height, border-radius' }}
            className="vyc-spatial-dock relative flex-1 min-w-0 overflow-hidden"
          >
            {/* Top specular sheen line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-5 top-0 h-px bg-gradient-to-r from-transparent via-white/75 dark:via-white/35 to-transparent"
            />

            {/* Collapsed State: 4-Icon Navigation Pill Bar */}
            <motion.nav
              initial={false}
              animate={
                isDrawerOpen
                  ? { opacity: 0, scale: 0.9, y: 8, pointerEvents: 'none' as const }
                  : { opacity: 1, scale: 1, y: 0, pointerEvents: 'auto' as const }
              }
              transition={animationsEnabled ? { duration: 0.14, ease: [0.22, 1, 0.36, 1] } : { duration: 0 }}
              aria-label="Primary navigation"
              aria-hidden={isDrawerOpen}
              className="absolute inset-x-0 bottom-0 h-[58px] px-2 grid grid-cols-4 items-center gap-0.5"
            >
              {DOCK_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = !activeToolId && activeTab === tab.id;
                return (
                  <motion.button
                    key={tab.id}
                    type="button"
                    whileHover={hoverMotion}
                    whileTap={tapMotion}
                    transition={bounceTransition}
                    onClick={() => onSelectTab(tab.id)}
                    aria-label={tab.label}
                    aria-current={isActive ? 'page' : undefined}
                    title={tab.label}
                    className={`relative min-h-[42px] min-w-[40px] flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white transition-colors duration-150 ${
                      isActive
                        ? 'vyc-dock-tab-active text-black dark:text-white'
                        : 'text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-[20px] h-[20px]" strokeWidth={isActive ? 2.2 : 1.75} />
                  </motion.button>
                );
              })}
            </motion.nav>

            {/* Expanded State: 4x3 Glass Tile Quick-Launch Drawer */}
            <motion.div
              initial={false}
              animate={
                isDrawerOpen
                  ? { opacity: 1, scale: 1, y: 0, pointerEvents: 'auto' as const }
                  : { opacity: 0, scale: 0.9, y: 16, pointerEvents: 'none' as const }
              }
              transition={morphTransition}
              role="menu"
              aria-label="Quick launch tools and categories"
              aria-hidden={!isDrawerOpen}
              className="absolute inset-0 p-3 sm:p-4 flex items-center justify-center"
            >
              <div className="w-full grid grid-cols-4 gap-2">
                {QUICK_LAUNCH_TILES.map((tile, index) => {
                  const Icon = tile.icon;
                  return (
                    <motion.button
                      key={tile.id}
                      type="button"
                      tabIndex={isDrawerOpen ? 0 : -1}
                      initial={false}
                      animate={
                        isDrawerOpen
                          ? { opacity: 1, scale: 1, y: 0 }
                          : { opacity: 0, scale: 0.78, y: 12 }
                      }
                      transition={
                        animationsEnabled
                          ? {
                              ...BOUNCE_SPRING,
                              delay: isDrawerOpen ? Math.min(index * 0.012, 0.1) : 0,
                            }
                          : { duration: 0 }
                      }
                      whileHover={animationsEnabled ? { scale: 1.07, y: -2 } : undefined}
                      whileTap={animationsEnabled ? { scale: 0.84 } : undefined}
                      onClick={() => handleShortcutClick(tile)}
                      className="group flex flex-col items-center justify-center gap-1 py-1 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
                    >
                      <span className="vyc-spatial-tile w-11 h-11 sm:w-12 sm:h-12 rounded-[15px] flex items-center justify-center text-black dark:text-white group-hover:bg-black/14 dark:group-hover:bg-white/18 transition-colors">
                        <Icon className="w-[19px] h-[19px] sm:w-[21px] sm:h-[21px]" strokeWidth={1.85} />
                      </span>
                      <span className="text-[10px] sm:text-[11px] font-medium text-neutral-700 dark:text-neutral-300 leading-none truncate max-w-full whitespace-nowrap">
                        {tile.label}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>

          {/* Bottom-Right Vertical Stack: Enlarged Floating Glass Search Circle directly above Floating Plus (+) Button */}
          <div className="flex flex-col items-center gap-3 shrink-0">
            {/* Enlarged Floating Circular Glass Search Button (66px, directly above Plus) */}
            <div className="relative">
              {animationsEnabled && (
                <motion.span
                  aria-hidden="true"
                  animate={{ opacity: [0.35, 0.72, 0.35], scale: [0.95, 1.08, 0.95] }}
                  transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                  className="vyc-plus-halo pointer-events-none absolute -inset-1.5 rounded-full blur-md"
                />
              )}
              <motion.button
                type="button"
                whileHover={animationsEnabled ? { scale: 1.07, y: -2 } : undefined}
                whileTap={animationsEnabled ? { scale: 0.88 } : undefined}
                transition={bounceTransition}
                onClick={onOpenSearch}
                aria-label="Search tools"
                title="Search 130+ tools"
                style={{
                  borderColor: 'var(--vyc-border-strong, var(--vyc-glass-border))',
                  boxShadow:
                    'inset 0 1.5px 0 rgba(255,255,255,0.34), 0 0 22px -6px var(--vyc-accent-glow, rgba(20,112,247,0.48)), 0 14px 30px -10px rgba(0,0,0,0.6)',
                }}
                className="vyc-spatial-toggle relative shrink-0 w-[66px] h-[66px] rounded-full flex items-center justify-center text-black dark:text-white border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
              >
                <Search className="relative z-10 w-[25px] h-[25px]" strokeWidth={2.2} />
              </motion.button>
            </div>

            {/* Separate Floating Circular Plus (+) Button directly below Search Circle */}
            <div className="relative">
              {animationsEnabled && (
                <motion.span
                  aria-hidden="true"
                  animate={
                    isDrawerOpen
                      ? { opacity: 0.65, scale: 1.08 }
                      : { opacity: [0.3, 0.68, 0.3], scale: [0.93, 1.12, 0.93] }
                  }
                  transition={
                    isDrawerOpen
                      ? { duration: 0.2 }
                      : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
                  }
                  className="vyc-plus-halo pointer-events-none absolute -inset-2 rounded-full blur-md"
                />
              )}

              <motion.button
                type="button"
                data-flashing={animationsEnabled && isFlashing}
                whileHover={animationsEnabled ? { scale: 1.08, y: -2 } : undefined}
                whileTap={animationsEnabled ? { scale: 0.84 } : undefined}
                animate={
                  animationsEnabled && !isDrawerOpen
                    ? { y: [0, -3, 0], scale: isFlashing ? 1.08 : 1 }
                    : { y: 0, scale: isFlashing ? 1.08 : 1 }
                }
                transition={
                  animationsEnabled && !isDrawerOpen
                    ? {
                        y: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
                        scale: bounceTransition,
                      }
                    : bounceTransition
                }
                onClick={triggerFlashAndToggle}
                aria-label={isDrawerOpen ? 'Close quick launch menu' : 'Open quick launch menu'}
                aria-expanded={isDrawerOpen}
                style={{
                  borderColor: 'var(--vyc-border-strong, var(--vyc-glass-border))',
                  boxShadow:
                    'inset 0 1.5px 0 rgba(255,255,255,0.28), 0 0 18px -6px var(--vyc-accent-glow, rgba(20,112,247,0.42)), 0 12px 26px -10px rgba(0,0,0,0.55)',
                }}
                className="vyc-spatial-toggle relative shrink-0 w-[58px] h-[58px] rounded-full flex items-center justify-center text-black dark:text-white border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
              >
                <motion.span
                  animate={
                    animationsEnabled
                      ? { rotate: isDrawerOpen ? 90 : 0, scale: isFlashing ? 1.12 : 1 }
                      : { rotate: 0, scale: 1 }
                  }
                  transition={bounceTransition}
                  className="relative z-10 flex items-center justify-center"
                >
                  {isDrawerOpen ? (
                    <X className="w-[22px] h-[22px]" strokeWidth={2.25} />
                  ) : (
                    <Plus className="w-[23px] h-[23px]" strokeWidth={2.15} />
                  )}
                </motion.span>
              </motion.button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
