import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Clock, Download, ExternalLink, Smartphone } from 'lucide-react';
import { APP_DOWNLOAD_URL, APP_RELEASES_URL } from '../data/vycData';

export const DownloadSection: React.FC = () => {
  return (
    <section id="download" className="relative py-24 sm:py-36 px-4 sm:px-6 lg:px-10">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 28, scale: 0.98 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="relative ocean-glass-card rounded-[38px] px-6 py-14 sm:px-14 sm:py-20 text-center overflow-hidden"
        >
          {/* Subtle Top Ocean Specular Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[240px] rounded-full blur-[90px] opacity-55"
            style={{
              background:
                'radial-gradient(circle, rgba(34, 211, 238, 0.25) 0%, rgba(14, 116, 144, 0.14) 55%, transparent 80%)',
            }}
          />

          <div className="relative z-10 max-w-2xl mx-auto space-y-6">
            <span className="inline-flex items-center gap-2 font-mono-tech text-xs uppercase tracking-[0.2em] text-cyan-200/85">
              <Smartphone className="w-3.5 h-3.5" />
              Get Vyc Versa
            </span>

            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
              Your Next Experience Starts Here.
            </h2>

            <p className="text-base sm:text-lg text-slate-300/90 leading-relaxed">
              Step into Vyc Versa and discover a different way to experience digital life.
            </p>

            {/* Large Prominent DOWNLOAD NOW CTA */}
            <div className="pt-4 flex flex-col items-center gap-4">
              <a
                href={APP_DOWNLOAD_URL}
                className="ocean-cta-primary rounded-full px-10 py-4.5 text-base font-bold tracking-wider uppercase text-white inline-flex items-center justify-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <Download className="w-5 h-5 text-cyan-200" />
                <span>DOWNLOAD NOW</span>
              </a>

              <a
                href={APP_RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-mono-tech text-slate-400 hover:text-cyan-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <span>View Release Notes on GitHub (v2.2.1)</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {/* Confirmed Platform Availability */}
            <div className="pt-6 flex flex-wrap items-center justify-center gap-3">
              <div className="ocean-glass-pill rounded-full px-4 py-2 text-xs text-white flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300" />
                <span>
                  <strong className="font-semibold">Android</strong> · Available Now (APK v2.2.1 · Android 8.0+)
                </span>
              </div>

              <div className="rounded-full bg-white/[0.04] border border-white/10 px-4 py-2 text-xs text-slate-400 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>iOS · Availability not yet confirmed</span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
