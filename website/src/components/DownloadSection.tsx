import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, CheckCircle2, Clock, Copy, Download, ExternalLink, Flame, Lock, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import {
  APP_APK_FILENAME,
  APP_APK_SHA256,
  APP_APK_SIZE_LABEL,
  APP_CERT_SHA256,
  APP_CHECKSUM_URL,
  APP_DIRECT_APK_URL,
  APP_DOWNLOAD_URL,
  APP_RELEASES_URL,
  APP_VERSION,
  IRONMAN_APK_FILENAME,
  IRONMAN_APK_SHA256,
  IRONMAN_APK_SIZE_LABEL,
  IRONMAN_CHECKSUM_URL,
  IRONMAN_DIRECT_APK_URL,
  IRONMAN_DOWNLOAD_URL,
  IRONMAN_RELEASES_URL,
  IRONMAN_VERSION,
  SPIDERMAN_APK_FILENAME,
  SPIDERMAN_APK_SHA256,
  SPIDERMAN_APK_SIZE_LABEL,
  SPIDERMAN_CHECKSUM_URL,
  SPIDERMAN_DIRECT_APK_URL,
  SPIDERMAN_DOWNLOAD_URL,
  SPIDERMAN_RELEASES_URL,
  SPIDERMAN_VERSION,
} from '../data/vycData';

