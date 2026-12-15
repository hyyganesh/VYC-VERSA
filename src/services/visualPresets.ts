import { ColorThemeId, VisualExperienceSettings, VisualPreset } from '../types/tool';
import { COLOR_THEMES } from './colorThemes';

export interface VisualPresetMeta {
  id: VisualPreset;
  label: string;
  shortTag: string;
  description: string;
  filterCss: string;
  softness: number;
  overlayTint: string;
  borderAlpha: number;
  // Global glass & surface multipliers per preset
  glassAlphaScale: number;
  blurScale: number;
  blurOffset: number;
  saturation: number;
  darkBorderAlpha: number;
  lightBorderAlpha: number;
  darkHighlightAlpha: number;
  lightHighlightAlpha: number;
  darkDockShadow: string;
  lightDockShadow: string;
  darkToggleShadow: string;
  lightToggleShadow: string;
  darkActiveBg: string;
  lightActiveBg: string;
  darkActiveShadow: string;
  lightActiveShadow: string;
  darkCardShadow: string;
  lightCardShadow: string;
}

export const VISUAL_PRESETS: Record<VisualPreset, VisualPresetMeta> = {
  realistic: {
    id: 'realistic',
    label: 'Realistic',
    shortTag: 'Sharp · True Detail',
    description: 'Natural appearance, sharp details and original image quality.',
    filterCss: 'contrast(1) saturate(1) brightness(1)',
    softness: 0,
    overlayTint: 'rgba(0, 0, 0, 0)',
    borderAlpha: 0.24,
    glassAlphaScale: 1.0,
    blurScale: 1.0,
    blurOffset: 0,
    saturation: 150,
    darkBorderAlpha: 0.18,
    lightBorderAlpha: 0.14,
    darkHighlightAlpha: 0.26,
    lightHighlightAlpha: 0.92,
    darkDockShadow:
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.26), inset 0 -1px 0 0 rgba(0, 0, 0, 0.2), 0 20px 44px -14px rgba(0, 0, 0, 0.64)',
    lightDockShadow:
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.92), inset 0 -1px 0 0 rgba(0, 0, 0, 0.08), 0 18px 38px -14px rgba(0, 0, 0, 0.22)',
    darkToggleShadow:
      'inset 0 1.5px 0 0 rgba(255, 255, 255, 0.28), inset 0 -1px 2px 0 rgba(0, 0, 0, 0.26), 0 14px 32px -10px rgba(0, 0, 0, 0.6)',
    lightToggleShadow:
      'inset 0 1.5px 0 0 rgba(255, 255, 255, 0.95), inset 0 -1px 2px 0 rgba(0, 0, 0, 0.1), 0 12px 28px -10px rgba(0, 0, 0, 0.2)',
    darkActiveBg: 'rgba(255, 255, 255, 0.2)',
    lightActiveBg: 'rgba(0, 0, 0, 0.14)',
    darkActiveShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.36)',
    lightActiveShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.6)',
    darkCardShadow:
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.08), 0 8px 20px -16px rgba(0, 0, 0, 0.45)',
    lightCardShadow:
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.8), 0 8px 20px -16px rgba(0, 0, 0, 0.16)',
  },
  natural: {
    id: 'natural',
    label: 'Natural',
    shortTag: 'Balanced · Soft Contrast',
    description: 'Balanced appearance with soft contrast and natural lighting.',
    filterCss: 'contrast(0.94) saturate(0.92) brightness(1.03)',
    softness: 0.3,
    overlayTint: 'rgba(255, 250, 242, 0.045)',
    borderAlpha: 0.28,
    glassAlphaScale: 0.9,
    blurScale: 1.05,
    blurOffset: 2,
    saturation: 140,
    darkBorderAlpha: 0.15,
    lightBorderAlpha: 0.11,
    darkHighlightAlpha: 0.21,
    lightHighlightAlpha: 0.85,
    darkDockShadow:
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.21), inset 0 -1px 0 0 rgba(0, 0, 0, 0.14), 0 18px 40px -15px rgba(0, 0, 0, 0.5)',
    lightDockShadow:
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.85), inset 0 -1px 0 0 rgba(0, 0, 0, 0.05), 0 16px 34px -15px rgba(0, 0, 0, 0.15)',
    darkToggleShadow:
      'inset 0 1.5px 0 0 rgba(255, 255, 255, 0.22), inset 0 -1px 2px 0 rgba(0, 0, 0, 0.18), 0 12px 28px -10px rgba(0, 0, 0, 0.48)',
    lightToggleShadow:
      'inset 0 1.5px 0 0 rgba(255, 255, 255, 0.88), inset 0 -1px 2px 0 rgba(0, 0, 0, 0.07), 0 10px 24px -10px rgba(0, 0, 0, 0.14)',
    darkActiveBg: 'rgba(255, 255, 255, 0.16)',
    lightActiveBg: 'rgba(0, 0, 0, 0.1)',
    darkActiveShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.28)',
    lightActiveShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.5)',
    darkCardShadow:
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.065), 0 10px 24px -16px rgba(0, 0, 0, 0.36)',
    lightCardShadow:
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.72), 0 10px 24px -16px rgba(0, 0, 0, 0.11)',
  },
  soft: {
    id: 'soft',
    label: 'Soft',
    shortTag: 'Smooth · Gentle Glow',
    description: 'Smooth appearance with subtle blur, softer contrast and gentle visual effects.',
    filterCss: 'blur(0.75px) contrast(0.88) saturate(0.84) brightness(1.05)',
    softness: 0.7,
    overlayTint: 'rgba(255, 255, 255, 0.075)',
    borderAlpha: 0.34,
    glassAlphaScale: 0.78,
    blurScale: 1.25,
    blurOffset: 6,
    saturation: 165,
    darkBorderAlpha: 0.12,
    lightBorderAlpha: 0.08,
    darkHighlightAlpha: 0.18,
    lightHighlightAlpha: 0.78,
    darkDockShadow:
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.18), 0 22px 52px -14px rgba(0, 0, 0, 0.38), 0 0 24px -10px rgba(255, 255, 255, 0.12)',
    lightDockShadow:
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.78), 0 20px 46px -14px rgba(0, 0, 0, 0.1)',
    darkToggleShadow:
      'inset 0 1.5px 0 0 rgba(255, 255, 255, 0.2), 0 16px 36px -10px rgba(0, 0, 0, 0.36), 0 0 20px -8px rgba(255, 255, 255, 0.14)',
    lightToggleShadow:
      'inset 0 1.5px 0 0 rgba(255, 255, 255, 0.85), 0 14px 32px -10px rgba(0, 0, 0, 0.09)',
    darkActiveBg: 'rgba(255, 255, 255, 0.14)',
    lightActiveBg: 'rgba(0, 0, 0, 0.075)',
    darkActiveShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 0 14px rgba(255, 255, 255, 0.12)',
    lightActiveShadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.55), 0 2px 10px rgba(0, 0, 0, 0.06)',
    darkCardShadow:
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.055), 0 14px 30px -16px rgba(0, 0, 0, 0.28)',
    lightCardShadow:
      'inset 0 1px 0 0 rgba(255, 255, 255, 0.65), 0 12px 28px -16px rgba(0, 0, 0, 0.08)',
  },
};

