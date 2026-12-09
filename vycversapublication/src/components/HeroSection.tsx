import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDownRight,
  BellRing,
  CheckCircle2,
  Download,
  FileText,
  Flame,
  Layers,
  ShieldCheck,
  Sparkles,
  Timer,
} from 'lucide-react';
import {
  APK_DIRECT_URL,
  APK_DOWNLOAD_URL,
  APK_FILE_NAME,
  APP_SIZE_LABEL,
  APP_VERSION,
  IRONMAN_APK_FILE_NAME,
  IRONMAN_DIRECT_URL,
  IRONMAN_SIZE_LABEL,
  IRONMAN_VERSION,
  RELEASES_URL,
  SPIDERMAN_APK_FILE_NAME,
  SPIDERMAN_DIRECT_URL,
  SPIDERMAN_SIZE_LABEL,
  SPIDERMAN_VERSION,
} from '../data/publicationData';

interface HeroSectionProps {
  onExploreFeatures: () => void;
  onAboutDeveloper: () => void;
  onDownloadTriggered: () => void;
  downloadStarted: boolean;
}

type PreviewTab = 'tools' | 'pdf' | 'timer';

export const HeroSection: React.FC<HeroSectionProps> = ({
  onExploreFeatures,
  onAboutDeveloper,
  onDownloadTriggered,
  downloadStarted,
}) => {
  const [previewTab, setPreviewTab] = useState<PreviewTab>('tools');

  return (
    <section
      id="hero"
      className="relative min-h-screen pt-28 sm:pt-32 pb-20 px-4 sm:px-6 lg:px-10 flex items-center overflow-hidden"
    >
      {/* Ambient Radial Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[780px] h-[420px] rounded-full blur-[120px] opacity-40"
        style={{
          background:
            'radial-gradient(circle, rgba(34, 211, 238, 0.28) 0%, rgba(30, 58, 138, 0.18) 45%, transparent 78%)',
        }}
      />

      <div className="relative z-10 max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
        {/* Left Column: Editorial Headline + Functional Mobile APK CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-7 space-y-7 text-center lg:text-left"
        >
          <div className="inline-flex items-center gap-2.5 vyc-glass-panel rounded-full px-4 py-1.5 text-xs text-cyan-200">
            <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.9)]" />
            <span className="font-mono-tech tracking-wide">
              Vyc Versa · Spider-Man Version (v{SPIDERMAN_VERSION}) + Iron Man + Standard
            </span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-[60px] font-extrabold tracking-[-0.03em] leading-[1.06] text-white">
            One Calm Workspace.{' '}
            <span className="bg-gradient-to-r from-white via-cyan-100 to-cyan-300/80 bg-clip-text text-transparent">
              130+ Everyday Tools.
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-300/90 leading-relaxed max-w-xl mx-auto lg:mx-0">
            Vyc Versa packs on-device PDF editing, an image studio, unit &amp; currency converters,
            scientific calculators, QR tools, and live Android timers into a crisp, zero-ad mobile suite.
          </p>

          {/* Primary Functional APK Download CTAs + Secondary Actions */}
          <div className="pt-1 flex flex-col sm:flex-row flex-wrap items-center justify-center lg:justify-start gap-3">
            <a
              href={SPIDERMAN_DIRECT_URL}
              download={SPIDERMAN_APK_FILE_NAME}
              onClick={onDownloadTriggered}
              className="w-full sm:w-auto rounded-2xl px-5 py-3.5 text-sm font-bold text-white inline-flex items-center justify-center gap-2.5 border border-[#E11D48] bg-gradient-to-br from-[#E11D48]/35 via-[#04060D] to-[#2563EB]/35 shadow-[0_0_24px_-6px_rgba(225,29,72,0.58)] transition-all"
            >
              <span className="w-8 h-8 rounded-xl bg-[#E11D48]/20 border border-[#E11D48]/60 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#FF3B66]" />
              </span>
              <span className="text-left leading-tight">
                <span className="flex items-center gap-1.5">
                  <span>Spider-Man</span>
                  <span className="rounded-full bg-[#E11D48] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Try New One
                  </span>
                </span>
                <span className="block text-[11px] font-mono-tech font-normal text-slate-300">
                  v{SPIDERMAN_VERSION} · {SPIDERMAN_SIZE_LABEL}
                </span>
              </span>
            </a>

            <a
              href={IRONMAN_DIRECT_URL}
              download={IRONMAN_APK_FILE_NAME}
              onClick={onDownloadTriggered}
              className="w-full sm:w-auto rounded-2xl px-5 py-3.5 text-sm font-bold text-white inline-flex items-center justify-center gap-2.5 border border-[#F8181D]/70 bg-gradient-to-br from-[#400000] via-black to-[#1a0002] transition-all"
            >
              <Flame className="w-4 h-4 text-[#F8181D]" />
              <span className="text-left leading-tight">
                <span className="block">Iron Man</span>
                <span className="block text-[11px] font-mono-tech font-normal text-[#B8B8B8]">
                  v{IRONMAN_VERSION} · {IRONMAN_SIZE_LABEL}
                </span>
              </span>
            </a>

            <a
              href={APK_DIRECT_URL}
              download={APK_FILE_NAME}
              onClick={onDownloadTriggered}
              className="w-full sm:w-auto vyc-skeuo-btn-primary rounded-2xl px-5 py-3.5 text-sm font-bold text-white inline-flex items-center justify-center gap-2.5"
            >
              <Download className="w-4 h-4 text-cyan-300" />
              <span className="text-left leading-tight">
                <span className="block">Standard</span>
                <span className="block text-[11px] font-mono-tech font-normal text-cyan-200/85">
                  v{APP_VERSION} · {APP_SIZE_LABEL}
                </span>
              </span>
            </a>

            <button
              type="button"
              onClick={onExploreFeatures}
              className="w-full sm:w-auto vyc-skeuo-btn-metal rounded-2xl px-5 py-3.5 text-sm font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5"
            >
              <span>Features</span>
              <ArrowDownRight className="w-4 h-4 text-cyan-300" />
            </button>
          </div>

          {downloadStarted && (
            <div className="inline-flex items-center gap-2 rounded-xl vyc-glass-panel px-4 py-2.5 text-xs text-cyan-100">
              <CheckCircle2 className="w-4 h-4 text-cyan-300 shrink-0" />
              <span>
                Downloading <strong>{APK_FILE_NAME}</strong> to your device…{' '}
                <a
                  href={RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 text-cyan-300"
                >
                  Mirror / Release notes
                </a>
              </span>
            </div>
          )}

          {/* Tactile Trust Metrics Row */}
          <div className="pt-3 flex flex-wrap items-center justify-center lg:justify-start gap-3 text-xs text-slate-300">
            <div className="vyc-skeuo-well rounded-full px-3.5 py-1.5 inline-flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              <span>130+ Built-In Tools</span>
            </div>
            <div className="vyc-skeuo-well rounded-full px-3.5 py-1.5 inline-flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
              <span>APK v2/v3 Signed · Zero Ads</span>
            </div>
            <button
              type="button"
              onClick={onAboutDeveloper}
              className="vyc-skeuo-well rounded-full px-3.5 py-1.5 inline-flex items-center gap-2 hover:border-cyan-300/40 transition-colors"
            >
              <span>Built by P. Ganesh</span>
            </button>
          </div>
        </motion.div>

        {/* Right Column: Tactile Skeuomorphic Hardware Device Showcase */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-5 flex flex-col items-center"
        >
          {/* Skeuomorphic Chassis */}
          <div className="relative w-full max-w-[330px] vyc-skeuo-chassis rounded-[44px] p-3">
            {/* Hardware side keys (visual skeuomorphic detail) */}
            <span
              aria-hidden="true"
              className="hidden sm:block absolute -right-[5px] top-28 w-[4px] h-14 rounded-r bg-gradient-to-b from-slate-300/50 to-slate-600/40"
            />
            <span
              aria-hidden="true"
              className="hidden sm:block absolute -left-[5px] top-24 w-[4px] h-10 rounded-l bg-gradient-to-b from-slate-300/40 to-slate-600/35"
            />

            {/* Recessed Screen Display */}
            <div className="rounded-[34px] bg-[#04060A] border border-white/10 p-4 shadow-[inset_0_2px_12px_rgba(0,0,0,0.95)] space-y-4">
              {/* Speaker Grille + Status Bar */}
              <div className="flex items-center justify-between text-[11px] font-mono-tech text-slate-400">
                <span>9:41</span>
                <span className="vyc-skeuo-well w-16 h-2 rounded-full" />
                <span className="text-cyan-300">v{APP_VERSION}</span>
              </div>

              {/* Screen Header */}
              <div className="vyc-glass-panel rounded-2xl p-3.5 flex items-center justify-between">
                <div>
                  <div className="text-xs font-mono-tech uppercase tracking-wider text-cyan-300">
                    Vyc Versa
                  </div>
                  <div className="text-sm font-bold text-white mt-0.5">Monochrome Suite</div>
                </div>
                <span className="vyc-skeuo-keycap w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold text-white">
                  130
                </span>
              </div>

              {/* Tactile Skeuomorphic Segmented Switch inside Phone */}
              <div className="vyc-skeuo-well rounded-2xl p-1.5 grid grid-cols-3 gap-1 text-[11px] font-semibold">
                {([
                  { id: 'tools', label: 'Tools' },
                  { id: 'pdf', label: 'PDF Lab' },
                  { id: 'timer', label: 'Timer' },
                ] as const).map((tab) => {
                  const active = previewTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPreviewTab(tab.id)}
                      className={`py-2 rounded-xl transition-all ${
                        active
                          ? 'vyc-skeuo-keycap text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Dynamic Screen Content */}
              {previewTab === 'tools' && (
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { title: 'Unit & Currency', sub: '14 unit groups', Icon: Layers },
                    { title: 'Image Resizer', sub: 'Exact px + crop', Icon: Sparkles },
                    { title: 'PDF Merge', sub: 'AES-256 lock', Icon: FileText },
                    { title: 'Native Alerts', sub: 'Status bar live', Icon: BellRing },
                  ].map(({ title, sub, Icon }) => (
                    <div key={title} className="vyc-glass-panel rounded-2xl p-3 space-y-2">
                      <span className="vyc-skeuo-well w-8 h-8 rounded-xl flex items-center justify-center">
                        <Icon className="w-4 h-4 text-cyan-300" />
                      </span>
                      <div>
                        <div className="text-xs font-semibold text-white">{title}</div>
                        <div className="text-[10px] text-slate-400">{sub}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {previewTab === 'pdf' && (
                <div className="vyc-glass-panel rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="vyc-skeuo-well w-10 h-10 rounded-xl flex items-center justify-center">
                      <FileText className="w-5 h-5 text-cyan-300" />
                    </span>
                    <div>
                      <div className="text-xs font-bold text-white">On-Device PDF Studio</div>
                      <div className="text-[11px] text-slate-400">Merge · Split · Compress · Lock</div>
                    </div>
                  </div>
                  <div className="vyc-skeuo-well rounded-xl p-3 font-mono-tech text-[11px] text-slate-300 space-y-1">
                    <div>report_final.pdf · 4.2 MB → 1.1 MB</div>
                    <div className="text-cyan-300">Processed 100% locally on device</div>
                  </div>
                </div>
              )}

              {previewTab === 'timer' && (
                <div className="vyc-glass-panel rounded-2xl p-4 space-y-3 text-center">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech text-cyan-300">
                    <Timer className="w-3.5 h-3.5" />
                    <span>Android Notification Active</span>
                  </div>
                  <div className="vyc-skeuo-well rounded-2xl py-4 font-mono-tech text-3xl font-bold tracking-wider text-white">
                    24:59
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Continues ticking outside the app with Pause &amp; Stop actions
                  </div>
                </div>
              )}

              {/* Bottom Tactile Home Indicator */}
              <div className="pt-1 flex justify-center">
                <span className="w-24 h-1 rounded-full bg-white/25" />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
