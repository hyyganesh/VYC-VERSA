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

export type NavTab = 'home' | 'explore' | 'favorites' | 'history' | 'profile';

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

export type FontPreset = 'modern' | 'system' | 'editorial' | 'geometric' | 'mono';

export type VisualPreset = 'realistic' | 'natural' | 'soft';

export interface VisualExperienceSettings {
  floatingControlsEnabled: boolean;
  preset: VisualPreset;
  transparency: number; // 15 to 90 (%)
  blurIntensity: number; // 0 to 36 (px)
  animationsEnabled: boolean;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  fontFamily: FontPreset;
  haptics: boolean;
  saveHistory: boolean;
  compactCards: boolean;
  visualExperience: VisualExperienceSettings;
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

export type WidgetId =
  | 'clock'
  | 'weather'
  | 'calendar'
  | 'battery'
  | 'music'
  | 'notifications'
  | 'wifi'
  | 'bluetooth'
  | 'storage'
  | 'ram'
  | 'screentime'
  | 'quicktools';

export type WidgetSize = 'small' | 'medium' | 'large';

export type WidgetGlassStyle = 'frosted' | 'crystal' | 'minimal';

export interface WidgetInstanceConfig {
  id: WidgetId;
  enabled: boolean;
  size: WidgetSize;
}

export interface WidgetDashboardPrefs {
  widgets: WidgetInstanceConfig[];
  transparency: number; // 15 to 92 (%)
  blurIntensity: number; // 0 to 32 (px)
  glassStyle: WidgetGlassStyle;
  specularHighlights: boolean;
  compactHeaderStats?: boolean;
}