export const DownloadSection: React.FC = () => {
  const [copiedField, setCopiedField] = useState<'apk' | 'ironman' | 'spiderman' | 'cert' | null>(null);

  const copyHash = async (value: string, field: 'apk' | 'ironman' | 'spiderman' | 'cert') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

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
              Signed, R8-hardened, HTTPS-only Android release with zero ad networks or tracking SDKs.
            </p>

            {/* All Three Editions Side-by-Side: Spider-Man Version + Iron Man Edition + Standard Edition */}
            <div className="pt-4 grid grid-cols-1 lg:grid-cols-3 gap-4 text-left">
              {/* Edition 1: Spider-Man Version (Try New One) */}
              <div className="relative rounded-3xl p-5 flex flex-col justify-between gap-4 border border-[#E11D48]/65 bg-gradient-to-br from-[#E11D48]/20 via-[#04060D]/90 to-[#2563EB]/25 shadow-[0_0_32px_-10px_rgba(225,29,72,0.5),inset_0_1px_0_rgba(255,255,255,0.16)]">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono-tech uppercase tracking-wider text-[#FF3B66]">
                      <Sparkles className="w-3.5 h-3.5" />
                      Spider-Man
                    </span>
                    <span className="rounded-full bg-[#E11D48] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-[0_0_12px_rgba(225,29,72,0.7)]">
                      Try New One
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    v{SPIDERMAN_VERSION} · Spider-Man Version
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    In-app spider webs, web app icon, custom photo wallpaper upload in Settings, and selectable notification chimes.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <a
                    href={SPIDERMAN_DIRECT_APK_URL}
                    download={SPIDERMAN_APK_FILENAME}
                    className="w-full rounded-full px-5 py-3 text-xs sm:text-sm font-bold tracking-wide uppercase text-white inline-flex items-center justify-center gap-2 border border-[#E11D48] bg-gradient-to-r from-[#E11D48]/45 via-[#090D1C] to-[#2563EB]/45 hover:shadow-[0_0_24px_rgba(225,29,72,0.6)] transition-all"
                  >
                    <Download className="w-4 h-4 text-[#FF3B66]" />
                    <span>TRY SPIDER-MAN ({SPIDERMAN_APK_SIZE_LABEL})</span>
                  </a>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech text-slate-300">
                    <a href={SPIDERMAN_DOWNLOAD_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white inline-flex items-center gap-1">
                      <span>Mirror</span><ExternalLink className="w-3 h-3" />
                    </a>
                    <a href={SPIDERMAN_RELEASES_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white inline-flex items-center gap-1">
                      <span>Notes</span><ExternalLink className="w-3 h-3" />
                    </a>
                    <a href={SPIDERMAN_CHECKSUM_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white inline-flex items-center gap-1">
                      <span>.sha256</span><ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Edition 2: Iron Man Edition */}
              <div
                className="relative rounded-3xl p-5 flex flex-col justify-between gap-4 border border-[#F8181D]/55 bg-gradient-to-br from-[#400000]/45 via-black/80 to-black/90 shadow-[0_0_26px_-10px_rgba(248,24,29,0.4),inset_0_1px_0_rgba(255,255,255,0.14)]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono-tech uppercase tracking-wider text-[#F8181D]">
                      <Flame className="w-3.5 h-3.5" />
                      Iron Man Edition
                    </span>
                    <span className="rounded-full bg-[#400000] border border-[#F8181D]/45 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                      Red &amp; Black
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    v{IRONMAN_VERSION} · Reactor Glass
                  </h3>
                  <p className="text-xs text-[#B8B8B8] leading-relaxed">
                    Features the full-screen Iron Man wallpaper, larger VYCVERSA glass bar, pure black &amp; #F8181D Reactor Red glass UI.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <a
                    href={IRONMAN_DIRECT_APK_URL}
                    download={IRONMAN_APK_FILENAME}
                    className="w-full rounded-full px-5 py-3 text-xs sm:text-sm font-bold tracking-wide uppercase text-white inline-flex items-center justify-center gap-2 border border-[#F8181D] bg-gradient-to-r from-[#400000] via-[#B9000C]/60 to-[#400000] hover:shadow-[0_0_24px_rgba(248,24,29,0.55)] transition-all"
                  >
                    <Download className="w-4 h-4 text-[#F8181D]" />
                    <span>IRON MAN ({IRONMAN_APK_SIZE_LABEL})</span>
                  </a>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech text-[#B8B8B8]">
                    <a
                      href={IRONMAN_DOWNLOAD_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white inline-flex items-center gap-1 transition-colors"
                    >
                      <span>Mirror</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={IRONMAN_RELEASES_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white inline-flex items-center gap-1 transition-colors"
                    >
                      <span>Notes</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={IRONMAN_CHECKSUM_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-white inline-flex items-center gap-1 transition-colors"
                    >
                      <span>.sha256</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Edition 3: Standard Edition */}
              <div className="relative rounded-3xl p-5 flex flex-col justify-between gap-4 border border-cyan-300/25 bg-white/[0.04] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono-tech uppercase tracking-wider text-cyan-200">
                      <Sparkles className="w-3.5 h-3.5" />
                      Standard Edition
                    </span>
                    <span className="rounded-full bg-[#0088FF]/20 border border-[#0088FF]/45 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-cyan-100">
                      KMP Liquid Glass
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    v{APP_VERSION} · Standard Edition
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Light Liquid Glass default with KMP Capsule dock, sliding droplet tabs, 3D glass icon lenses &amp; text AI.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <a
                    href={APP_DIRECT_APK_URL}
                    download={APP_APK_FILENAME}
                    className="w-full ocean-cta-primary rounded-full px-5 py-3 text-xs sm:text-sm font-bold tracking-wide uppercase text-white inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                  >
                    <Download className="w-4 h-4 text-cyan-200" />
                    <span>STANDARD ({APP_APK_SIZE_LABEL})</span>
                  </a>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech text-slate-400">
                    <a
                      href={APP_DOWNLOAD_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-cyan-200 inline-flex items-center gap-1 transition-colors"
                    >
                      <span>Mirror</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={APP_RELEASES_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-cyan-200 inline-flex items-center gap-1 transition-colors"
                    >
                      <span>Notes</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={APP_CHECKSUM_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-cyan-200 inline-flex items-center gap-1 transition-colors"
                    >
                      <span>.sha256</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Confirmed Platform Availability */}
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <div className="ocean-glass-pill rounded-full px-4 py-2 text-xs text-white flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300" />
                <span>
                  <strong className="font-semibold">Android 8.0+</strong> · All 3 Editions ({SPIDERMAN_APK_SIZE_LABEL} / {IRONMAN_APK_SIZE_LABEL} / {APP_APK_SIZE_LABEL})
                </span>
              </div>

              <div className="rounded-full bg-white/[0.04] border border-white/10 px-4 py-2 text-xs text-slate-400 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>iOS · Availability not yet confirmed</span>
              </div>
            </div>

            {/* Risk-Free Mobile Installation & Verification Box */}
            <div className="mt-6 rounded-3xl bg-white/[0.04] border border-white/12 p-5 sm:p-6 text-left space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                  <ShieldCheck className="w-4 h-4 text-cyan-300" />
                  <span>Verified Safe Mobile Installation</span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech text-cyan-200/90">
                  <Lock className="w-3 h-3" />
                  APK Signature v2/v3 · CN=Vyc Versa
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-300">
                <div className="rounded-2xl bg-black/25 border border-white/8 p-3">
                  <div className="font-semibold text-white mb-1">1. Official Source</div>
                  Download directly from our signed GitHub Release link above ({APP_APK_SIZE_LABEL}).
                </div>
                <div className="rounded-2xl bg-black/25 border border-white/8 p-3">
                  <div className="font-semibold text-white mb-1">2. Standard Android Prompt</div>
                  Outside Play Store, Android asks once to allow installs from your browser or Files app.
                </div>
                <div className="rounded-2xl bg-black/25 border border-white/8 p-3">
                  <div className="font-semibold text-white mb-1">3. Hardened &amp; Auditable</div>
                  Non-debuggable R8 build, HTTPS-only (`allowBackup=false`), and matching SHA-256 below.
                </div>
              </div>

              <div className="space-y-2 text-[11px] font-mono-tech">
                <div className="flex items-center justify-between gap-2 rounded-xl bg-black/45 border border-[#E11D48]/35 px-3 py-2">
                  <div className="min-w-0 truncate text-slate-300">
                    <span className="text-[#FF3B66] mr-2">Spider-Man APK SHA-256:</span>
                    <span className="text-white">{SPIDERMAN_APK_SHA256}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyHash(SPIDERMAN_APK_SHA256, 'spiderman')}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                  >
                    {copiedField === 'spiderman' ? <Check className="w-3 h-3 text-[#FF3B66]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedField === 'spiderman' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-black/45 border border-[#F8181D]/30 px-3 py-2">
                  <div className="min-w-0 truncate text-slate-300">
                    <span className="text-[#F8181D] mr-2">Iron Man APK SHA-256:</span>
                    <span className="text-white">{IRONMAN_APK_SHA256}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyHash(IRONMAN_APK_SHA256, 'ironman')}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                  >
                    {copiedField === 'ironman' ? <Check className="w-3 h-3 text-[#F8181D]" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedField === 'ironman' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/10 px-3 py-2">
                  <div className="min-w-0 truncate text-slate-300">
                    <span className="text-slate-400 mr-2">Standard APK SHA-256:</span>
                    <span className="text-white">{APP_APK_SHA256}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyHash(APP_APK_SHA256, 'apk')}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                  >
                    {copiedField === 'apk' ? <Check className="w-3 h-3 text-cyan-300" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedField === 'apk' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/10 px-3 py-2">
                  <div className="min-w-0 truncate text-slate-300">
                    <span className="text-slate-400 mr-2">Signer SHA-256:</span>
                    <span className="text-white">{APP_CERT_SHA256}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyHash(APP_CERT_SHA256, 'cert')}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                  >
                    {copiedField === 'cert' ? <Check className="w-3 h-3 text-cyan-300" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedField === 'cert' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
