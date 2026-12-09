import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, CheckCircle2, Copy, Download, ExternalLink, Flame, Lock, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import {
  APK_CHECKSUM_URL,
  APK_DIRECT_URL,
  APK_DOWNLOAD_URL,
  APK_FILE_NAME,
  APK_SHA256,
  APP_SIZE_LABEL,
  APP_VERSION,
  CERT_SHA256,
  IRONMAN_APK_FILE_NAME,
  IRONMAN_APK_SHA256,
  IRONMAN_CHECKSUM_URL,
  IRONMAN_DIRECT_URL,
  IRONMAN_DOWNLOAD_URL,
  IRONMAN_RELEASES_URL,
  IRONMAN_SIZE_LABEL,
  IRONMAN_VERSION,
  RELEASES_URL,
  SPIDERMAN_APK_FILE_NAME,
  SPIDERMAN_APK_SHA256,
  SPIDERMAN_CHECKSUM_URL,
  SPIDERMAN_DIRECT_URL,
  SPIDERMAN_DOWNLOAD_URL,
  SPIDERMAN_RELEASES_URL,
  SPIDERMAN_SIZE_LABEL,
  SPIDERMAN_VERSION,
} from '../data/publicationData';

interface DownloadSectionProps {
  onDownloadTriggered: () => void;
}

