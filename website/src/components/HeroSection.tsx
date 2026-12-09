import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowDownRight, BellRing, Download, Flame, Shield, Sparkles } from 'lucide-react';
import {
  APP_APK_FILENAME,
  APP_DIRECT_APK_URL,
  IRONMAN_APK_FILENAME,
  IRONMAN_DIRECT_APK_URL,
  SPIDERMAN_APK_FILENAME,
  SPIDERMAN_DIRECT_APK_URL,
} from '../data/vycData';
import { SmartphoneMockup } from './SmartphoneMockup';

export const HeroSection: React.FC = () => {
  const [tilt, setTilt] = useState({ rotateX: 4, rotateY: -10 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Number((-py * 12).toFixed(2)),
      rotateY: Number((px * 14 - 4).toFixed(2)),
    });
  };

  const resetTilt = () => setTilt({ rotateX: 4, rotateY: -10 });

  return (
    <section
      id="home"
      className="relative min-h-screen pt-28 sm:pt-32 pb-20 px-4 sm:px-6 lg:px-10 flex items-center"
    >
      <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-10 items-center">
        {/* Left: Editorial Copy & CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 space-y-7 text-center lg:text-left"
        >
          <div className="inline-flex items-center gap-2.5 ocean-glass-pill rounded-full px-4 py-1.5 text-xs text-cyan-200/90">
            <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.8)]" />
            <span className="font-mono-tech tracking-wide">
              Vyc Versa · Spider-Man Version (v2.2.17) + Iron Man + Standard
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[62px] font-extrabold tracking-[-0.035em] leading-[1.05] text-white">
            Experience Something{' '}
            <span className="bg-gradient-to-r from-white via-cyan-100 to-sky-300/80 bg-clip-text text-transparent">
              Beyond Ordinary.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300/90 leading-relaxed max-w-xl mx-auto lg:mx-0">
            Discover Vyc Versa — a smarter, more immersive digital experience designed around you.
          </p>

          <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
            <a
              href={SPIDERMAN_DIRECT_APK_URL}
              download={SPIDERMAN_APK_FILENAME}
              className="group relative w-full sm:w-auto rounded-full px-6 py-3.5 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 border border-[#E11D48]/80 bg-gradient-to-br from-[#E11D48]/30 via-[#04060D]/95 to-[#2563EB]/30 shadow-[0_0_26px_-6px_rgba(225,29,72,0.6),inset_0_1px_0_rgba(255,255,255,0.22)] hover:border-[#2563EB] hover:shadow-[0_0_30px_-4px_rgba(225,29,72,0.75)] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48]"
            >
              <Sparkles className="w-4 h-4 text-[#FF3B66]" />
              <span>Spider-Man Version</span>
              <span className="ml-1 rounded-full bg-[#E11D48] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-[0_0_12px_rgba(225,29,72,0.7)]">
                Try New One
              </span>
            </a>

            <a
              href={IRONMAN_DIRECT_APK_URL}
              download={IRONMAN_APK_FILENAME}
              className="group relative w-full sm:w-auto rounded-full px-6 py-3.5 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 border border-[#F8181D]/60 bg-gradient-to-br from-[#400000]/80 via-black/90 to-[#1a0002]/90 hover:border-[#F8181D] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8181D]"
            >
              <Flame className="w-4 h-4 text-[#F8181D]" />
              <span>Iron Man</span>
            </a>

            <a
              href={APP_DIRECT_APK_URL}
              download={APP_APK_FILENAME}
              className="w-full sm:w-auto ocean-cta-primary rounded-full px-6 py-3.5 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              <Download className="w-4 h-4 text-cyan-200" />
              <span>Standard</span>
            </a>

            <a
              href="#download"
              className="w-full sm:w-auto ocean-cta-secondary rounded-full px-5 py-3.5 text-sm font-semibold text-slate-200 hover:text-white inline-flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              <span>All 3 Editions</span>
              <ArrowDownRight className="w-4 h-4 text-cyan-200/80" />
            </a>
          </div>

          {/* Subtle factual micro-metrics */}
          <div className="pt-4 flex flex-wrap items-center justify-center lg:justify-start gap-x-8 gap-y-3 text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300/80" />
              <span>130 Built-In Tools</span>
            </div>
            <div className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5 text-cyan-300/80" />
              <span>On-Device Processing</span>
            </div>
            <div className="flex items-center gap-2">
              <BellRing className="w-3.5 h-3.5 text-cyan-300/80" />
              <span>Real-Time Android Alerts</span>
            </div>
          </div>
        </motion.div>

        {/* Right: 3D Perspective Smartphone & Floating Spatial Glass Objects */}
        <motion.div
          initial={{ opacity: 0, y: 32, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          onMouseMove={handleMouseMove}
          onMouseLeave={resetTilt}
          className="lg:col-span-6 relative flex items-center justify-center py-4"
          style={{ perspective: '1400px' }}
        >
          {/* Ambient Ocean Aura behind Phone */}
          <div
            aria-hidden="true"
            className="absolute w-[340px] sm:w-[420px] h-[420px] rounded-full blur-[95px] opacity-45"
            style={{
              background:
                'radial-gradient(circle, rgba(34, 211, 238, 0.24) 0%, rgba(30, 64, 175, 0.22) 55%, transparent 78%)',
            }}
          />

          {/* Floating Glass Orb (Top Left) */}
          <div
            aria-hidden="true"
            className="hidden sm:flex absolute top-8 left-4 xl:left-10 z-20 ocean-glass-card rounded-2xl px-4 py-3 items-center gap-3 animate-float-slow"
          >
            <span className="w-8 h-8 rounded-xl bg-cyan-400/15 border border-cyan-200/25 flex items-center justify-center">
              <Shield className="w-4 h-4 text-cyan-200" />
            </span>
            <div>
              <div className="text-xs font-semibold text-white">Local Privacy</div>
              <div className="text-[10px] text-slate-400">Zero forced uploads</div>
            </div>
          </div>

          {/* Floating Glass Shard (Bottom Right) */}
          <div
            aria-hidden="true"
            className="hidden sm:flex absolute bottom-10 right-2 xl:right-8 z-20 ocean-glass-card rounded-2xl px-4 py-3 items-center gap-3 animate-float-slow"
            style={{ animationDelay: '1.8s' }}
          >
            <span className="w-8 h-8 rounded-xl bg-sky-400/15 border border-sky-200/25 flex items-center justify-center">
              <BellRing className="w-4 h-4 text-sky-200" />
            </span>
            <div>
              <div className="text-xs font-semibold text-white">Native Alerts</div>
              <div className="text-[10px] text-slate-400">Timers & downloads</div>
            </div>
          </div>

          {/* 3D Tilted Mockup */}
          <motion.div
            animate={{ rotateX: tilt.rotateX, rotateY: tilt.rotateY }}
            transition={{ type: 'spring', stiffness: 120, damping: 18 }}
            style={{ transformStyle: 'preserve-3d' }}
            className="relative z-10"
          >
            <SmartphoneMockup variant="home" />
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};
