import React from 'react';
import { motion } from 'motion/react';
import { Award, Code2, ExternalLink, Mail, Quote } from 'lucide-react';
import { DEVELOPER_INFO, GITHUB_REPO_URL, SUPPORT_EMAIL } from '../data/publicationData';

export const AboutDeveloperSection: React.FC = () => {
  return (
    <section id="about-developer" className="relative py-20 sm:py-28 px-4 sm:px-6 lg:px-10">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="vyc-glass-panel rounded-[34px] p-6 sm:p-10 lg:p-12 space-y-8"
        >
          {/* Header Row */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/10 pb-8">
            <div className="flex items-center gap-4 sm:gap-5">
              {/* Tactile Skeuomorphic Monogram Seal */}
              <div className="vyc-skeuo-well p-1.5 rounded-3xl shrink-0">
                <div className="vyc-skeuo-keycap w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center">
                  <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                    {DEVELOPER_INFO.initials}
                  </span>
                </div>
              </div>

              <div>
                <div className="inline-flex items-center gap-2 text-xs font-mono-tech uppercase tracking-[0.18em] text-cyan-300">
                  <Code2 className="w-3.5 h-3.5" />
                  <span>About the Developer</span>
                </div>
                <h2 className="mt-1 text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
                  {DEVELOPER_INFO.name}
                </h2>
                <p className="mt-1 text-sm sm:text-base font-medium text-slate-300">
                  {DEVELOPER_INFO.role} · {DEVELOPER_INFO.tagline}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="vyc-skeuo-btn-metal rounded-xl px-4 py-2.5 text-xs font-semibold text-white inline-flex items-center gap-2"
              >
                <Mail className="w-3.5 h-3.5 text-cyan-300" />
                <span>{SUPPORT_EMAIL}</span>
              </a>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="vyc-skeuo-btn-metal rounded-xl px-4 py-2.5 text-xs font-semibold text-white inline-flex items-center gap-2"
              >
                <Award className="w-3.5 h-3.5 text-cyan-300" />
                <span>GitHub</span>
                <ExternalLink className="w-3 h-3 text-slate-400" />
              </a>
            </div>
          </div>

          {/* Quote about P. Ganesh + Bio */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Tactile Recessed Quote Plaque */}
            <div className="lg:col-span-7 vyc-skeuo-well rounded-3xl p-6 sm:p-8 space-y-4">
              <span className="vyc-skeuo-keycap w-10 h-10 rounded-xl inline-flex items-center justify-center">
                <Quote className="w-4 h-4 text-cyan-300" />
              </span>
              <blockquote className="font-quote-serif italic text-xl sm:text-2xl lg:text-[26px] leading-snug text-white">
                {DEVELOPER_INFO.quote}
              </blockquote>
              <div className="pt-1 text-xs font-mono-tech uppercase tracking-wider text-cyan-300/90">
                — {DEVELOPER_INFO.quoteAttribution}
              </div>
            </div>

            {/* Bio & Stats */}
            <div className="lg:col-span-5 space-y-5">
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {DEVELOPER_INFO.bio}
              </p>

              <div className="grid grid-cols-3 gap-2.5">
                {DEVELOPER_INFO.highlights.map((item) => (
                  <div
                    key={item.label}
                    className="vyc-skeuo-well rounded-2xl p-3 text-center space-y-1"
                  >
                    <div className="font-mono-tech text-sm sm:text-base font-bold text-white">
                      {item.value}
                    </div>
                    <div className="text-[11px] text-slate-400">{item.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
