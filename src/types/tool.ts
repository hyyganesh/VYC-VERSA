export type ToolCategoryId =
  | 'converters'
  | 'calculators'
  | 'qr-barcode'
  | 'image'
  | 'pdf'
  | 'text'
  | 'file'
  | 'productivity'
  | 'developer'
  | 'network'
  | 'security'
  | 'education'
  | 'everyday';

export type NavTab = 'home' | 'explore' | 'files' | 'favorites' | 'history' | 'profile';

export interface ToolCategoryMeta {
  id: ToolCategoryId;
  name: string;
  shortName: string;
  description: string;
  iconName: string;
  count: number;
}

export interface ToolDefinition {
  id: string;
  name: string;
  category: ToolCategoryId;
  description: string;
  iconName: string;
  keywords: string[];
  offline: boolean;
  sensitive?: boolean; // If true, output values are never logged in history
  popular?: boolean;
  status: 'ready' | 'online';
}

export interface HistoryEntry {
  id: string;
  toolId: string;
  toolName: string;
  category: ToolCategoryId;
  summary: string;
  timestamp: number;
}

export type FontPreset = 'modern' | 'dot-matrix' | 'cursive' | 'system' | 'editorial' | 'geometric' | 'mono';

export type VisualPreset = 'realistic' | 'natural' | 'soft';
export type ColorThemeId =
  | 'liquid-glass'
  | 'sky'
  | 'spider-man'
  | 'iron-man'
  | 'midnight-blue'
  | 'monochrome'
  | 'midnight-crimson'
  | 'aurora-blue'
  | 'ocean-mist'
  | 'dusty-rose'
  | 'amber-spatial';

export interface VisualExperienceSettings {
  floatingControlsEnabled: boolean;
  preset: VisualPreset;
  transparency: number; // 15 to 90 (%)
  blurIntensity: number; // 0 to 36 (px)
  animationsEnabled: boolean;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  themeMode?: 'system' | 'dark' | 'light';
  colorTheme: ColorThemeId;
  customWallpaperDim?: number; // 0 to 80 (%)
  fontFamily: FontPreset;
  dotMatrixEnabled: boolean;
  dotMatrixScale: number; // 100 to 135 (%)
  syncLauncherIcon: boolean;
  autoCheckUpdates: boolean;
  updateNotificationsEnabled: boolean;
  haptics: boolean;
  saveHistory: boolean;
  compactCards: boolean;
  visualExperience: VisualExperienceSettings;
}

export interface UserProfile {
  username: string;
  avatarDataUrl?: string;
  updatedAt?: number;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  priority: 'low' | 'medium' | 'high';
  createdAt: number;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface HabitItem {
  id: string;
  name: string;
  completedDates: string[]; // YYYY-MM-DD
  createdAt: number;
}

export interface PlannerEvent {
  id: string;
  date: string; // YYYY-MM-DD
  time: string;
  title: string;
  notes: string;
}

export interface ToolRuntimeProps {
  tool: ToolDefinition;
  onLogHistory: (summary: string) => void;
  isOnline: boolean;
}

