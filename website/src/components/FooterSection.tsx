import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, CheckCircle2, Github, Globe, Mail, Send, X } from 'lucide-react';
import { APP_RELEASES_URL, GITHUB_REPO_URL } from '../data/vycData';
import { VycBrandMark } from './VycBrandMark';

type LegalModalKind = 'privacy' | 'terms' | null;

export const FooterSection: React.FC = () => {
  const [legalModal, setLegalModal] = useState<LegalModalKind>(null);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [botField, setBotField] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitNote, setSubmitNote] = useState('');

  const handleContactSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!email.trim() || !message.trim() || submitting) return;
    setSubmitting(true);
    try {
      const formData = new FormData(e.currentTarget);
      const body = new URLSearchParams();
      formData.forEach((value, key) => {
        if (typeof value === 'string') body.append(key, value);
      });
      const res = await fetch('/__forms.html', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      });
      setSubmitted(true);
      setSubmitNote(
        res.ok
          ? 'Your message has been delivered via Netlify Forms.'
          : 'Your message was prepared. You can also reach out directly on GitHub.'
      );
      setEmail('');
      setMessage('');
      setBotField('');
    } catch {
      setSubmitted(true);
      setSubmitNote('Your message was prepared locally. You can also reach out anytime on GitHub.');
      setEmail('');
      setMessage('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Minimal Contact & Updates Section */}
      <section id="contact" className="relative pt-10 pb-20 px-4 sm:px-6 lg:px-10">
        <div className="max-w-5xl mx-auto">
          <div className="ocean-glass-card rounded-3xl p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <span className="text-xs font-mono-tech uppercase tracking-[0.2em] text-cyan-300/85">
                Contact
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Stay connected with Vyc Versa.
              </h2>
              <p className="text-sm text-slate-300/80 leading-relaxed">
                Questions, feedback, or release inquiries? Reach out directly or follow development releases on GitHub.
              </p>
              <div className="pt-2 flex flex-wrap gap-3 text-xs">
                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ocean-cta-secondary rounded-full px-4 py-2 text-slate-200 inline-flex items-center gap-1.5"
                >
                  <Github className="w-3.5 h-3.5" />
                  <span>GitHub Repository</span>
                  <ArrowUpRight className="w-3 h-3" />
                </a>
                <a
                  href={APP_RELEASES_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ocean-cta-secondary rounded-full px-4 py-2 text-slate-200 inline-flex items-center gap-1.5"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Releases</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-7">
              {submitted ? (
                <div className="rounded-2xl bg-cyan-400/10 border border-cyan-200/25 p-6 text-center space-y-2">
                  <CheckCircle2 className="w-7 h-7 text-cyan-300 mx-auto" />
                  <h3 className="text-base font-semibold text-white">Message Prepared</h3>
                  <p className="text-xs text-slate-300">
                    {submitNote || 'Thank you for reaching out. You can also open an issue or discussion anytime on GitHub.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitted(false)}
                    className="mt-2 px-4 py-1.5 rounded-full bg-white/10 text-xs text-white hover:bg-white/20 transition-colors"
                  >
                    Send Another Note
                  </button>
                </div>
              ) : (
                <form
                  name="contact"
                  method="POST"
                  data-netlify="true"
                  netlify-honeypot="bot-field"
                  onSubmit={handleContactSubmit}
                  className="space-y-3"
                >
                  <input type="hidden" name="form-name" value="contact" />
                  <p className="hidden" aria-hidden="true">
                    <label>
                      Leave empty:
                      <input
                        name="bot-field"
                        value={botField}
                        onChange={(e) => setBotField(e.target.value)}
                      />
                    </label>
                  </p>
                  <div>
                    <label htmlFor="contact-email" className="sr-only">
                      Your email
                    </label>
                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.com"
                      className="w-full rounded-2xl bg-white/[0.05] border border-white/15 px-4 py-3 text-sm text-white placeholder:text-slate-400 outline-none focus:border-cyan-300/50 transition-colors"
                    />
                  </div>
                  <div>
                    <label htmlFor="contact-message" className="sr-only">
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      name="message"
                      required
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Share feedback, feature ideas, or questions..."
                      className="w-full rounded-2xl bg-white/[0.05] border border-white/15 px-4 py-3 text-sm text-white placeholder:text-slate-400 outline-none focus:border-cyan-300/50 transition-colors resize-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="ocean-cta-primary rounded-full px-6 py-2.5 text-xs font-semibold text-white inline-flex items-center gap-2 disabled:opacity-60"
                  >
                    <Send className="w-3.5 h-3.5 text-cyan-200" />
                    <span>{submitting ? 'Sending...' : 'Send Message'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Minimal Ocean Glass Footer */}
      <footer className="relative border-t border-cyan-200/10 bg-[#02060D]/70 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <VycBrandMark className="w-7 h-7" />
            <div>
              <div className="text-sm font-bold tracking-wider text-white">VYC VERSA</div>
              <div className="text-[11px] text-slate-400">© 2026 Vyc Versa. All rights reserved.</div>
            </div>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-300"
          >
            <a href="#about" className="hover:text-white transition-colors">
              About
            </a>
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#contact" className="hover:text-white transition-colors">
              Contact
            </a>
            <a href="./privacy-policy.html" className="hover:text-white transition-colors">
              Privacy Policy
            </a>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="hover:text-white transition-colors"
            >
              Privacy Summary
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('terms')}
              className="hover:text-white transition-colors"
            >
              Terms &amp; Conditions
            </button>
          </nav>

          {/* Social Links */}
          <div className="flex items-center gap-2.5">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Vyc Versa GitHub"
              title="GitHub"
              className="w-9 h-9 rounded-full ocean-glass-pill flex items-center justify-center text-slate-300 hover:text-white transition-colors"
            >
              <Github className="w-4 h-4" />
            </a>
            <a
              href="#contact"
              aria-label="Contact Vyc Versa"
              title="Contact"
              className="w-9 h-9 rounded-full ocean-glass-pill flex items-center justify-center text-slate-300 hover:text-white transition-colors"
            >
              <Mail className="w-4 h-4" />
            </a>
          </div>
        </div>
      </footer>

      {/* Privacy Policy & Terms Glass Dialog */}
      <AnimatePresence>
        {legalModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLegalModal(null)}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="legal-modal-title"
              className="w-full max-w-lg ocean-glass-card rounded-3xl p-6 sm:p-7 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 id="legal-modal-title" className="text-lg font-bold text-white">
                  {legalModal === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
                </h3>
                <button
                  type="button"
                  onClick={() => setLegalModal(null)}
                  aria-label="Close modal"
                  className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-slate-200 hover:bg-white/20"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {legalModal === 'privacy' ? (
                <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
                  <p>
                    Vyc Versa is built on a local-first architecture. Documents, photos, archives, notes, and calculations processed by offline tools stay on your device.
                  </p>
                  <p>
                    Optional online tools (such as currency lookups or network diagnostics) only query public endpoints when you explicitly invoke them. Sensitive security utilities never record output in local history.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
                  <p>
                    Vyc Versa is provided as an on-device utility suite. Always verify critical financial, engineering, or document outputs before external distribution.
                  </p>
                  <p>
                    Android APK builds are published directly via verified GitHub Releases. Please ensure you download Vyc Versa only from official links.
                  </p>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between gap-3">
                {legalModal === 'privacy' ? (
                  <a
                    href="./privacy-policy.html"
                    className="text-xs text-cyan-300 hover:text-cyan-200 underline underline-offset-4"
                  >
                    Open full Privacy Policy URL
                  </a>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  onClick={() => setLegalModal(null)}
                  className="ocean-cta-primary rounded-full px-5 py-2 text-xs font-semibold text-white"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
