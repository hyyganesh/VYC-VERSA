import React from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  Clock,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  PlusCircle,
  QrCode,
  ShieldCheck,
} from 'lucide-react';
import { APP_FEATURES, FeatureItem } from '../data/vycData';

const FEATURE_ICONS: Record<FeatureItem['icon'], React.FC<{ className?: string; strokeWidth?: number }>> = {
  grid: LayoutGrid,
  fileText: FileText,
  image: ImageIcon,
  qrCode: QrCode,
  bell: Bell,
  shieldCheck: ShieldCheck,
  clock: Clock,
  placeholder: PlusCircle,
};

export const FeaturesSection: React.FC = () => {
  return (
    <section id="features" className="relative py-24 sm:py-32 px-4 sm:px-6 lg:px-10">
      <div className="max-w-7xl mx-auto space-y-14">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6"
        >
          <div className="max-w-2xl space-y-4">
            <span className="text-xs font-mono-tech uppercase tracking-[0.2em] text-cyan-300/85">
              Capabilities
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
              Precision tools, floating in liquid depth.
            </h2>
          </div>
          <p className="text-sm sm:text-base text-slate-400 max-w-md">
            Every feature showcased below maps directly to Vyc Versa’s implemented capabilities, with reserved placeholders for unannounced modules.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {APP_FEATURES.map((feature, index) => {
            const Icon = FEATURE_ICONS[feature.icon];
            return (
              <motion.article
                key={feature.id}
                initial={{ opacity: 0, y: 22 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: index * 0.05 }}
                className={`ocean-glass-card rounded-3xl p-6 flex flex-col justify-between gap-6 ${
                  feature.isPlaceholder ? 'border-dashed opacity-80' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-400/15 to-white/[0.04] border border-cyan-200/20 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-cyan-200" strokeWidth={1.75} />
                  </span>
                  <span className="text-[10px] font-mono-tech uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/10 text-slate-300">
                    {feature.tag}
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-white tracking-tight">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-slate-300/80 leading-relaxed">
                    {feature.description}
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