export const VISUAL_PRESET_LIST: VisualPresetMeta[] = [
  VISUAL_PRESETS.realistic,
  VISUAL_PRESETS.natural,
  VISUAL_PRESETS.soft,
];

function computeNormalizedGlassParams(settings: VisualExperienceSettings) {
  const presetMeta = VISUAL_PRESETS[settings.preset] ?? VISUAL_PRESETS.realistic;
  const clampedTransparency = Math.max(15, Math.min(90, settings.transparency));
  const clampedBlur = Math.max(0, Math.min(36, settings.blurIntensity));

  const baseFillAlpha = (100 - clampedTransparency) / 100;
  const fillAlpha = Number(
    Math.max(0.08, Math.min(0.86, baseFillAlpha * presetMeta.glassAlphaScale)).toFixed(2)
  );

  // Respect 0px sharp setting when user sets blurIntensity to 0, otherwise blend preset diffusion
  const effectiveBlur =
    clampedBlur === 0
      ? Math.round(presetMeta.blurOffset * 0.5)
      : Math.min(44, Math.round(clampedBlur * presetMeta.blurScale + presetMeta.blurOffset));

  return {
    presetMeta,
    fillAlpha,
    effectiveBlur,
    backdropCss: `blur(${effectiveBlur}px) saturate(${presetMeta.saturation}%)`,
  };
}

/**
 * Applies the selected Visual Preset + glass tuning globally via CSS custom
 * properties on `:root` so the bottom navigation dock, `+` button, active
 * indicators, cards, floating toolbars, and image surfaces stay synchronized.
 */
