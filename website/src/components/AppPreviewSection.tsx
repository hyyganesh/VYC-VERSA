import React from 'react';
import { motion } from 'motion/react';
import { MockupScreenVariant, SmartphoneMockup } from './SmartphoneMockup';

const PREVIEWS: Array<{
  variant: MockupScreenVariant;
  title: string;
  caption: string;
  offsetClass: string;
}> = [
  {
    variant: 'home',
    title: 'Home & Quick Actions',
    caption: 'Instant search across 130 tools, favorites, and 13 organized suites.',
    offsetClass: 'lg:translate-y-8',
  },
  {
    variant: 'workspace',
    title: 'On-Device Document Lab',
    caption: 'Merge, compress, or convert PDFs & images with direct Android Downloads saving.',
    offsetClass: 'lg:-translate-y-4',
  },
  {
    variant: 'notifications',
    title: 'Real-Time Native Alerts',
    caption: 'Swipeable notification center synced with Android timers, conversions, and downloads.',
    offsetClass: 'lg:translate-y-8',
  },
];

export const AppPreviewSection: React.FC = () => {
  return (
    <section className="relative py-24 sm:py-36 px-4 sm:px-6 lg:px-10 overflow-hidden">
      <div className="max-w-7xl mx-auto space-y-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="text-center max-w-2xl mx-auto space-y-4"
        >
          <span className="text-xs font-mono-tech uppercase tracking-[0.2em] text-cyan-300/85">
            App Preview
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
            Designed with spatial calm from edge to edge.
          </h2>
          <p className="text-sm sm:text-base text-slate-300/85">
            Clean monochrome surfaces paired with responsive glass navigation bars keep your focus on what matters.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 lg:gap-8 items-start">
          {PREVIEWS.map((item, idx) => (
            <motion.div
              key={item.variant}
              initial={{ opacity: 0, y: 36 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.65, delay: idx * 0.12 }}
              className={`flex flex-col items-center space-y-6 ${item.offsetClass}`}
            >
              <div className="transition-transform duration-500 hover:-translate-y-2">
                <SmartphoneMockup variant={item.variant} />
              </div>

              <div className="ocean-glass-card rounded-2xl px-5 py-4 text-center max-w-[300px]">
                <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                <p className="mt-1 text-xs text-slate-300/80 leading-relaxed">{item.caption}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};
