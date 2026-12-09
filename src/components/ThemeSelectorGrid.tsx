import React from 'react';
import { motion } from 'motion/react';
import { Check, Palette } from 'lucide-react';
import { COLOR_THEME_LIST } from '../services/colorThemes';
import { ColorThemeId } from '../types/tool';

interface ThemeSelectorGridProps {
  selectedTheme: ColorThemeId;
  animationsEnabled?: boolean;
  onSelectTheme: (themeId: ColorThemeId) => void;
}

export const ThemeSelectorGrid: React.FC<ThemeSelectorGridProps> = ({
  selectedTheme,
  animationsEnabled = true,
  onSelectTheme,
}) => {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold flex items-center gap-2">
            <Palette className="w-4 h-4 opacity-80" />
            <span>Themes</span>
          </div>
          <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
            Appearance → Themes · Instant preview &amp; persistent across restarts.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {COLOR_THEME_LIST.map((theme) => {
          const isSelected = selectedTheme === theme.id;
          return (
            <motion.button
              key={theme.id}
              type="button"
              whileTap={animationsEnabled ? { scale: 0.97 } : undefined}
              transition={
                animationsEnabled
                  ? { type: 'spring', stiffness: 480, damping: 26 }
                  : { duration: 0 }
              }
              onClick={() => onSelectTheme(theme.id)}
              aria-pressed={isSelected}
              className="group relative rounded-2xl p-3 text-left transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-black dark:focus-visible:ring-white"
              style={{
                background: isSelected ? theme.elevatedCardGradient : theme.cardBg,
                border: isSelected
                  ? `1.5px solid ${theme.accentPrimary}`
                  : `1px solid ${theme.border}`,
                boxShadow: isSelected
                  ? `0 10px 26px -12px ${theme.accentGlow}`
                  : '0 6px 16px -12px rgba(0,0,0,0.35)',
                color: theme.textPrimary,
              }}
            >
              {/* Miniature Background + Card + Accent Preview */}
              <div
                className="relative h-20 w-full rounded-xl overflow-hidden mb-3 p-2.5 flex flex-col justify-between"
                style={{
                  background: theme.primaryGradient,
                  backgroundColor: theme.mainBg,
                  border: `1px solid ${theme.border}`,
                }}
              >
                {/* Mini Top Header Bar */}
                <div className="flex items-center justify-between">
                  <span
                    className="w-3.5 h-3.5 rounded-full"
                    style={{
                      backgroundColor: 'rgba(255,255,255,0.14)',
                      border: `1px solid ${theme.border}`,
                    }}
                  />
                  <span
                    className="h-1.5 w-10 rounded-full"
                    style={{ backgroundColor: theme.textPrimary, opacity: 0.85 }}
                  />
                  <span
                    className="w-5 h-2.5 rounded-full"
                    style={{
                      backgroundColor: theme.accentPrimary,
                      opacity: 0.9,
                    }}
                  />
                </div>

                {/* Mini Card + Accent CTA */}
                <div
                  className="rounded-lg p-2 flex items-center justify-between gap-2"
                  style={{
                    background: theme.elevatedCardGradient,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  <div className="space-y-1 flex-1 min-w-0">
                    <div
                      className="h-1.5 w-12 rounded-full"
                      style={{ backgroundColor: theme.textPrimary, opacity: 0.9 }}
                    />
                    <div
                      className="h-1 w-8 rounded-full"
                      style={{ backgroundColor: theme.textSecondary, opacity: 0.65 }}
                    />
                  </div>
                  <span
                    className="h-3.5 px-2 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: theme.accentPrimary,
                      boxShadow: `0 2px 8px ${theme.accentGlow}`,
                    }}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: theme.accentText }}
                    />
                  </span>
                </div>
              </div>

              {/* Theme Name, Swatches & Active Indicator */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold tracking-tight truncate" style={{ color: theme.textPrimary }}>
                    {theme.name}
                  </div>
                  <div className="text-[11px] truncate" style={{ color: theme.textSecondary }}>
                    {theme.subtitle}
                  </div>
                </div>
                {isSelected && (
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: theme.accentPrimary,
                      color: theme.accentText,
                    }}
                  >
                    <Check className="w-3 h-3" strokeWidth={2.5} />
                  </span>
                )}
              </div>

              {/* Palette Dots */}
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {theme.previewSwatches.map((hex) => (
                    <span
                      key={hex}
                      className="w-3.5 h-3.5 rounded-full border border-white/25"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>
                <span
                  className="text-[10px] font-mono uppercase tracking-wider"
                  style={{ color: isSelected ? theme.accentHighlight : theme.textSecondary }}
                >
                  {isSelected ? 'Active' : 'Select'}
                </span>
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
};
