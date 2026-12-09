import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ImagePlus,
  RotateCcw,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { notify } from '../services/notifications';
import { storageService } from '../services/storage';
import { VISUAL_PRESET_LIST, VISUAL_PRESETS } from '../services/visualPresets';
import { ColorThemeId, VisualExperienceSettings, VisualPreset } from '../types/tool';
import { FloatingGlassToolbar } from './FloatingGlassToolbar';
import { ThemeSelectorGrid } from './ThemeSelectorGrid';
import { MonoButtonSecondary, MonoSurface } from './ToolShell';

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  animationsEnabled: boolean;
}

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  animationsEnabled,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white ${
      checked
        ? 'bg-black border-black dark:bg-white dark:border-white'
        : 'bg-neutral-200 border-black/15 dark:bg-neutral-800 dark:border-white/15'
    }`}
  >
    <motion.span
      layout
      transition={
        animationsEnabled
          ? { type: 'spring', stiffness: 540, damping: 30 }
          : { duration: 0 }
      }
      className={`pointer-events-none block h-[22px] w-[22px] rounded-full shadow-sm ${
        checked
          ? 'translate-x-[20px] bg-white dark:bg-black'
          : 'translate-x-0 bg-black dark:bg-white'
      }`}
    />
  </button>
);

interface VisualExperienceEntryCardProps {
  settings: VisualExperienceSettings;
  onOpen: () => void;
}

export const VisualExperienceEntryCard: React.FC<VisualExperienceEntryCardProps> = ({
  settings,
  onOpen,
}) => {
  const presetMeta = VISUAL_PRESETS[settings.preset] ?? VISUAL_PRESETS.realistic;

  return (
    <button
      type="button"
      onClick={onOpen}
      className={`${MonoSurface} vyc-glass-card vyc-bounce w-full text-left flex items-center justify-between gap-4 hover:border-black/35 dark:hover:border-white/35`}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <span className="vyc-spatial-tile w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-black dark:text-white">
          <Sparkles className="w-5 h-5" strokeWidth={1.85} />
        </span>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-black dark:text-white flex items-center gap-2">
            <span>Visual Experience</span>
            <span className="text-[11px] font-mono font-normal px-2 py-0.5 rounded-full border border-black/12 dark:border-white/15 text-neutral-600 dark:text-neutral-300">
              {presetMeta.label}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-neutral-500 truncate">
            Floating controls {settings.floatingControlsEnabled ? 'On' : 'Off'} ·{' '}
            {settings.transparency}% glass · {settings.blurIntensity}px blur
          </p>
        </div>
      </div>
      <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
    </button>
  );
};

interface VisualExperiencePanelProps {
  settings: VisualExperienceSettings;
  theme: 'dark' | 'light';
  colorTheme?: ColorThemeId;
  isPreviewFavorite: boolean;
  onUpdate: (next: VisualExperienceSettings) => void;
  onSelectColorTheme?: (next: ColorThemeId) => void;
  onBack: () => void;
  onTogglePreviewFavorite: () => void;
  onOpenSearch: () => void;
  onOpenImageLab: () => void;
  onToggleTheme: () => void;
}

export const VisualExperiencePanel: React.FC<VisualExperiencePanelProps> = ({
  settings,
  theme,
  colorTheme = 'monochrome',
  isPreviewFavorite,
  onUpdate,
  onSelectColorTheme,
  onBack,
  onTogglePreviewFavorite,
  onOpenSearch,
  onOpenImageLab,
  onToggleTheme,
}) => {
  const [sceneMode, setSceneMode] = useState<'studio' | 'custom'>('studio');
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string>('');
  const [highlightControls, setHighlightControls] = useState(false);
  const controlsRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const presetMeta = VISUAL_PRESETS[settings.preset] ?? VISUAL_PRESETS.realistic;
  const animated = settings.animationsEnabled;

  const updateField = <K extends keyof VisualExperienceSettings>(
    key: K,
    value: VisualExperienceSettings[K]
  ) => {
    onUpdate({
      ...settings,
      [key]: value,
    });
  };

  const handleRestoreDefaults = () => {
    const defaults = storageService.getDefaultVisualExperience();
    onUpdate(defaults);
    notify({
      type: 'info',
      title: 'Visual Experience Reset',
      message: 'Restored default preset, glass transparency, blur, and animation settings.',
    });
  };

  const handleEditFromToolbar = () => {
    controlsRef.current?.scrollIntoView({
      behavior: animated ? 'smooth' : 'auto',
      block: 'nearest',
    });
    setHighlightControls(true);
    window.setTimeout(() => setHighlightControls(false), 700);
  };

  const handlePickPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customPhotoUrl) URL.revokeObjectURL(customPhotoUrl);
    const nextUrl = URL.createObjectURL(file);
    setCustomPhotoUrl(nextUrl);
    setSceneMode('custom');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-28">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <motion.button
            type="button"
            whileTap={animated ? { scale: 0.88 } : undefined}
            transition={animated ? { type: 'spring', stiffness: 520, damping: 20 } : { duration: 0 }}
            onClick={onBack}
            aria-label="Back to Profile and Preferences"
            className="vyc-spatial-tile min-h-[44px] min-w-[44px] shrink-0 rounded-xl flex items-center justify-center text-black dark:text-white hover:bg-black/10 dark:hover:bg-white/14 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </motion.button>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Visual Experience</h1>
            <p className="mt-1 text-xs sm:text-sm text-neutral-500">
              Customize floating glass controls and Realistic, Natural, or Soft visual presets.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRestoreDefaults}
          className="vyc-bounce inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-xl border border-black/12 dark:border-white/14 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:text-black dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/8 shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Restore Defaults</span>
          <span className="sm:hidden">Reset</span>
        </button>
      </div>

      {/* Live Interactive Preview Stage */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-mono uppercase tracking-wider text-neutral-500">
            Live Preview · {presetMeta.label}
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePickPhoto}
              className="hidden"
            />
            {customPhotoUrl && sceneMode === 'custom' && (
              <button
                type="button"
                onClick={() => setSceneMode('studio')}
                className="text-xs font-medium text-neutral-500 hover:text-black dark:hover:text-white"
              >
                Studio Scene
              </button>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>Test Photo</span>
            </button>
          </div>
        </div>

        <div className="relative h-[300px] sm:h-[340px] w-full rounded-[26px] overflow-hidden border border-black/15 dark:border-white/18 bg-[#0B0B0D] select-none shadow-lg">
          {/* Filtered Visual Canvas */}
          <div
            style={{
              filter: presetMeta.filterCss,
              transition: animated ? 'filter 240ms ease, transform 240ms ease' : 'none',
            }}
            className="absolute inset-0 w-full h-full"
          >
            {sceneMode === 'custom' && customPhotoUrl ? (
              <img
                src={customPhotoUrl}
                alt="Custom visual preset preview"
                className="w-full h-full object-cover"
              />
            ) : (
              /* High-detail built-in Studio Preview Scene (100% offline, shows sharpness/contrast/softness clearly) */
              <div className="relative w-full h-full overflow-hidden bg-gradient-to-br from-[#1b2232] via-[#2c2538] to-[#0e1015]">
                {/* Ambient studio light & depth gradients */}
                <div className="absolute -top-16 -left-12 w-72 h-72 rounded-full bg-gradient-to-br from-amber-200/35 via-rose-300/20 to-transparent blur-2xl" />
                <div className="absolute top-12 right-6 w-64 h-64 rounded-full bg-gradient-to-bl from-sky-300/30 via-indigo-400/20 to-transparent blur-2xl" />
                <div className="absolute -bottom-16 left-1/3 w-80 h-60 rounded-full bg-gradient-to-tr from-emerald-300/25 via-teal-200/15 to-transparent blur-2xl" />

                {/* Crisp architectural & optical geometry to clearly differentiate Realistic vs Natural vs Soft */}
                <svg
                  viewBox="0 0 800 440"
                  preserveAspectRatio="xMidYMid slice"
                  className="w-full h-full relative z-10"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="vycHorizon" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#141720" stopOpacity="0.2" />
                      <stop offset="55%" stopColor="#2c3144" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="#090a0d" stopOpacity="0.92" />
                    </linearGradient>
                    <linearGradient id="vycSphere" x1="0.2" y1="0.1" x2="0.85" y2="0.9">
                      <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
                      <stop offset="45%" stopColor="#b8c0d4" stopOpacity="0.65" />
                      <stop offset="100%" stopColor="#161822" stopOpacity="0.95" />
                    </linearGradient>
                    <linearGradient id="vycRidge1" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#3c4359" stopOpacity="0.9" />
                      <stop offset="100%" stopColor="#12141c" stopOpacity="0.98" />
                    </linearGradient>
                  </defs>

                  <rect width="800" height="440" fill="url(#vycHorizon)" />

                  {/* Fine optical grid lines (reveal sharpness in Realistic vs smoothness in Soft) */}
                  <g stroke="#ffffff" strokeOpacity="0.09" strokeWidth="1">
                    <line x1="0" y1="110" x2="800" y2="110" />
                    <line x1="0" y1="220" x2="800" y2="220" />
                    <line x1="0" y1="330" x2="800" y2="330" />
                    <line x1="200" y1="0" x2="200" y2="440" />
                    <line x1="400" y1="0" x2="400" y2="440" />
                    <line x1="600" y1="0" x2="600" y2="440" />
                  </g>

                  {/* Luminous celestial sphere */}
                  <circle cx="560" cy="145" r="78" fill="url(#vycSphere)" />
                  <circle
                    cx="560"
                    cy="145"
                    r="102"
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity="0.22"
                    strokeWidth="1.2"
                  />

                  {/* Layered architectural ridges */}
                  <path
                    d="M0 300 L145 190 L285 265 L445 160 L620 275 L800 185 L800 440 L0 440 Z"
                    fill="url(#vycRidge1)"
                  />
                  <path
                    d="M0 345 L190 250 L360 320 L540 225 L710 310 L800 265 L800 440 L0 440 Z"
                    fill="#0d0f14"
                    fillOpacity="0.88"
                  />

                  {/* Crisp studio subject silhouette / foreground pillar */}
                  <rect
                    x="130"
                    y="120"
                    width="136"
                    height="196"
                    rx="20"
                    fill="#14161d"
                    stroke="#ffffff"
                    strokeOpacity="0.28"
                    strokeWidth="1.5"
                  />
                  <circle cx="198" cy="196" r="36" fill="#ffffff" fillOpacity="0.16" />
                  <circle
                    cx="198"
                    cy="196"
                    r="24"
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity="0.65"
                    strokeWidth="2"
                  />
                  <line
                    x1="158"
                    y1="262"
                    x2="238"
                    y2="262"
                    stroke="#ffffff"
                    strokeOpacity="0.55"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <line
                    x1="172"
                    y1="278"
                    x2="224"
                    y2="278"
                    stroke="#ffffff"
                    strokeOpacity="0.3"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            )}
          </div>

          {/* Soft preset gentle glow overlay */}
          <div
            aria-hidden="true"
            style={{
              backgroundColor: presetMeta.overlayTint,
              transition: animated ? 'background-color 240ms ease' : 'none',
            }}
            className="pointer-events-none absolute inset-0"
          />

          {/* Top Preview HUD */}
          <div className="relative z-10 flex items-center justify-between gap-2 p-3.5 pointer-events-none">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/45 backdrop-blur-md border border-white/18 text-[11px] font-mono text-white">
              <span className="w-1.5 h-1.5 rounded-full bg-white" />
              <span>{presetMeta.label}</span>
              <span className="text-white/55">·</span>
              <span>{settings.transparency}%</span>
              <span className="text-white/55">·</span>
              <span>{settings.blurIntensity}px</span>
            </div>
            <div className="px-2.5 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/15 text-[11px] text-white/85">
              {presetMeta.shortTag}
            </div>
          </div>

          {/* Vertical Floating Glass Toolbar Positioned on Right Side Over Preview */}
          <div className="absolute right-3.5 sm:right-4 bottom-4 z-20 flex items-end justify-end pointer-events-none">
            <AnimatePresence mode="wait">
              {settings.floatingControlsEnabled ? (
                <motion.div
                  key="floating-toolbar-visible"
                  initial={animated ? { opacity: 0, x: 14, scale: 0.94 } : { opacity: 1 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={animated ? { opacity: 0, x: 12, scale: 0.94 } : { opacity: 0 }}
                  transition={
                    animated
                      ? { type: 'spring', stiffness: 440, damping: 26 }
                      : { duration: 0 }
                  }
                  className="pointer-events-auto"
                >
                  <FloatingGlassToolbar
                    compact
                    settings={settings}
                    isFavorite={isPreviewFavorite}
                    onToggleFavorite={onTogglePreviewFavorite}
                    onEdit={handleEditFromToolbar}
                    onSearch={onOpenSearch}
                    onSelectPreset={(preset) => updateField('preset', preset)}
                    onOpenImageLab={onOpenImageLab}
                    onToggleTheme={onToggleTheme}
                    theme={theme}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="floating-toolbar-hidden"
                  initial={animated ? { opacity: 0, y: 8 } : { opacity: 1 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={animated ? { opacity: 0 } : { opacity: 0 }}
                  transition={animated ? { duration: 0.18 } : { duration: 0 }}
                  className="px-4 py-2 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-xs text-white/75"
                >
                  Floating controls disabled
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* Appearance -> Themes Selector */}
      {onSelectColorTheme && (
        <section className={`${MonoSurface} space-y-3`}>
          <ThemeSelectorGrid
            selectedTheme={colorTheme}
            animationsEnabled={animated}
            onSelectTheme={onSelectColorTheme}
          />
        </section>
      )}

      {/* Visual Presets Selector */}
      <section className={`${MonoSurface} space-y-3.5`}>
        <div>
          <h2 className="text-base font-semibold">Visual Presets</h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Select how visual previews, glass surfaces, and media panels render across Vyc Versa.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {VISUAL_PRESET_LIST.map((preset) => {
            const active = settings.preset === preset.id;
            return (
              <motion.button
                key={preset.id}
                type="button"
                whileTap={animated ? { scale: 0.96 } : undefined}
                transition={animated ? { type: 'spring', stiffness: 500, damping: 24 } : { duration: 0 }}
                onClick={() => updateField('preset', preset.id as VisualPreset)}
                className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between gap-2 transition-colors ${
                  active
                    ? 'bg-black text-white border-black dark:bg-white dark:text-black dark:border-white'
                    : 'vyc-glass-card bg-white dark:bg-black/40 border-black/12 dark:border-white/14 hover:border-black/35 dark:hover:border-white/35'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <span className="text-sm font-semibold">{preset.label}</span>
                  {active && <Check className="w-4 h-4 shrink-0" />}
                </div>
                <p
                  className={`text-xs leading-relaxed ${
                    active ? 'opacity-80' : 'text-neutral-500 dark:text-neutral-400'
                  }`}
                >
                  {preset.description}
                </p>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Customization Controls */}
      <section
        ref={controlsRef}
        className={`${MonoSurface} divide-y divide-black/10 dark:divide-white/10 transition-shadow ${
          highlightControls ? 'ring-2 ring-black dark:ring-white' : ''
        }`}
      >
        <div className="pb-4 flex items-center gap-2">
          <Sliders className="w-4 h-4 text-neutral-500" />
          <h2 className="text-base font-semibold">Floating Controls & Glass Tuning</h2>
        </div>

        {/* Enable / Disable Floating Controls */}
        <div className="py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-sm font-semibold">Floating Controls</div>
            <div className="text-xs text-neutral-500">
              Show the floating glass toolbar over previews and active tool workspaces.
            </div>
          </div>
          <ToggleSwitch
            checked={settings.floatingControlsEnabled}
            onChange={(next) => updateField('floatingControlsEnabled', next)}
            label="Enable floating controls"
            animationsEnabled={animated}
          />
        </div>

        {/* Transparency Slider */}
        <div className="py-4 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Transparency</div>
              <div className="text-xs text-neutral-500">
                Adjust see-through glass opacity for floating surfaces.
              </div>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums px-2.5 py-1 rounded-lg bg-black/5 dark:bg-white/10">
              {settings.transparency}%
            </span>
          </div>
          <input
            type="range"
            min={15}
            max={90}
            step={1}
            value={settings.transparency}
            onChange={(e) => updateField('transparency', Number(e.target.value))}
            aria-label="Adjust transparency"
            className="w-full accent-black dark:accent-white cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono text-neutral-500">
            <span>Frosted (15%)</span>
            <span>Clear Glass (90%)</span>
          </div>
        </div>

        {/* Blur Intensity Slider */}
        <div className="py-4 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Blur Intensity</div>
              <div className="text-xs text-neutral-500">
                Control backdrop frost depth behind floating glass controls.
              </div>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums px-2.5 py-1 rounded-lg bg-black/5 dark:bg-white/10">
              {settings.blurIntensity}px
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={36}
            step={1}
            value={settings.blurIntensity}
            onChange={(e) => updateField('blurIntensity', Number(e.target.value))}
            aria-label="Adjust blur intensity"
            className="w-full accent-black dark:accent-white cursor-pointer"
          />
          <div className="flex justify-between text-[11px] font-mono text-neutral-500">
            <span>Sharp (0px)</span>
            <span>Deep Frost (36px)</span>
          </div>
        </div>

        {/* Enable / Disable Animations */}
        <div className="py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-sm font-semibold">Smooth Animations</div>
            <div className="text-xs text-neutral-500">
              Enable spring touch motion and quick-action transitions.
            </div>
          </div>
          <ToggleSwitch
            checked={settings.animationsEnabled}
            onChange={(next) => updateField('animationsEnabled', next)}
            label="Enable animations"
            animationsEnabled={animated}
          />
        </div>

        {/* Restore Default Settings */}
        <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-neutral-500">
            Preferences save automatically to this device.
          </div>
          <button
            type="button"
            onClick={handleRestoreDefaults}
            className={MonoButtonSecondary}
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restore Default Settings</span>
          </button>
        </div>
      </section>
    </div>
  );
};
