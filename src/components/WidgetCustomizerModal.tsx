import React from 'react';
import { AnimatePresence, motion, Reorder } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  GripVertical,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getDefaultWidgetDashboardPrefs,
  WIDGET_CATALOG,
} from '../services/widgetsStore';
import {
  WidgetDashboardPrefs,
  WidgetGlassStyle,
  WidgetId,
  WidgetInstanceConfig,
  WidgetSize,
} from '../types/tool';
import { useSubBackHandler } from '../services/navigationStack';

interface WidgetCustomizerModalProps {
  open: boolean;
  prefs: WidgetDashboardPrefs;
  animationsEnabled?: boolean;
  onChange: (next: WidgetDashboardPrefs) => void;
  onClose: () => void;
}

const SIZE_LABELS: Array<{ value: WidgetSize; label: string }> = [
  { value: 'small', label: 'S' },
  { value: 'medium', label: 'M' },
  { value: 'large', label: 'L' },
];

const GLASS_STYLES: Array<{ value: WidgetGlassStyle; label: string; desc: string }> = [
  { value: 'frosted', label: 'Frosted', desc: 'Balanced depth & soft matte sheen' },
  { value: 'crystal', label: 'Crystal', desc: 'Crisp luminous border & clear depth' },
  { value: 'minimal', label: 'Minimal', desc: 'Subtle ultra-clean low-contrast frame' },
];

