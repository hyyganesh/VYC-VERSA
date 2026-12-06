import React from 'react';
import { motion } from 'motion/react';
import { Compass, Layers, Shield, Sparkles } from 'lucide-react';
import { ABOUT_HIGHLIGHTS } from '../data/vycData';

const ICON_MAP = {
  compass: Compass,
  layers: Layers,
  sparkles: Sparkles,
  shield: Shield,
};

export const AboutSection: React.FC = () => {
  return (
    <section id="about" className="relative py-24 sm:py-32 px-4 sm:px-6 lg:px-10">
      <div className="max-w-7xl mx-auto space-y-14">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="max-w-3xl space-y-4"
        >
          <span className="text-xs font-mono-tech uppercase tracking-[0.2em] text-cyan-300/85">
            About Vyc Versa
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
            Engineered to simplify everything you compute, convert, and create.
          </h2>
          <p className="text-base sm:text-lg text-slate-300/85 leading-relaxed">
            Instead of switching between cluttered web tools and single-purpose apps, Vyc Versa unifies essential digital workflows in a calm, high-contrast spatial workspace designed for daily speed on Android.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {ABOUT_HIGHLIGHTS.map((card, index) => {
            const Icon = ICON_MAP[card.icon];
            return (
              <motion.article
                key={card.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.5, delay: index * 0.08 }}
                className="ocean-glass-card rounded-3xl p-7 sm:p-8 flex flex-col justify-between gap-6"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono-tech uppercase tracking-widest text-cyan-200/80">
                    {card.eyebrow}
                  </span>
                  <span className="w-11 h-11 rounded-2xl bg-cyan-400/10 border border-cyan-200/20 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-cyan-200" strokeWidth={1.75} />
                  </span>
                </div>

                <div className="space-y-2.5">
                  <h3 className="text-xl font-semibold text-white tracking-tight">
                    {card.title}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-300/85 leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
