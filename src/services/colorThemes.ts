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
};

export const COLOR_THEME_LIST: ColorThemeTokens[] = [
  COLOR_THEMES['spider-man'],
  COLOR_THEMES['iron-man'],
  COLOR_THEMES['midnight-blue'],
  COLOR_THEMES.monochrome,
  COLOR_THEMES['midnight-crimson'],
  COLOR_THEMES['aurora-blue'],
];

export function isValidColorTheme(value: unknown): value is ColorThemeId {
  return (
    value === 'spider-man' ||
    value === 'iron-man' ||
    value === 'midnight-blue' ||
    value === 'monochrome' ||
    value === 'midnight-crimson' ||
    value === 'aurora-blue'
  );
}