export const DownloadSection: React.FC<DownloadSectionProps> = ({ onDownloadTriggered }) => {
  const [copied, setCopied] = useState<'apk' | 'ironman' | 'spiderman' | 'cert' | null>(null);

  const copyText = async (value: string, field: 'apk' | 'ironman' | 'spiderman' | 'cert') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(field);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <section id="download" className="relative py-20 sm:py-28 px-4 sm:px-6 lg:px-10">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-70px' }}
          transition={{ duration: 0.65 }}
          className="vyc-glass-panel rounded-[36px] p-6 sm:p-12 text-center space-y-7"
        >
          <div className="inline-flex items-center gap-2 text-xs font-mono-tech uppercase tracking-[0.2em] text-cyan-300">
            <Smartphone className="w-3.5 h-3.5" />
            <span>Mobile Release · Android 8.0+</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
            Ready on Your Phone in Seconds.
          </h2>

          <p className="text-sm sm:text-base text-slate-300/90 max-w-2xl mx-auto leading-relaxed">
            Download the signed, R8-hardened Vyc Versa APK directly to your mobile device. Built
            with HTTPS-only transport, zero ads, and verifiable SHA-256 checksums.
          </p>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1 text-left">
            <div className="rounded-3xl p-5 flex flex-col justify-between gap-4 border border-[#E11D48]/65 bg-gradient-to-br from-[#E11D48]/22 via-[#04060D]/90 to-[#2563EB]/25">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono-tech uppercase tracking-wider text-[#FF3B66]">
                    <Sparkles className="w-3.5 h-3.5" />
                    Spider-Man
                  </span>
                  <span className="rounded-full bg-[#E11D48] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    Try New One
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white">
                  v{SPIDERMAN_VERSION} · Spider-Man Version
                </h3>
                <p className="text-xs text-slate-300">
                  Spider-web UI overlays, web app icon, custom photo background upload, and notification sound chimes.
                </p>
              </div>
              <div className="space-y-2.5">
                <a
                  href={SPIDERMAN_DIRECT_URL}
                  download={SPIDERMAN_APK_FILE_NAME}
                  onClick={onDownloadTriggered}
                  className="w-full rounded-2xl px-5 py-3.5 text-xs sm:text-sm font-bold text-white inline-flex items-center justify-center gap-2 border border-[#E11D48] bg-gradient-to-r from-[#E11D48]/45 via-[#04060D] to-[#2563EB]/45"
                >
                  <Download className="w-4 h-4 text-[#FF3B66]" />
                  <span>Try Spider-Man ({SPIDERMAN_SIZE_LABEL})</span>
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

            <div className="rounded-3xl p-5 flex flex-col justify-between gap-4 border border-[#F8181D]/55 bg-gradient-to-br from-[#400000]/45 via-black/80 to-black/90">
              <div className="space-y-2">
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
                <p className="text-xs text-[#B8B8B8]">
                  Full-screen Iron Man wallpaper, larger VYCVERSA glass bar, pure black &amp; #F8181D Reactor Red glass UI.
                </p>
              </div>
              <div className="space-y-2.5">
                <a
                  href={IRONMAN_DIRECT_URL}
                  download={IRONMAN_APK_FILE_NAME}
                  onClick={onDownloadTriggered}
                  className="w-full rounded-2xl px-5 py-3.5 text-xs sm:text-sm font-bold text-white inline-flex items-center justify-center gap-2 border border-[#F8181D] bg-gradient-to-r from-[#400000] via-[#B9000C]/65 to-[#400000]"
                >
                  <Download className="w-4 h-4 text-[#F8181D]" />
                  <span>Iron Man ({IRONMAN_SIZE_LABEL})</span>
                </a>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech text-[#B8B8B8]">
                  <a href={IRONMAN_DOWNLOAD_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white inline-flex items-center gap-1">
                    <span>Mirror</span><ExternalLink className="w-3 h-3" />
                  </a>
                  <a href={IRONMAN_RELEASES_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white inline-flex items-center gap-1">
                    <span>Notes</span><ExternalLink className="w-3 h-3" />
                  </a>
                  <a href={IRONMAN_CHECKSUM_URL} target="_blank" rel="noopener noreferrer" className="hover:text-white inline-flex items-center gap-1">
                    <span>.sha256</span><ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>

            <div className="rounded-3xl p-5 flex flex-col justify-between gap-4 border border-cyan-300/25 bg-white/[0.04]">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-mono-tech uppercase tracking-wider text-cyan-300">
                    <Sparkles className="w-3.5 h-3.5" />
                    Standard Edition
                  </span>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-200">
                    Floating Glass
                  </span>
                </div>
                <h3 className="text-lg font-bold text-white">
                  v{APP_VERSION} · Floating Liquid Glass
                </h3>
                <p className="text-xs text-slate-300">
                  Original liquid-glass utility workspace with Midnight Electric, Monochrome, Crimson &amp; Aurora themes.
                </p>
              </div>
              <div className="space-y-2.5">
                <a
                  href={APK_DIRECT_URL}
                  download={APK_FILE_NAME}
                  onClick={onDownloadTriggered}
                  className="w-full vyc-skeuo-btn-primary rounded-2xl px-5 py-3.5 text-xs sm:text-sm font-bold text-white inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4 text-cyan-300" />
                  <span>Standard ({APP_SIZE_LABEL})</span>
                </a>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech text-slate-400">
                  <a href={APK_DOWNLOAD_URL} target="_blank" rel="noopener noreferrer" className="hover:text-cyan-300 inline-flex items-center gap-1">
                    <span>Mirror</span><ExternalLink className="w-3 h-3" />
                  </a>
                  <a href={RELEASES_URL} target="_blank" rel="noopener noreferrer" className="hover:text-cyan-300 inline-flex items-center gap-1">
                    <span>Notes</span><ExternalLink className="w-3 h-3" />
                  </a>
                  <a href={APK_CHECKSUM_URL} target="_blank" rel="noopener noreferrer" className="hover:text-cyan-300 inline-flex items-center gap-1">
                    <span>.sha256</span><ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Safe Mobile Install & SHA-256 Verification Box */}
          <div className="vyc-skeuo-well rounded-3xl p-5 sm:p-6 text-left space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                <ShieldCheck className="w-4 h-4 text-cyan-300" />
                Verified Mobile Installation ({APP_SIZE_LABEL})
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech text-cyan-200">
                <Lock className="w-3 h-3" />
                APK v2/v3 Signed · CN=Vyc Versa
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-300">
              <div className="vyc-glass-panel rounded-2xl p-3.5">
                <div className="font-semibold text-white mb-1 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300" />
                  1. Tap Download
                </div>
                Save <strong>{APK_FILE_NAME}</strong> straight into your Android Downloads folder.
              </div>
              <div className="vyc-glass-panel rounded-2xl p-3.5">
                <div className="font-semibold text-white mb-1 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300" />
                  2. Allow Install
                </div>
                Open the downloaded APK and allow your browser once when Android prompts.
              </div>
              <div className="vyc-glass-panel rounded-2xl p-3.5">
                <div className="font-semibold text-white mb-1 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300" />
                  3. Verify Checksum
                </div>
                Confirm the SHA-256 and certificate fingerprint match the digests below.
              </div>
            </div>

            <div className="space-y-2 text-[11px] font-mono-tech">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-black/55 border border-[#E11D48]/35 px-3 py-2">
                <div className="min-w-0 truncate text-slate-300">
                  <span className="text-[#FF3B66] mr-2">Spider-Man APK SHA-256:</span>
                  <span className="text-white">{SPIDERMAN_APK_SHA256}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(SPIDERMAN_APK_SHA256, 'spiderman')}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                >
                  {copied === 'spiderman' ? <Check className="w-3 h-3 text-[#FF3B66]" /> : <Copy className="w-3 h-3" />}
                  <span>{copied === 'spiderman' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl bg-black/55 border border-[#F8181D]/30 px-3 py-2">
                <div className="min-w-0 truncate text-slate-300">
                  <span className="text-[#F8181D] mr-2">Iron Man APK SHA-256:</span>
                  <span className="text-white">{IRONMAN_APK_SHA256}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(IRONMAN_APK_SHA256, 'ironman')}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                >
                  {copied === 'ironman' ? <Check className="w-3 h-3 text-[#F8181D]" /> : <Copy className="w-3 h-3" />}
                  <span>{copied === 'ironman' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl bg-black/45 border border-white/10 px-3 py-2">
                <div className="min-w-0 truncate text-slate-300">
                  <span className="text-slate-400 mr-2">Standard APK SHA-256:</span>
                  <span className="text-white">{APK_SHA256}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(APK_SHA256, 'apk')}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                >
                  {copied === 'apk' ? <Check className="w-3 h-3 text-cyan-300" /> : <Copy className="w-3 h-3" />}
                  <span>{copied === 'apk' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl bg-black/45 border border-white/10 px-3 py-2">
                <div className="min-w-0 truncate text-slate-300">
                  <span className="text-slate-400 mr-2">Signer SHA-256:</span>
                  <span className="text-white">{CERT_SHA256}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(CERT_SHA256, 'cert')}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                >
                  {copied === 'cert' ? <Check className="w-3 h-3 text-cyan-300" /> : <Copy className="w-3 h-3" />}
                  <span>{copied === 'cert' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
