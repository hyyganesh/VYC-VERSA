import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Sliders, Sparkles, Volume2 } from 'lucide-react';

export const SkeuoShowcaseSection: React.FC = () => {
  const [preset, setPreset] = useState<'realistic' | 'natural' | 'soft'>('realistic');
  const [blurLevel, setBlurLevel] = useState(24);
  const [soundFeedback, setSoundFeedback] = useState(true);

  return (
    <section id="craft" className="relative py-20 sm:py-28 px-4 sm:px-6 lg:px-10">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-70px' }}
          transition={{ duration: 0.65 }}
          className="vyc-glass-panel rounded-[34px] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-6 space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-mono-tech uppercase tracking-[0.18em] text-cyan-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span>UI / UX Philosophy</span>
            </div>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
              Glassmorphism Depth Meets Tactile Skeuomorphism.
            </h2>
            <p className="text-sm sm:text-base text-slate-300/90 leading-relaxed">
              Vyc Versa blends airy frosted-glass panels with unmistakable physical cues—raised
              specular keycaps, recessed hardware wells, and responsive press-down states—so every
              tap feels deliberate and calm on mobile.
            </p>
          </div>

          {/* Interactive Tactile Control Deck */}
          <div className="lg:col-span-6 vyc-skeuo-well rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-tech uppercase tracking-wider text-slate-400">
                Tactile Surface Console
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech text-cyan-300">
                <Sliders className="w-3.5 h-3.5" />
                Live Interactive UI
              </span>
            </div>

            {/* Skeuomorphic Segmented Switch */}
            <div className="vyc-skeuo-well rounded-2xl p-1.5 grid grid-cols-3 gap-1.5 text-xs font-semibold">
              {(['realistic', 'natural', 'soft'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPreset(mode)}
                  className={`py-2.5 rounded-xl capitalize transition-all ${
                    preset === mode
                      ? 'vyc-skeuo-keycap text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            {/* Recessed Dial Meter Readout */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">Frosted Blur Depth</span>
                <span className="font-mono-tech text-cyan-300">{blurLevel}px</span>
              </div>
              <input
                type="range"
                min={8}
                max={36}
                value={blurLevel}
                onChange={(e) => setBlurLevel(Number(e.target.value))}
                aria-label="Frosted Blur Depth"
                className="w-full accent-cyan-300 cursor-pointer"
              />
            </div>

            {/* Hardware Switch Row */}
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2.5 text-xs text-slate-300">
                <Volume2 className="w-4 h-4 text-cyan-300" />
                <span>Tactile Press Indicator</span>
              </div>
              <button
                type="button"
                onClick={() => setSoundFeedback((s) => !s)}
                aria-pressed={soundFeedback}
                className={`vyc-skeuo-well w-14 h-8 rounded-full p-1 transition-all flex items-center ${
                  soundFeedback ? 'justify-end' : 'justify-start'
                }`}
              >
                <span
                  className={`vyc-skeuo-keycap w-6 h-6 rounded-full flex items-center justify-center ${
                    soundFeedback ? 'border-cyan-300/60' : ''
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      soundFeedback
                        ? 'bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.9)]'
                        : 'bg-slate-500'
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
