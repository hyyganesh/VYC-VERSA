import React from 'react';
import { motion } from 'motion/react';
import { WHY_CHOOSE_ITEMS } from '../data/vycData';

export const WhyChooseSection: React.FC = () => {
  return (
    <section className="relative py-24 sm:py-32 px-4 sm:px-6 lg:px-10">
      <div className="max-w-7xl mx-auto space-y-14">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="max-w-2xl space-y-4"
        >
          <span className="text-xs font-mono-tech uppercase tracking-[0.2em] text-cyan-300/85">
            Why Choose Vyc Versa
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
            Built with restraint, clarity, and real device performance.
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {WHY_CHOOSE_ITEMS.map((item, idx) => (
            <motion.article
              key={item.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.5, delay: idx * 0.08 }}
              className="ocean-glass-card rounded-3xl p-7 flex flex-col justify-between gap-8"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-xs font-semibold text-cyan-200/80 px-2.5 py-1 rounded-full bg-cyan-400/10 border border-cyan-200/15">
                  {item.metric}
                </span>
                <span className="w-8 h-[1px] bg-gradient-to-r from-cyan-300/40 to-transparent" />
              </div>

              <div className="space-y-2.5">
                <h3 className="text-lg font-semibold text-white tracking-tight">
                  {item.title}
                </h3>
                <p className="text-sm text-slate-300/85 leading-relaxed">
                  {item.description}
                </p>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
};
