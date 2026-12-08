import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, CheckCircle2, Clock, Copy, Download, ExternalLink, Lock, ShieldCheck, Smartphone } from 'lucide-react';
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
} from '../data/vycData';

export const DownloadSection: React.FC = () => {
  const [copiedField, setCopiedField] = useState<'apk' | 'cert' | null>(null);

  const copyHash = async (value: string, field: 'apk' | 'cert') => {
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

            {/* Large Prominent DOWNLOAD NOW CTA */}
            <div className="pt-4 flex flex-col items-center gap-4">
              <a
                href={APP_DIRECT_APK_URL}
                download={APP_APK_FILENAME}
                className="ocean-cta-primary rounded-full px-10 py-4.5 text-base font-bold tracking-wider uppercase text-white inline-flex items-center justify-center gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <Download className="w-5 h-5 text-cyan-200" />
                <span>DOWNLOAD APK (v{APP_VERSION})</span>
              </a>

              <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-mono-tech">
                <a
                  href={APP_DOWNLOAD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-400 hover:text-cyan-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>GitHub Mirror</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={APP_RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-400 hover:text-cyan-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Release Notes (v{APP_VERSION})</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={APP_CHECKSUM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-400 hover:text-cyan-200 inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Verify .sha256</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Confirmed Platform Availability */}
            <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
              <div className="ocean-glass-pill rounded-full px-4 py-2 text-xs text-white flex items-center gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300" />
                <span>
                  <strong className="font-semibold">Android</strong> · Release APK v{APP_VERSION} ({APP_APK_SIZE_LABEL} · Android 8.0+)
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
                <div className="flex items-center justify-between gap-2 rounded-xl bg-black/35 border border-white/10 px-3 py-2">
                  <div className="min-w-0 truncate text-slate-300">
                    <span className="text-slate-400 mr-2">APK SHA-256:</span>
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