export const WidgetCustomizerModal: React.FC<WidgetCustomizerModalProps> = ({
  open,
  prefs,
  animationsEnabled = true,
  onChange,
  onClose,
}) => {
  useSubBackHandler('widget-customizer-modal', open, () => {
    onClose();
    return true;
  });

  const handleReorder = (reordered: WidgetInstanceConfig[]) => {
    onChange({ ...prefs, widgets: reordered });
  };

  const toggleWidget = (id: WidgetId) => {
    onChange({
      ...prefs,
      widgets: prefs.widgets.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w)),
    });
  };

  const setWidgetSize = (id: WidgetId, size: WidgetSize) => {
    onChange({
      ...prefs,
      widgets: prefs.widgets.map((w) => (w.id === id ? { ...w, size } : w)),
    });
  };

  const moveWidget = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= prefs.widgets.length) return;
    const next = [...prefs.widgets];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange({ ...prefs, widgets: next });
  };

  const activeCount = prefs.widgets.filter((w) => w.enabled).length;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={animationsEnabled ? { opacity: 0 } : { opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={animationsEnabled ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: animationsEnabled ? 0.18 : 0 }}
          onClick={onClose}
          data-no-swipe="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
        >
          <motion.div
            initial={animationsEnabled ? { opacity: 0, y: 24, scale: 0.97 } : { opacity: 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={animationsEnabled ? { opacity: 0, y: 18, scale: 0.97 } : { opacity: 0 }}
            transition={
              animationsEnabled
                ? { type: 'spring', stiffness: 370, damping: 28 }
                : { duration: 0 }
            }
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl vyc-spatial-dock rounded-3xl overflow-hidden flex flex-col max-h-[88vh]"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-2xl vyc-spatial-tile flex items-center justify-center">
                  <SlidersHorizontal className="w-4 h-4 text-black dark:text-white" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-black dark:text-white">
                    Customize Spatial Widgets
                  </h2>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {activeCount} of {prefs.widgets.length} active · Drag handles to reorder · S / M / L sizing
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChange(getDefaultWidgetDashboardPrefs())}
                  title="Reset widget defaults"
                  className="min-h-[36px] px-3 rounded-full vyc-spatial-pill text-xs font-medium flex items-center gap-1.5 text-black dark:text-white"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close widget customizer"
                  className="min-h-[36px] min-w-[36px] rounded-full vyc-spatial-pill flex items-center justify-center text-black dark:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="p-4 sm:p-5 space-y-5 overflow-y-auto flex-1">
              {/* Glass Appearance Controls */}
              <div className="vyc-spatial-card rounded-2xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-black dark:text-white" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-black dark:text-white">
                      Widget Glass Appearance
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({ ...prefs, specularHighlights: !prefs.specularHighlights })
                    }
                    className={`min-h-[30px] px-3 rounded-full text-[11px] font-medium transition-all ${
                      prefs.specularHighlights
                        ? 'bg-black text-white dark:bg-white dark:text-black'
                        : 'vyc-spatial-pill text-neutral-600 dark:text-neutral-300'
                    }`}
                  >
                    Reflections: {prefs.specularHighlights ? 'On' : 'Off'}
                  </button>
                </div>

                {/* Glass Style */}
                <div className="grid grid-cols-3 gap-2">
                  {GLASS_STYLES.map((style) => {
                    const active = prefs.glassStyle === style.value;
                    return (
                      <button
                        key={style.value}
                        type="button"
                        onClick={() => onChange({ ...prefs, glassStyle: style.value })}
                        className={`rounded-xl p-2.5 text-left transition-all border ${
                          active
                            ? 'bg-black text-white dark:bg-white dark:text-black border-transparent shadow-sm'
                            : 'vyc-spatial-tile text-black dark:text-white border-black/10 dark:border-white/10'
                        }`}
                      >
                        <div className="text-xs font-semibold">{style.label}</div>
                        <div
                          className={`text-[10px] mt-0.5 leading-snug ${
                            active
                              ? 'text-white/75 dark:text-black/75'
                              : 'text-neutral-500 dark:text-neutral-400'
                          }`}
                        >
                          {style.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Sliders */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-600 dark:text-neutral-300 font-medium">
                        Transparency
                      </span>
                      <span className="font-mono text-black dark:text-white">
                        {prefs.transparency}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={92}
                      value={prefs.transparency}
                      onChange={(e) =>
                        onChange({ ...prefs, transparency: Number(e.target.value) })
                      }
                      className="w-full accent-black dark:accent-white cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-600 dark:text-neutral-300 font-medium">
                        Blur Intensity
                      </span>
                      <span className="font-mono text-black dark:text-white">
                        {prefs.blurIntensity}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={32}
                      value={prefs.blurIntensity}
                      onChange={(e) =>
                        onChange({ ...prefs, blurIntensity: Number(e.target.value) })
                      }
                      className="w-full accent-black dark:accent-white cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              {/* Widget List & Reorder */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Dashboard Widgets & Order
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...prefs,
                        widgets: prefs.widgets.map((w) => ({
                          ...w,
                          enabled: activeCount < prefs.widgets.length,
                        })),
                      })
                    }
                    className="text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white flex items-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {activeCount < prefs.widgets.length ? 'Enable All' : 'Hide All'}
                  </button>
                </div>

                <Reorder.Group
                  axis="y"
                  values={prefs.widgets}
                  onReorder={handleReorder}
                  className="space-y-2"
                >
                  {prefs.widgets.map((widget, idx) => {
                    const meta = WIDGET_CATALOG.find((m) => m.id === widget.id);
                    if (!meta) return null;
                    return (
                      <Reorder.Item
                        key={widget.id}
                        value={widget}
                        className={`vyc-spatial-card rounded-2xl px-3.5 py-3 flex items-center justify-between gap-2.5 select-none ${
                          widget.enabled ? 'opacity-100' : 'opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span
                            title="Drag to reorder"
                            className="cursor-grab active:cursor-grabbing text-neutral-400 hover:text-black dark:hover:text-white p-1 shrink-0"
                          >
                            <GripVertical className="w-4 h-4" />
                          </span>

                          <div className="flex flex-col gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveWidget(idx, -1)}
                              aria-label={`Move ${meta.name} up`}
                              className="p-0.5 text-neutral-400 hover:text-black dark:hover:text-white disabled:opacity-25"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === prefs.widgets.length - 1}
                              onClick={() => moveWidget(idx, 1)}
                              aria-label={`Move ${meta.name} down`}
                              className="p-0.5 text-neutral-400 hover:text-black dark:hover:text-white disabled:opacity-25"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-black dark:text-white truncate">
                              {meta.name}
                            </div>
                            <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                              {meta.description}
                            </div>
                          </div>
                        </div>

                        {/* Size selector + Enable toggle */}
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center p-0.5 rounded-xl vyc-spatial-tile">
                            {SIZE_LABELS.map((sz) => (
                              <button
                                key={sz.value}
                                type="button"
                                onClick={() => setWidgetSize(widget.id, sz.value)}
                                className={`min-w-[26px] h-6 rounded-lg text-[11px] font-semibold transition-all ${
                                  widget.size === sz.value
                                    ? 'bg-black text-white dark:bg-white dark:text-black'
                                    : 'text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white'
                                }`}
                              >
                                {sz.label}
                              </button>
                            ))}
                          </div>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={widget.enabled}
                            aria-label={`Toggle ${meta.name}`}
                            onClick={() => toggleWidget(widget.id)}
                            className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                              widget.enabled
                                ? 'bg-black dark:bg-white justify-end'
                                : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-full shadow-sm transition-transform ${
                                widget.enabled
                                  ? 'bg-white dark:bg-black'
                                  : 'bg-white dark:bg-neutral-300'
                              }`}
                            />
                          </button>
                        </div>
                      </Reorder.Item>
                    );
                  })}
                </Reorder.Group>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 border-t border-black/10 dark:border-white/10 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-5 rounded-2xl bg-black text-white dark:bg-white dark:text-black text-xs font-semibold"
              >
                Save & Apply
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
