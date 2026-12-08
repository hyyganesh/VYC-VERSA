import React from 'react';
import { motion } from 'motion/react';
import { BellRing, Calculator, FileText, Image, QrCode, ShieldCheck } from 'lucide-react';
import { LANDING_FEATURES, TOOL_CATEGORY_PILLS } from '../data/publicationData';

const ICON_MAP = {
  pdf: FileText,
  image: Image,
  converter: Calculator,
  qr: QrCode,
  bell: BellRing,
  shield: ShieldCheck,
};

export const FeaturesSection: React.FC = () => {
  return (
    <section id="features" className="relative py-20 sm:py-28 px-4 sm:px-6 lg:px-10">
      <div className="max-w-6xl mx-auto space-y-12">
        <div className="max-w-2xl space-y-3">
          <div className="text-xs font-mono-tech uppercase tracking-[0.2em] text-cyan-300">
            Inside Vyc Versa
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Engineered to replace a folder full of single-use apps.
          </h2>
          <p className="text-sm sm:text-base text-slate-300/90 leading-relaxed">
            Every tool runs cleanly inside a unified monochrome workspace with instant offline
            performance, real background notifications, and zero clutter.
          </p>
        </div>

        {/* Glass Cards with Recessed Skeuomorphic Icon Wells */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {LANDING_FEATURES.map((item, idx) => {
            const Icon = ICON_MAP[item.icon];
            return (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.45, delay: idx * 0.05 }}
                className="vyc-glass-panel rounded-3xl p-6 space-y-4 hover:border-cyan-300/25 transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="vyc-skeuo-well w-12 h-12 rounded-2xl flex items-center justify-center">
                    <Icon className="w-5 h-5 text-cyan-300" />
                  </span>
                  <span className="vyc-skeuo-well rounded-full px-3 py-1 text-[11px] font-mono-tech text-slate-300">
                    {item.tag}
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="text-lg font-bold text-white">{item.title}</h3>
                  <p className="text-sm text-slate-300/85 leading-relaxed">{item.description}</p>
                </div>
              </motion.article>
            );
          })}
        </div>

        {/* 13 Categories Pill Ribbon */}
        <div className="vyc-glass-panel rounded-3xl p-5 sm:p-6 space-y-3">
          <div className="text-xs font-mono-tech uppercase tracking-wider text-slate-400">
            All 13 Utility Categories Included
          </div>
          <div className="flex flex-wrap gap-2">
            {TOOL_CATEGORY_PILLS.map((cat) => (
              <span
                key={cat}
                className="vyc-skeuo-well rounded-full px-3.5 py-1.5 text-xs font-medium text-slate-200"
              >
                {cat}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