export function applyGlobalVisualTheme(
  settings: VisualExperienceSettings,
  theme: 'dark' | 'light',
  colorTheme: ColorThemeId = 'liquid-glass'
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const { presetMeta, fillAlpha, effectiveBlur, backdropCss } =
    computeNormalizedGlassParams(settings);
  const palette = COLOR_THEMES[colorTheme] ?? COLOR_THEMES['liquid-glass'];
  const isForcedDarkPalette =
    palette.id === 'midnight-crimson' || palette.id === 'aurora-blue';
  const isLiquidGlassLight = palette.id === 'liquid-glass' && theme === 'light';
  const isLiquidGlassDark = palette.id === 'liquid-glass' && theme === 'dark';
  const isCustomDarkPalette =
    isForcedDarkPalette ||
    ((palette.id === 'spider-man' ||
      palette.id === 'iron-man' ||
      palette.id === 'midnight-blue' ||
      palette.id === 'ocean-mist' ||
      palette.id === 'dusty-rose' ||
      palette.id === 'amber-spatial') &&
      theme === 'dark');
  const isSpiderManLight = palette.id === 'spider-man' && theme === 'light';
  const isIronManLight = palette.id === 'iron-man' && theme === 'light';
  const isMidnightLight = palette.id === 'midnight-blue' && theme === 'light';
  const isOceanMistLight = palette.id === 'ocean-mist' && theme === 'light';
  const isDustyRoseLight = palette.id === 'dusty-rose' && theme === 'light';
  const isAmberSpatialLight = palette.id === 'amber-spatial' && theme === 'light';
  const isDark = isCustomDarkPalette || theme === 'dark';

  root.setAttribute('data-color-theme', palette.id);
  root.setAttribute('data-visual-preset', settings.preset);
  root.setAttribute('data-visual-animations', settings.animationsEnabled ? 'on' : 'off');

  // Higher-legibility fill for main app dock & surfaces while tracking transparency slider
  const dockAlpha = Number(Math.max(0.14, Math.min(0.92, fillAlpha + 0.14)).toFixed(2));
  const darkBase =
    palette.id === 'liquid-glass'
      ? `rgba(18, 28, 48, ${Math.min(0.68, Math.max(0.42, fillAlpha))})`
      : palette.id === 'spider-man'
      ? `rgba(6, 9, 20, ${Math.min(0.84, dockAlpha)})`
      : palette.id === 'iron-man'
        ? `rgba(0, 0, 0, ${Math.min(0.84, dockAlpha)})`
        : palette.id === 'midnight-blue'
          ? `rgba(6, 12, 26, ${dockAlpha})`
          : palette.id === 'midnight-crimson'
            ? `rgba(26, 13, 19, ${dockAlpha})`
            : palette.id === 'aurora-blue'
              ? `rgba(23, 34, 49, ${dockAlpha})`
              : palette.id === 'ocean-mist'
                ? `rgba(47, 69, 80, ${Math.min(0.86, dockAlpha)})`
                : palette.id === 'dusty-rose'
                  ? `rgba(60, 47, 58, ${Math.min(0.86, dockAlpha)})`
                  : palette.id === 'amber-spatial'
                    ? `rgba(44, 27, 13, ${Math.min(0.86, dockAlpha)})`
                    : settings.preset === 'soft'
                ? `rgba(28, 28, 32, ${dockAlpha})`
                : settings.preset === 'natural'
                  ? `rgba(22, 22, 24, ${dockAlpha})`
                  : `rgba(16, 16, 18, ${dockAlpha})`;
  const lightBase =
    palette.id === 'liquid-glass'
      ? `rgba(255, 255, 255, ${Math.min(0.72, Math.max(0.46, fillAlpha))})`
      : palette.id === 'spider-man'
      ? `rgba(248, 250, 255, ${Math.min(0.86, dockAlpha)})`
      : palette.id === 'iron-man'
        ? `rgba(255, 255, 255, ${Math.min(0.86, dockAlpha)})`
        : palette.id === 'midnight-blue'
          ? `rgba(244, 247, 253, ${dockAlpha})`
          : palette.id === 'ocean-mist'
            ? `rgba(245, 246, 239, ${Math.min(0.90, dockAlpha)})`
            : palette.id === 'dusty-rose'
              ? `rgba(251, 240, 233, ${Math.min(0.90, dockAlpha)})`
              : palette.id === 'amber-spatial'
                ? `rgba(253, 246, 238, ${Math.min(0.90, dockAlpha)})`
                : settings.preset === 'soft'
            ? `rgba(250, 250, 252, ${dockAlpha})`
            : settings.preset === 'natural'
              ? `rgba(247, 246, 243, ${dockAlpha})`
              : `rgba(244, 244, 244, ${dockAlpha})`;

  if (isLiquidGlassLight) {
    root.style.setProperty('--vyc-bg', '#E6F0F5');
    root.style.setProperty('--vyc-bg-secondary', '#EEF6F9');
    root.style.setProperty('--vyc-bg-gradient', palette.primaryGradient);
    root.style.setProperty('--vyc-header-bg', 'rgba(255, 255, 255, 0.58)');
    root.style.setProperty('--vyc-header-radial', palette.headerRadial);
    root.style.setProperty('--vyc-card-bg', 'rgba(255, 255, 255, 0.56)');
    root.style.setProperty('--vyc-card-gradient', palette.elevatedCardGradient);
    root.style.setProperty('--vyc-surface', 'rgba(255, 255, 255, 0.52)');
    root.style.setProperty('--vyc-surface-elevated', 'rgba(255, 255, 255, 0.72)');
    root.style.setProperty('--vyc-input-bg', 'rgba(255, 255, 255, 0.68)');
    root.style.setProperty('--vyc-ink', '#0F172A');
    root.style.setProperty('--vyc-ink-muted', '#334155');
    root.style.setProperty('--vyc-border', 'rgba(255, 255, 255, 0.78)');
    root.style.setProperty('--vyc-border-strong', 'rgba(255, 255, 255, 0.94)');
    root.style.setProperty('--vyc-accent', '#0891B2');
    root.style.setProperty('--vyc-accent-secondary', '#7C3AED');
    root.style.setProperty('--vyc-accent-highlight', '#06B6D4');
    root.style.setProperty('--vyc-accent-text', '#FFFFFF');
    root.style.setProperty('--vyc-accent-glow', 'rgba(6, 182, 212, 0.28)');
  } else if (isLiquidGlassDark) {
    root.style.setProperty('--vyc-bg', '#080E1A');
    root.style.setProperty('--vyc-bg-secondary', '#0F172A');
    root.style.setProperty(
      '--vyc-bg-gradient',
      'radial-gradient(115% 65% at 15% 0%, rgba(34, 211, 238, 0.18) 0%, transparent 56%), radial-gradient(100% 60% at 88% 12%, rgba(167, 139, 250, 0.20) 0%, transparent 54%), radial-gradient(120% 65% at 50% 100%, rgba(52, 211, 153, 0.14) 0%, transparent 60%), linear-gradient(180deg, #070C17 0%, #0E1729 52%, #080E1A 100%)'
    );
    root.style.setProperty('--vyc-header-bg', 'rgba(18, 28, 48, 0.58)');
    root.style.setProperty(
      '--vyc-header-radial',
      'radial-gradient(85% 130% at 50% 0%, rgba(34, 211, 238, 0.16) 0%, rgba(167, 139, 250, 0.12) 60%, transparent 100%)'
    );
    root.style.setProperty('--vyc-card-bg', 'rgba(18, 28, 48, 0.56)');
    root.style.setProperty(
      '--vyc-card-gradient',
      'linear-gradient(145deg, rgba(255, 255, 255, 0.12) 0%, rgba(30, 48, 80, 0.58) 52%, rgba(67, 56, 202, 0.24) 100%)'
    );
    root.style.setProperty('--vyc-surface', 'rgba(18, 28, 48, 0.54)');
    root.style.setProperty('--vyc-surface-elevated', 'rgba(30, 46, 74, 0.68)');
    root.style.setProperty('--vyc-input-bg', 'rgba(15, 23, 42, 0.64)');
    root.style.setProperty('--vyc-ink', '#F8FAFC');
    root.style.setProperty('--vyc-ink-muted', '#CBD5E1');
    root.style.setProperty('--vyc-border', 'rgba(255, 255, 255, 0.22)');
    root.style.setProperty('--vyc-border-strong', 'rgba(255, 255, 255, 0.38)');
    root.style.setProperty('--vyc-accent', '#22D3EE');
    root.style.setProperty('--vyc-accent-secondary', '#A78BFA');
    root.style.setProperty('--vyc-accent-highlight', '#67E8F9');
    root.style.setProperty('--vyc-accent-text', '#080E1A');
    root.style.setProperty('--vyc-accent-glow', 'rgba(34, 211, 238, 0.32)');
  } else if (isCustomDarkPalette) {
    root.style.setProperty('--vyc-bg', palette.mainBg);
    root.style.setProperty('--vyc-bg-secondary', palette.secondaryBg);
    root.style.setProperty('--vyc-bg-gradient', palette.primaryGradient);
    root.style.setProperty('--vyc-header-bg', palette.headerBg);
    root.style.setProperty('--vyc-header-radial', palette.headerRadial);
    root.style.setProperty('--vyc-card-bg', palette.cardBg);
    root.style.setProperty('--vyc-card-gradient', palette.elevatedCardGradient);
    root.style.setProperty('--vyc-surface', palette.cardBg);
    root.style.setProperty('--vyc-surface-elevated', palette.surfaceInset);
    root.style.setProperty('--vyc-input-bg', palette.inputBg);
    root.style.setProperty('--vyc-ink', palette.textPrimary);
    root.style.setProperty('--vyc-ink-muted', palette.textSecondary);
    root.style.setProperty('--vyc-border', palette.border);
    root.style.setProperty('--vyc-border-strong', palette.borderStrong);
    root.style.setProperty('--vyc-accent', palette.accentPrimary);
    root.style.setProperty('--vyc-accent-secondary', palette.accentSecondary);
    root.style.setProperty('--vyc-accent-highlight', palette.accentHighlight);
    root.style.setProperty('--vyc-accent-text', palette.accentText);
    root.style.setProperty('--vyc-accent-glow', palette.accentGlow);
  } else if (isSpiderManLight) {
    root.style.setProperty('--vyc-bg', '#F6F7FB');
    root.style.setProperty('--vyc-bg-secondary', '#EDF1FA');
    root.style.setProperty(
      '--vyc-bg-gradient',
      'radial-gradient(110% 45% at 15% 0%, rgba(225, 29, 72, 0.08) 0%, transparent 55%), radial-gradient(110% 45% at 90% 100%, rgba(37, 99, 235, 0.09) 0%, transparent 55%), #F6F7FB'
    );
    root.style.setProperty('--vyc-header-bg', 'rgba(248, 250, 255, 0.84)');
    root.style.setProperty(
      '--vyc-header-radial',
      'radial-gradient(85% 130% at 50% 0%, rgba(225, 29, 72, 0.09) 0%, rgba(37, 99, 235, 0.06) 60%, transparent 100%)'
    );
    root.style.setProperty('--vyc-card-bg', 'rgba(255, 255, 255, 0.84)');
    root.style.setProperty(
      '--vyc-card-gradient',
      'linear-gradient(155deg, rgba(255, 255, 255, 0.94) 0%, rgba(240, 245, 255, 0.78) 100%)'
    );
    root.style.setProperty('--vyc-surface', 'rgba(255, 255, 255, 0.88)');
    root.style.setProperty('--vyc-surface-elevated', 'rgba(241, 245, 255, 0.92)');
    root.style.setProperty('--vyc-input-bg', 'rgba(255, 255, 255, 0.92)');
    root.style.setProperty('--vyc-ink', '#090D1C');
    root.style.setProperty('--vyc-ink-muted', '#475569');
    root.style.setProperty('--vyc-border', 'rgba(225, 29, 72, 0.22)');
    root.style.setProperty('--vyc-border-strong', 'rgba(37, 99, 235, 0.48)');
    root.style.setProperty('--vyc-accent', '#E11D48');
    root.style.setProperty('--vyc-accent-secondary', '#2563EB');
    root.style.setProperty('--vyc-accent-highlight', '#E11D48');
    root.style.setProperty('--vyc-accent-text', '#FFFFFF');
    root.style.setProperty('--vyc-accent-glow', 'rgba(225, 29, 72, 0.25)');
  } else if (isIronManLight) {
    root.style.setProperty('--vyc-bg', '#F6F6F6');
    root.style.setProperty('--vyc-bg-secondary', '#ECECEC');
    root.style.setProperty(
      '--vyc-bg-gradient',
      'linear-gradient(180deg, rgba(255, 255, 255, 0.72) 0%, rgba(246, 246, 246, 0.78) 100%)'
    );
    root.style.setProperty('--vyc-header-bg', 'rgba(255, 255, 255, 0.76)');
    root.style.setProperty(
      '--vyc-header-radial',
      'radial-gradient(85% 130% at 50% 0%, rgba(248, 24, 29, 0.1) 0%, transparent 100%)'
    );
    root.style.setProperty('--vyc-card-bg', 'rgba(255, 255, 255, 0.82)');
    root.style.setProperty(
      '--vyc-card-gradient',
      'linear-gradient(155deg, rgba(255, 255, 255, 0.9) 0%, rgba(255, 240, 240, 0.72) 100%)'
    );
    root.style.setProperty('--vyc-surface', 'rgba(255, 255, 255, 0.86)');
    root.style.setProperty('--vyc-surface-elevated', 'rgba(248, 240, 240, 0.9)');
    root.style.setProperty('--vyc-input-bg', 'rgba(255, 255, 255, 0.88)');
    root.style.setProperty('--vyc-ink', '#000000');
    root.style.setProperty('--vyc-ink-muted', '#4A4A4A');
    root.style.setProperty('--vyc-border', 'rgba(248, 24, 29, 0.22)');
    root.style.setProperty('--vyc-border-strong', 'rgba(248, 24, 29, 0.55)');
    root.style.setProperty('--vyc-accent', '#F8181D');
    root.style.setProperty('--vyc-accent-secondary', '#B9000C');
    root.style.setProperty('--vyc-accent-highlight', '#F8181D');
    root.style.setProperty('--vyc-accent-text', '#FFFFFF');
    root.style.setProperty('--vyc-accent-glow', 'rgba(248, 24, 29, 0.26)');
  } else if (isOceanMistLight) {
    root.style.setProperty('--vyc-bg', '#F5F6EF');
    root.style.setProperty('--vyc-bg-secondary', '#DCEAE2');
    root.style.setProperty(
      '--vyc-bg-gradient',
      'radial-gradient(110% 45% at 15% 0%, rgba(174, 205, 203, 0.35) 0%, transparent 58%), linear-gradient(180deg, #F5F6EF 0%, #DCEAE2 100%)'
    );
    root.style.setProperty('--vyc-header-bg', 'rgba(245, 246, 239, 0.86)');
    root.style.setProperty('--vyc-header-radial', 'radial-gradient(85% 130% at 50% 0%, rgba(123, 163, 168, 0.16) 0%, transparent 100%)');
    root.style.setProperty('--vyc-card-bg', 'rgba(220, 234, 226, 0.62)');
    root.style.setProperty('--vyc-card-gradient', 'linear-gradient(155deg, rgba(245, 246, 239, 0.92) 0%, rgba(220, 234, 226, 0.78) 100%)');
    root.style.setProperty('--vyc-surface', 'rgba(245, 246, 239, 0.88)');
    root.style.setProperty('--vyc-surface-elevated', 'rgba(220, 234, 226, 0.88)');
    root.style.setProperty('--vyc-input-bg', 'rgba(245, 246, 239, 0.92)');
    root.style.setProperty('--vyc-ink', '#2F4550');
    root.style.setProperty('--vyc-ink-muted', '#4B6B75');
    root.style.setProperty('--vyc-border', 'rgba(47, 69, 80, 0.14)');
    root.style.setProperty('--vyc-border-strong', 'rgba(75, 107, 117, 0.40)');
    root.style.setProperty('--vyc-accent', '#2F4550');
    root.style.setProperty('--vyc-accent-secondary', '#4B6B75');
    root.style.setProperty('--vyc-accent-highlight', '#4B6B75');
    root.style.setProperty('--vyc-accent-text', '#F5F6EF');
    root.style.setProperty('--vyc-accent-glow', 'rgba(123, 163, 168, 0.28)');
  } else if (isDustyRoseLight) {
    root.style.setProperty('--vyc-bg', '#FBF0E9');
    root.style.setProperty('--vyc-bg-secondary', '#EFCFC1');
    root.style.setProperty(
      '--vyc-bg-gradient',
      'radial-gradient(110% 45% at 15% 0%, rgba(211, 167, 158, 0.28) 0%, transparent 58%), linear-gradient(180deg, #FBF0E9 0%, #EFCFC1 100%)'
    );
    root.style.setProperty('--vyc-header-bg', 'rgba(251, 240, 233, 0.86)');
    root.style.setProperty('--vyc-header-radial', 'radial-gradient(85% 130% at 50% 0%, rgba(168, 122, 124, 0.16) 0%, transparent 100%)');
    root.style.setProperty('--vyc-card-bg', 'rgba(239, 207, 193, 0.56)');
    root.style.setProperty('--vyc-card-gradient', 'linear-gradient(155deg, rgba(251, 240, 233, 0.92) 0%, rgba(239, 207, 193, 0.78) 100%)');
    root.style.setProperty('--vyc-surface', 'rgba(251, 240, 233, 0.88)');
    root.style.setProperty('--vyc-surface-elevated', 'rgba(239, 207, 193, 0.86)');
    root.style.setProperty('--vyc-input-bg', 'rgba(251, 240, 233, 0.92)');
    root.style.setProperty('--vyc-ink', '#3C2F3A');
    root.style.setProperty('--vyc-ink-muted', '#6E4E58');
    root.style.setProperty('--vyc-border', 'rgba(60, 47, 58, 0.14)');
    root.style.setProperty('--vyc-border-strong', 'rgba(110, 78, 88, 0.40)');
    root.style.setProperty('--vyc-accent', '#6E4E58');
    root.style.setProperty('--vyc-accent-secondary', '#A87A7C');
    root.style.setProperty('--vyc-accent-highlight', '#6E4E58');
    root.style.setProperty('--vyc-accent-text', '#FBF0E9');
    root.style.setProperty('--vyc-accent-glow', 'rgba(168, 122, 124, 0.28)');
  } else if (isAmberSpatialLight) {
    root.style.setProperty('--vyc-bg', '#FDF6EE');
    root.style.setProperty('--vyc-bg-secondary', '#F7E7D4');
    root.style.setProperty(
      '--vyc-bg-gradient',
      'radial-gradient(110% 45% at 20% 0%, rgba(226, 131, 45, 0.18) 0%, transparent 56%), linear-gradient(180deg, #FDF6EE 0%, #F6E6D2 100%)'
    );
    root.style.setProperty('--vyc-header-bg', 'rgba(253, 246, 238, 0.86)');
    root.style.setProperty('--vyc-header-radial', 'radial-gradient(85% 130% at 50% 0%, rgba(226, 131, 45, 0.16) 0%, transparent 100%)');
    root.style.setProperty('--vyc-card-bg', 'rgba(255, 250, 244, 0.78)');
    root.style.setProperty('--vyc-card-gradient', 'linear-gradient(155deg, rgba(255, 252, 248, 0.94) 0%, rgba(247, 231, 212, 0.78) 100%)');
    root.style.setProperty('--vyc-surface', 'rgba(255, 250, 244, 0.88)');
    root.style.setProperty('--vyc-surface-elevated', 'rgba(247, 231, 212, 0.86)');
    root.style.setProperty('--vyc-input-bg', 'rgba(255, 252, 248, 0.92)');
    root.style.setProperty('--vyc-ink', '#26170A');
    root.style.setProperty('--vyc-ink-muted', '#7A5130');
    root.style.setProperty('--vyc-border', 'rgba(180, 95, 24, 0.18)');
    root.style.setProperty('--vyc-border-strong', 'rgba(212, 113, 30, 0.45)');
    root.style.setProperty('--vyc-accent', '#D4711E');
    root.style.setProperty('--vyc-accent-secondary', '#E2832D');
    root.style.setProperty('--vyc-accent-highlight', '#D4711E');
    root.style.setProperty('--vyc-accent-text', '#FFFFFF');
    root.style.setProperty('--vyc-accent-glow', 'rgba(212, 113, 30, 0.28)');
  } else if (isMidnightLight) {
    root.style.setProperty('--vyc-bg', '#F7F9FC');
    root.style.setProperty('--vyc-bg-secondary', '#EDF2FA');
    root.style.setProperty(
      '--vyc-bg-gradient',
      'radial-gradient(120% 50% at 50% -6%, rgba(20, 112, 247, 0.08) 0%, rgba(237, 242, 250, 0.7) 48%, #F7F9FC 100%)'
    );
    root.style.setProperty('--vyc-header-bg', 'rgba(247, 249, 252, 0.88)');
    root.style.setProperty(
      '--vyc-header-radial',
      'radial-gradient(85% 130% at 50% 0%, rgba(20, 112, 247, 0.09) 0%, transparent 100%)'
    );
    root.style.setProperty('--vyc-card-bg', '#FFFFFF');
    root.style.setProperty(
      '--vyc-card-gradient',
      'linear-gradient(155deg, #FFFFFF 0%, #EDF2FA 100%)'
    );
    root.style.setProperty('--vyc-surface', '#EDF2FA');
    root.style.setProperty('--vyc-surface-elevated', '#E2EAF6');
    root.style.setProperty('--vyc-input-bg', '#FFFFFF');
    root.style.setProperty('--vyc-ink', '#060C1A');
    root.style.setProperty('--vyc-ink-muted', '#48587A');
    root.style.setProperty('--vyc-border', 'rgba(27, 44, 86, 0.14)');
    root.style.setProperty('--vyc-border-strong', 'rgba(20, 112, 247, 0.38)');
    root.style.setProperty('--vyc-accent', '#1470F7');
    root.style.setProperty('--vyc-accent-secondary', '#1B2C56');
    root.style.setProperty('--vyc-accent-highlight', '#1470F7');
    root.style.setProperty('--vyc-accent-text', '#FFFFFF');
    root.style.setProperty('--vyc-accent-glow', 'rgba(20, 112, 247, 0.24)');
  } else {
    root.style.removeProperty('--vyc-bg');
    root.style.removeProperty('--vyc-bg-secondary');
    root.style.removeProperty('--vyc-bg-gradient');
    root.style.removeProperty('--vyc-header-bg');
    root.style.removeProperty('--vyc-header-radial');
    root.style.removeProperty('--vyc-card-bg');
    root.style.removeProperty('--vyc-card-gradient');
    root.style.removeProperty('--vyc-surface');
    root.style.removeProperty('--vyc-surface-elevated');
    root.style.removeProperty('--vyc-input-bg');
    root.style.removeProperty('--vyc-ink');
    root.style.removeProperty('--vyc-ink-muted');
    root.style.removeProperty('--vyc-border');
    root.style.removeProperty('--vyc-border-strong');
    root.style.removeProperty('--vyc-accent');
    root.style.removeProperty('--vyc-accent-secondary');
    root.style.removeProperty('--vyc-accent-highlight');
    root.style.removeProperty('--vyc-accent-text');
    root.style.removeProperty('--vyc-accent-glow');
  }

  root.style.setProperty('--vyc-glass-bg', isDark ? darkBase : lightBase);
  root.style.setProperty('--vyc-glass-backdrop', backdropCss);
  root.style.setProperty(
    '--vyc-header-backdrop',
    `blur(${Math.max(8, Math.round(effectiveBlur * 0.65))}px) saturate(${presetMeta.saturation}%)`
  );

  root.style.setProperty(
    '--vyc-glass-border',
    palette.id === 'liquid-glass'
      ? isDark
        ? 'rgba(255, 255, 255, 0.24)'
        : 'rgba(255, 255, 255, 0.82)'
      : palette.id === 'spider-man'
      ? isDark
        ? 'rgba(225, 29, 72, 0.42)'
        : 'rgba(225, 29, 72, 0.28)'
      : palette.id === 'iron-man'
        ? isDark
          ? 'rgba(248, 24, 29, 0.42)'
          : 'rgba(248, 24, 29, 0.30)'
        : palette.id === 'midnight-blue'
          ? isDark
            ? 'rgba(20, 112, 247, 0.28)'
            : 'rgba(20, 112, 247, 0.22)'
          : isCustomDarkPalette
            ? palette.border
            : isDark
              ? `rgba(255, 255, 255, ${presetMeta.darkBorderAlpha})`
              : `rgba(0, 0, 0, ${presetMeta.lightBorderAlpha})`
  );
  root.style.setProperty(
    '--vyc-glass-highlight',
    isDark
      ? `rgba(255, 255, 255, ${presetMeta.darkHighlightAlpha})`
      : `rgba(255, 255, 255, ${presetMeta.lightHighlightAlpha})`
  );

  const tileAlpha =
    settings.preset === 'soft'
      ? isDark
        ? 0.095
        : 0.045
      : settings.preset === 'natural'
        ? isDark
          ? 0.08
          : 0.05
        : isDark
          ? 0.075
          : 0.055;
  root.style.setProperty(
    '--vyc-glass-tile',
    isCustomDarkPalette
      ? palette.tileBg
      : isLiquidGlassLight
        ? 'rgba(255, 255, 255, 0.54)'
        : isLiquidGlassDark
          ? 'rgba(255, 255, 255, 0.10)'
          : isSpiderManLight
        ? 'rgba(225, 29, 72, 0.08)'
        : isIronManLight
          ? 'rgba(248, 24, 29, 0.08)'
          : isMidnightLight
            ? 'rgba(20, 112, 247, 0.08)'
            : isDark
              ? `rgba(255, 255, 255, ${tileAlpha})`
              : `rgba(0, 0, 0, ${tileAlpha})`
  );

  root.style.setProperty(
    '--vyc-glass-specular',
    palette.id === 'spider-man' && isDark
      ? 'linear-gradient(145deg, rgba(255, 255, 255, 0.14) 0%, rgba(225, 29, 72, 0.10) 48%, rgba(37, 99, 235, 0.14) 100%)'
      : palette.id === 'iron-man' && isDark
        ? 'linear-gradient(145deg, rgba(255, 255, 255, 0.14) 0%, rgba(248, 24, 29, 0.08) 46%, rgba(64, 0, 0, 0.22) 100%)'
        : isDark
          ? settings.preset === 'soft'
            ? 'linear-gradient(145deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.05) 50%, rgba(255, 255, 255, 0.015) 100%)'
            : 'linear-gradient(145deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.04) 42%, rgba(255, 255, 255, 0.01) 100%)'
          : settings.preset === 'soft'
            ? 'linear-gradient(145deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.35) 55%, rgba(0, 0, 0, 0.02) 100%)'
            : 'linear-gradient(145deg, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0.25) 45%, rgba(0, 0, 0, 0.04) 100%)'
  );

  root.style.setProperty(
    '--vyc-glass-shadow',
    palette.id === 'spider-man' && isDark
      ? 'inset 0 1px 0 0 rgba(255, 255, 255, 0.22), inset 0 -1px 0 0 rgba(37, 99, 235, 0.26), 0 0 26px -12px rgba(225, 29, 72, 0.45), 0 20px 44px -14px rgba(0, 0, 0, 0.78)'
      : palette.id === 'iron-man' && isDark
        ? 'inset 0 1px 0 0 rgba(255, 255, 255, 0.22), inset 0 -1px 0 0 rgba(248, 24, 29, 0.24), 0 0 26px -12px rgba(248, 24, 29, 0.45), 0 20px 44px -14px rgba(0, 0, 0, 0.78)'
        : isDark
          ? presetMeta.darkDockShadow
          : presetMeta.lightDockShadow
  );
  root.style.setProperty(
    '--vyc-toggle-shadow',
    palette.id === 'spider-man' && isDark
      ? 'inset 0 1.5px 0 0 rgba(255, 255, 255, 0.24), inset 0 -1px 2px 0 rgba(37, 99, 235, 0.30), 0 0 20px -8px rgba(225, 29, 72, 0.48), 0 14px 32px -10px rgba(0, 0, 0, 0.75)'
      : palette.id === 'iron-man' && isDark
        ? 'inset 0 1.5px 0 0 rgba(255, 255, 255, 0.24), inset 0 -1px 2px 0 rgba(248, 24, 29, 0.28), 0 0 20px -8px rgba(248, 24, 29, 0.48), 0 14px 32px -10px rgba(0, 0, 0, 0.75)'
        : isDark
          ? presetMeta.darkToggleShadow
          : presetMeta.lightToggleShadow
  );
  root.style.setProperty(
    '--vyc-dock-active-bg',
    palette.id === 'spider-man'
      ? 'rgba(225, 29, 72, 0.22)'
      : palette.id === 'iron-man'
        ? 'rgba(248, 24, 29, 0.22)'
        : palette.id === 'midnight-blue'
          ? 'rgba(20, 112, 247, 0.24)'
          : palette.id === 'midnight-crimson'
            ? 'rgba(232, 61, 89, 0.24)'
            : palette.id === 'aurora-blue'
              ? 'rgba(57, 127, 255, 0.26)'
              : isDark
                ? presetMeta.darkActiveBg
                : presetMeta.lightActiveBg
  );
  root.style.setProperty(
    '--vyc-dock-active-shadow',
    palette.id === 'spider-man'
      ? 'inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 0 16px rgba(225, 29, 72, 0.44)'
      : palette.id === 'iron-man'
        ? 'inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 0 16px rgba(248, 24, 29, 0.42)'
        : palette.id === 'midnight-blue'
          ? 'inset 0 1px 0 rgba(20, 112, 247, 0.55), 0 0 16px rgba(20, 112, 247, 0.32)'
          : palette.id === 'midnight-crimson'
            ? 'inset 0 1px 0 rgba(232, 61, 89, 0.45), 0 0 14px rgba(232, 61, 89, 0.22)'
            : palette.id === 'aurora-blue'
              ? 'inset 0 1px 0 rgba(88, 165, 255, 0.5), 0 0 14px rgba(57, 127, 255, 0.24)'
              : isDark
                ? presetMeta.darkActiveShadow
                : presetMeta.lightActiveShadow
  );
  root.style.setProperty(
    '--vyc-card-shadow',
    isDark ? presetMeta.darkCardShadow : presetMeta.lightCardShadow
  );
  root.style.setProperty('--vyc-visual-filter', presetMeta.filterCss);
}

/**
 * Computes inline dark-glass styling for FloatingGlassToolbar over previews
 * and tools so white icons remain crisp while obeying the active global preset.
 */
export function computeGlassSurfaceStyle(settings: VisualExperienceSettings): {
  backgroundColor: string;
  backdropFilter: string;
  WebkitBackdropFilter: string;
  borderColor: string;
  boxShadow: string;
} {
  const { presetMeta, fillAlpha, backdropCss } = computeNormalizedGlassParams(settings);

  const bgRgb =
    settings.preset === 'soft'
      ? '26, 26, 30'
      : settings.preset === 'natural'
        ? '20, 20, 22'
        : '14, 14, 16';

  return {
    backgroundColor: `rgba(${bgRgb}, ${fillAlpha})`,
    backdropFilter: backdropCss,
    WebkitBackdropFilter: backdropCss,
    borderColor: `rgba(255, 255, 255, ${presetMeta.borderAlpha})`,
    boxShadow: presetMeta.darkDockShadow,
  };
}
