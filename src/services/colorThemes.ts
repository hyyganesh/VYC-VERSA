import { ColorThemeId } from '../types/tool';

export interface ColorThemeTokens {
  id: ColorThemeId;
  name: string;
  subtitle: string;
  description: string;
  isDarkPalette: boolean;
  mainBg: string;
  secondaryBg: string;
  primaryGradient: string;
  headerBg: string;
  headerRadial: string;
  cardBg: string;
  elevatedCardGradient: string;
  surfaceInset: string;
  accentPrimary: string;
  accentSecondary: string;
  accentHighlight: string;
  accentText: string;
  accentGlow: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  borderStrong: string;
  inputBg: string;
  navBg: string;
  tileBg: string;
  previewSwatches: [string, string, string, string];
}

export const COLOR_THEMES: Record<ColorThemeId, ColorThemeTokens> = {
  'liquid-glass': {
    id: 'liquid-glass',
    name: 'Liquid Glass',
    subtitle: 'Spatial Translucent Glass · Cyan, Mint & Lavender',
    description:
      'Default refractive glassmorphism with frosted translucent layers, white specular rims, and subtle cyan, mint & lavender reflections.',
    isDarkPalette: false,
    mainBg: '#E6F0F5',
    secondaryBg: '#EEF5FA',
    primaryGradient:
      'radial-gradient(115% 65% at 15% 0%, rgba(165, 243, 252, 0.48) 0%, transparent 56%), radial-gradient(100% 60% at 88% 12%, rgba(196, 181, 253, 0.42) 0%, transparent 54%), radial-gradient(120% 65% at 50% 100%, rgba(167, 243, 208, 0.42) 0%, transparent 60%), linear-gradient(180deg, #E2EFF6 0%, #EEF6F9 48%, #E7F0F7 100%)',
    headerBg: 'rgba(255, 255, 255, 0.56)',
    headerRadial:
      'radial-gradient(85% 130% at 50% 0%, rgba(165, 243, 252, 0.30) 0%, rgba(196, 181, 253, 0.18) 60%, transparent 100%)',
    cardBg: 'rgba(255, 255, 255, 0.58)',
    elevatedCardGradient:
      'linear-gradient(145deg, rgba(255, 255, 255, 0.80) 0%, rgba(232, 248, 252, 0.62) 52%, rgba(237, 233, 254, 0.60) 100%)',
    surfaceInset: 'rgba(255, 255, 255, 0.44)',
    accentPrimary: '#0891B2',
    accentSecondary: '#7C3AED',
    accentHighlight: '#06B6D4',
    accentText: '#FFFFFF',
    accentGlow: 'rgba(6, 182, 212, 0.28)',
    textPrimary: '#0F172A',
    textSecondary: '#334155',
    border: 'rgba(255, 255, 255, 0.72)',
    borderStrong: 'rgba(255, 255, 255, 0.92)',
    inputBg: 'rgba(255, 255, 255, 0.68)',
    navBg: 'rgba(255, 255, 255, 0.60)',
    tileBg: 'rgba(255, 255, 255, 0.48)',
    previewSwatches: ['#E6F0F5', '#A5F3FC', '#C4B5FD', '#0F172A'],
  },
  sky: {
    id: 'sky',
    name: 'Sky',
    subtitle: 'Airy Sky Blue & Frosted White Glass',
    description:
      'Premium WWDC25-inspired sky blue palette with airy blue-white backgrounds, blue-tinted translucent glass, and vibrant blue accents.',
    isDarkPalette: false,
    mainBg: '#F0F7FF',
    secondaryBg: '#E0F2FE',
    primaryGradient:
      'radial-gradient(115% 65% at 15% 0%, rgba(56, 189, 248, 0.28) 0%, transparent 56%), radial-gradient(100% 60% at 88% 12%, rgba(37, 99, 235, 0.16) 0%, transparent 54%), radial-gradient(120% 65% at 50% 100%, rgba(186, 230, 253, 0.45) 0%, transparent 60%), linear-gradient(180deg, #EAF4FF 0%, #F4F9FF 50%, #E6F2FE 100%)',
    headerBg: 'rgba(240, 249, 255, 0.68)',
    headerRadial:
      'radial-gradient(85% 130% at 50% 0%, rgba(56, 189, 248, 0.26) 0%, rgba(14, 165, 233, 0.12) 60%, transparent 100%)',
    cardBg: 'rgba(255, 255, 255, 0.68)',
    elevatedCardGradient:
      'linear-gradient(145deg, rgba(255, 255, 255, 0.88) 0%, rgba(224, 242, 254, 0.72) 55%, rgba(219, 234, 254, 0.65) 100%)',
    surfaceInset: 'rgba(224, 242, 254, 0.48)',
    accentPrimary: '#0EA5E9',
    accentSecondary: '#38BDF8',
    accentHighlight: '#2563EB',
    accentText: '#FFFFFF',
    accentGlow: 'rgba(14, 165, 233, 0.34)',
    textPrimary: '#0C2340',
    textSecondary: '#3B6285',
    border: 'rgba(14, 165, 233, 0.20)',
    borderStrong: 'rgba(37, 99, 235, 0.42)',
    inputBg: 'rgba(255, 255, 255, 0.78)',
    navBg: 'rgba(240, 249, 255, 0.74)',
    tileBg: 'rgba(224, 242, 254, 0.56)',
    previewSwatches: ['#F0F7FF', '#BAE6FD', '#0EA5E9', '#2563EB'],
  },
  'spider-man': {
    id: 'spider-man',
    name: 'Spider-Man Version',
    subtitle: 'Spider-Web Crimson, Suit Blue & Venom Black',
    description: 'Venom black glass surfaces woven with delicate spider webs, Spider Red (#E11D48), and Cobalt Blue.',
    isDarkPalette: true,
    mainBg: '#04060D',
    secondaryBg: '#090D1C',
    primaryGradient:
      'radial-gradient(110% 50% at 15% 0%, rgba(225, 29, 72, 0.22) 0%, transparent 58%), radial-gradient(110% 50% at 88% 100%, rgba(37, 99, 235, 0.22) 0%, transparent 58%), linear-gradient(180deg, #04060D 0%, #090D1C 52%, #04060D 100%)',
    headerBg: 'rgba(4, 6, 13, 0.72)',
    headerRadial:
      'radial-gradient(85% 130% at 50% 0%, rgba(225, 29, 72, 0.22) 0%, rgba(37, 99, 235, 0.14) 55%, transparent 100%)',
    cardBg: 'rgba(6, 9, 20, 0.68)',
    elevatedCardGradient: 'linear-gradient(155deg, rgba(225, 29, 72, 0.22) 0%, rgba(10, 16, 36, 0.86) 55%, rgba(37, 99, 235, 0.18) 100%)',
    surfaceInset: 'rgba(11, 16, 34, 0.76)',
    accentPrimary: '#E11D48',
    accentSecondary: '#2563EB',
    accentHighlight: '#FF3B66',
    accentText: '#FFFFFF',
    accentGlow: 'rgba(225, 29, 72, 0.45)',
    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
    border: 'rgba(225, 29, 72, 0.30)',
    borderStrong: 'rgba(37, 99, 235, 0.60)',
    inputBg: 'rgba(5, 8, 18, 0.78)',
    navBg: 'rgba(5, 8, 18, 0.78)',
    tileBg: 'rgba(225, 29, 72, 0.16)',
    previewSwatches: ['#04060D', '#E11D48', '#2563EB', '#FFFFFF'],
  },
  'iron-man': {
    id: 'iron-man',
    name: 'Iron Man Red & Black',
    subtitle: 'Arc Reactor Black & Crimson Glass',
    description: 'Pure black glass surfaces over the Iron Man red-outline wallpaper with Reactor Red illumination.',
    isDarkPalette: true,
    mainBg: '#000000',
    secondaryBg: '#000000',
    primaryGradient: 'linear-gradient(180deg, rgba(0, 0, 0, 0.35) 0%, rgba(0, 0, 0, 0.22) 50%, rgba(0, 0, 0, 0.42) 100%)',
    headerBg: 'rgba(0, 0, 0, 0.56)',
    headerRadial:
      'radial-gradient(85% 130% at 50% 0%, rgba(248, 24, 29, 0.16) 0%, rgba(64, 0, 0, 0.14) 55%, transparent 100%)',
    cardBg: 'rgba(0, 0, 0, 0.64)',
    elevatedCardGradient: 'linear-gradient(155deg, rgba(64, 0, 0, 0.52) 0%, rgba(0, 0, 0, 0.84) 100%)',
    surfaceInset: 'rgba(20, 0, 2, 0.72)',
    accentPrimary: '#F8181D',
    accentSecondary: '#B9000C',
    accentHighlight: '#F8181D',
    accentText: '#FFFFFF',
    accentGlow: 'rgba(248, 24, 29, 0.44)',
    textPrimary: '#FFFFFF',
    textSecondary: '#B8B8B8',
    border: 'rgba(248, 24, 29, 0.28)',
    borderStrong: 'rgba(248, 24, 29, 0.62)',
    inputBg: 'rgba(0, 0, 0, 0.72)',
    navBg: 'rgba(0, 0, 0, 0.72)',
    tileBg: 'rgba(64, 0, 0, 0.42)',
    previewSwatches: ['#000000', '#400000', '#B9000C', '#F8181D'],
  },
  'midnight-blue': {
    id: 'midnight-blue',
    name: 'Midnight Electric',
    subtitle: 'Midnight Black & Electric Blue',
    description: 'Pure black canvas with midnight navy glass surfaces and electric blue glow.',
    isDarkPalette: true,
    mainBg: '#030304',
    secondaryBg: '#060C1A',
    primaryGradient:
      'radial-gradient(120% 52% at 50% -6%, rgba(20, 112, 247, 0.16) 0%, rgba(11, 22, 49, 0.42) 44%, rgba(3, 3, 4, 0) 76%), linear-gradient(180deg, #030304 0%, #060C1A 56%, #030304 100%)',
    headerBg: 'rgba(6, 12, 26, 0.84)',
    headerRadial:
      'radial-gradient(85% 130% at 50% 0%, rgba(20, 112, 247, 0.22) 0%, rgba(11, 22, 49, 0.35) 55%, transparent 100%)',
    cardBg: '#060C1A',
    elevatedCardGradient: 'linear-gradient(155deg, #0B1631 0%, #060C1A 100%)',
    surfaceInset: '#0B1631',
    accentPrimary: '#1470F7',
    accentSecondary: '#1B2C56',
    accentHighlight: '#1470F7',
    accentText: '#FFFFFF',
    accentGlow: 'rgba(20, 112, 247, 0.38)',
    textPrimary: '#FFFFFF',
    textSecondary: '#48587A',
    border: '#1F1E23',
    borderStrong: 'rgba(20, 112, 247, 0.48)',
    inputBg: '#0B1631',
    navBg: 'rgba(6, 12, 26, 0.84)',
    tileBg: 'rgba(27, 44, 86, 0.56)',
    previewSwatches: ['#030304', '#060C1A', '#0B1631', '#1470F7'],
  },
  monochrome: {
    id: 'monochrome',
    name: 'Original Monochrome',
    subtitle: 'Pure Black & White',
    description: 'Timeless minimalist monochrome contrast with crisp liquid glass.',
    isDarkPalette: true,
    mainBg: '#000000',
    secondaryBg: '#0d0d0d',
    primaryGradient: 'linear-gradient(180deg, #000000 0%, #060606 100%)',
    headerBg: 'rgba(0, 0, 0, 0.88)',
    headerRadial: 'none',
    cardBg: '#0e0e0e',
    elevatedCardGradient: 'linear-gradient(160deg, rgba(255, 255, 255, 0.05) 0%, rgba(255, 255, 255, 0.01) 100%)',
    surfaceInset: '#141414',
    accentPrimary: '#ffffff',
    accentSecondary: '#d4d4d4',
    accentHighlight: '#ffffff',
    accentText: '#000000',
    accentGlow: 'rgba(255, 255, 255, 0.24)',
    textPrimary: '#ffffff',
    textSecondary: '#a3a3a3',
    border: 'rgba(255, 255, 255, 0.12)',
    borderStrong: 'rgba(255, 255, 255, 0.24)',
    inputBg: '#0e0e0e',
    navBg: 'rgba(18, 18, 18, 0.78)',
    tileBg: 'rgba(255, 255, 255, 0.075)',
    previewSwatches: ['#000000', '#141414', '#404040', '#ffffff'],
  },
  'midnight-crimson': {
    id: 'midnight-crimson',
    name: 'Midnight Crimson',
    subtitle: 'Obsidian & Burgundy Glass',
    description: 'Deep obsidian canvas with subtle wine-red radial gradients and crimson accents.',
    isDarkPalette: true,
    mainBg: '#08090B',
    secondaryBg: '#10090E',
    primaryGradient:
      'radial-gradient(115% 48% at 50% -4%, rgba(74, 16, 30, 0.52) 0%, rgba(38, 13, 22, 0.28) 40%, rgba(8, 9, 11, 0) 74%), linear-gradient(180deg, #08090B 0%, #10090E 54%, #08090B 100%)',
    headerBg: 'rgba(12, 8, 11, 0.84)',
    headerRadial:
      'radial-gradient(85% 130% at 50% 0%, rgba(74, 16, 30, 0.42) 0%, rgba(38, 13, 22, 0.18) 55%, transparent 100%)',
    cardBg: '#171014',
    elevatedCardGradient: 'linear-gradient(155deg, #35121C 0%, #160B10 100%)',
    surfaceInset: '#120A0E',
    accentPrimary: '#E83D59',
    accentSecondary: '#A72A42',
    accentHighlight: '#E83D59',
    accentText: '#F5F5F7',
    accentGlow: 'rgba(232, 61, 89, 0.34)',
    textPrimary: '#F5F5F7',
    textSecondary: '#A3A0A5',
    border: 'rgba(255, 255, 255, 0.10)',
    borderStrong: 'rgba(232, 61, 89, 0.38)',
    inputBg: '#130B10',
    navBg: 'rgba(23, 14, 19, 0.82)',
    tileBg: 'rgba(232, 61, 89, 0.10)',
    previewSwatches: ['#08090B', '#260D16', '#4A101E', '#E83D59'],
  },
  'aurora-blue': {
    id: 'aurora-blue',
    name: 'Aurora Blue',
    subtitle: 'Navy & Violet Slate Glass',
    description: 'Sophisticated slate-navy glassmorphism with muted violet depth and electric blue highlights.',
    isDarkPalette: true,
    mainBg: '#101827',
    secondaryBg: '#151F30',
    primaryGradient:
      'radial-gradient(120% 52% at 50% -4%, rgba(38, 61, 89, 0.62) 0%, rgba(37, 38, 61, 0.38) 44%, rgba(16, 24, 39, 0) 78%), linear-gradient(180deg, #101827 0%, #151F30 56%, #101827 100%)',
    headerBg: 'rgba(16, 24, 39, 0.82)',
    headerRadial:
      'radial-gradient(85% 130% at 50% 0%, rgba(38, 61, 89, 0.5) 0%, rgba(37, 38, 61, 0.24) 60%, transparent 100%)',
    cardBg: '#172231',
    elevatedCardGradient: 'linear-gradient(155deg, #23354A 0%, #171D2C 100%)',
    surfaceInset: '#141D2B',
    accentPrimary: '#397FFF',
    accentSecondary: '#7555B8',
    accentHighlight: '#58A5FF',
    accentText: '#F5F7FC',
    accentGlow: 'rgba(57, 127, 255, 0.34)',
    textPrimary: '#F5F7FC',
    textSecondary: '#9BA9BA',
    border: 'rgba(180, 205, 235, 0.12)',
    borderStrong: 'rgba(88, 165, 255, 0.40)',
    inputBg: '#152030',
    navBg: 'rgba(22, 33, 49, 0.82)',
    tileBg: 'rgba(88, 165, 255, 0.10)',
    previewSwatches: ['#101827', '#263D59', '#7555B8', '#397FFF'],
  },
  'ocean-mist': {
    id: 'ocean-mist',
    name: 'Ocean Mist',
    subtitle: 'Deep Ocean, Mist Teal & Cloud White',
    description: 'Calm frosted ocean glass with Deep Ocean (#2F4550), Mist Teal (#7BA3A8), and Cloud White (#F5F6EF).',
    isDarkPalette: true,
    mainBg: '#2F4550',
    secondaryBg: '#4B6B75',
    primaryGradient:
      'radial-gradient(115% 55% at 15% 0%, rgba(174, 205, 203, 0.20) 0%, transparent 58%), linear-gradient(180deg, #2F4550 0%, #3E5863 52%, #2F4550 100%)',
    headerBg: 'rgba(47, 69, 80, 0.78)',
    headerRadial:
      'radial-gradient(85% 130% at 50% 0%, rgba(123, 163, 168, 0.24) 0%, transparent 100%)',
    cardBg: 'rgba(75, 107, 117, 0.42)',
    elevatedCardGradient: 'linear-gradient(155deg, rgba(123, 163, 168, 0.34) 0%, rgba(47, 69, 80, 0.86) 100%)',
    surfaceInset: 'rgba(47, 69, 80, 0.72)',
    accentPrimary: '#7BA3A8',
    accentSecondary: '#AECDCB',
    accentHighlight: '#DCEAE2',
    accentText: '#2F4550',
    accentGlow: 'rgba(174, 205, 203, 0.34)',
    textPrimary: '#F5F6EF',
    textSecondary: '#DCEAE2',
    border: 'rgba(220, 234, 226, 0.18)',
    borderStrong: 'rgba(174, 205, 203, 0.48)',
    inputBg: 'rgba(47, 69, 80, 0.72)',
    navBg: 'rgba(47, 69, 80, 0.82)',
    tileBg: 'rgba(174, 205, 203, 0.16)',
    previewSwatches: ['#2F4550', '#4B6B75', '#7BA3A8', '#F5F6EF'],
  },
  'dusty-rose': {
    id: 'dusty-rose',
    name: 'Dusty Rose',
    subtitle: 'Deep Plum, Muted Berry & Soft Peach',
    description: 'Warm minimal glass with Deep Plum (#3C2F3A), Dusty Rose (#A87A7C), and Warm Cream (#FBF0E9).',
    isDarkPalette: true,
    mainBg: '#3C2F3A',
    secondaryBg: '#6E4E58',
    primaryGradient:
      'radial-gradient(115% 55% at 15% 0%, rgba(211, 167, 158, 0.20) 0%, transparent 58%), linear-gradient(180deg, #3C2F3A 0%, #543D48 52%, #3C2F3A 100%)',
    headerBg: 'rgba(60, 47, 58, 0.78)',
    headerRadial:
      'radial-gradient(85% 130% at 50% 0%, rgba(168, 122, 124, 0.24) 0%, transparent 100%)',
    cardBg: 'rgba(110, 78, 88, 0.42)',
    elevatedCardGradient: 'linear-gradient(155deg, rgba(168, 122, 124, 0.34) 0%, rgba(60, 47, 58, 0.86) 100%)',
    surfaceInset: 'rgba(60, 47, 58, 0.72)',
    accentPrimary: '#A87A7C',
    accentSecondary: '#D3A79E',
    accentHighlight: '#EFCFC1',
    accentText: '#3C2F3A',
    accentGlow: 'rgba(211, 167, 158, 0.34)',
    textPrimary: '#FBF0E9',
    textSecondary: '#EFCFC1',
    border: 'rgba(239, 207, 193, 0.18)',
    borderStrong: 'rgba(211, 167, 158, 0.48)',
    inputBg: 'rgba(60, 47, 58, 0.72)',
    navBg: 'rgba(60, 47, 58, 0.82)',
    tileBg: 'rgba(211, 167, 158, 0.16)',
    previewSwatches: ['#3C2F3A', '#6E4E58', '#A87A7C', '#FBF0E9'],
  },
  'amber-spatial': {
    id: 'amber-spatial',
    name: 'Amber Spatial',
    subtitle: 'Translucent Brown & Warm Amber Glass',
    description: 'Spatial frosted espresso glass illuminated by warm amber accents and soft glowing borders.',
    isDarkPalette: true,
    mainBg: '#1D1209',
    secondaryBg: '#2C1B0D',
    primaryGradient:
      'radial-gradient(120% 55% at 25% 0%, rgba(226, 131, 45, 0.28) 0%, transparent 56%), radial-gradient(90% 45% at 85% 95%, rgba(180, 95, 24, 0.22) 0%, transparent 58%), linear-gradient(180deg, #2A190B 0%, #190F06 58%, #130B05 100%)',
    headerBg: 'rgba(34, 20, 10, 0.76)',
    headerRadial:
      'radial-gradient(85% 130% at 50% 0%, rgba(226, 131, 45, 0.28) 0%, transparent 100%)',
    cardBg: 'rgba(62, 38, 18, 0.48)',
    elevatedCardGradient: 'linear-gradient(155deg, rgba(226, 131, 45, 0.30) 0%, rgba(42, 25, 12, 0.82) 100%)',
    surfaceInset: 'rgba(42, 25, 12, 0.72)',
    accentPrimary: '#E2832D',
    accentSecondary: '#B8641B',
    accentHighlight: '#F6A954',
    accentText: '#FFFFFF',
    accentGlow: 'rgba(226, 131, 45, 0.42)',
    textPrimary: '#FFF8F0',
    textSecondary: '#DEC7B0',
    border: 'rgba(255, 208, 160, 0.18)',
    borderStrong: 'rgba(246, 169, 84, 0.50)',
    inputBg: 'rgba(36, 22, 11, 0.76)',
    navBg: 'rgba(36, 22, 11, 0.80)',
    tileBg: 'rgba(226, 131, 45, 0.20)',
    previewSwatches: ['#1D1209', '#4A2B12', '#E2832D', '#FFF8F0'],
  },
};

export const COLOR_THEME_LIST: ColorThemeTokens[] = [
  COLOR_THEMES['liquid-glass'],
  COLOR_THEMES.sky,
  COLOR_THEMES['ocean-mist'],
  COLOR_THEMES['dusty-rose'],
  COLOR_THEMES['amber-spatial'],
  COLOR_THEMES['spider-man'],
  COLOR_THEMES['iron-man'],
  COLOR_THEMES['midnight-blue'],
  COLOR_THEMES.monochrome,
  COLOR_THEMES['midnight-crimson'],
  COLOR_THEMES['aurora-blue'],
];

export function isValidColorTheme(value: unknown): value is ColorThemeId {
  return (
    value === 'liquid-glass' ||
    value === 'sky' ||
    value === 'spider-man' ||
    value === 'iron-man' ||
    value === 'midnight-blue' ||
    value === 'monochrome' ||
    value === 'midnight-crimson' ||
    value === 'aurora-blue' ||
    value === 'ocean-mist' ||
    value === 'dusty-rose' ||
    value === 'amber-spatial'
  );
}
