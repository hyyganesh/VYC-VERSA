import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, CheckCircle2, Copy, Download, ExternalLink, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import {
  APK_CHECKSUM_URL,
  APK_DIRECT_URL,
  APK_DOWNLOAD_URL,
  APK_FILE_NAME,
  APK_SHA256,
  APP_SIZE_LABEL,
  APP_VERSION,
  CERT_SHA256,
  RELEASES_URL,
} from '../data/publicationData';

interface DownloadSectionProps {
  onDownloadTriggered: () => void;
}

export const DownloadSection: React.FC<DownloadSectionProps> = ({ onDownloadTriggered }) => {
  const [copied, setCopied] = useState<'apk' | 'cert' | null>(null);

  const copyText = async (value: string, field: 'apk' | 'cert') => {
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

          <div className="flex flex-col items-center gap-4 pt-1">
            <a
              href={APK_DIRECT_URL}
              download={APK_FILE_NAME}
              onClick={onDownloadTriggered}
              className="vyc-skeuo-btn-primary rounded-2xl px-9 py-4.5 text-sm sm:text-base font-bold text-white inline-flex items-center gap-3"
            >
              <Download className="w-5 h-5 text-cyan-300" />
              <span>Download Vyc Versa APK (v{APP_VERSION})</span>
            </a>

            <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-mono-tech">
              <a
                href={APK_DOWNLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-300 hover:text-cyan-300 inline-flex items-center gap-1.5 transition-colors"
              >
                <span>GitHub Mirror</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-300 hover:text-cyan-300 inline-flex items-center gap-1.5 transition-colors"
              >
                <span>GitHub Release (v{APP_VERSION})</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={APK_CHECKSUM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-300 hover:text-cyan-300 inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Download .sha256</span>
                <ExternalLink className="w-3 h-3" />
              </a>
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
              <div className="flex items-center justify-between gap-2 rounded-xl bg-black/45 border border-white/10 px-3 py-2">
                <div className="min-w-0 truncate text-slate-300">
                  <span className="text-slate-400 mr-2">APK SHA-256:</span>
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
