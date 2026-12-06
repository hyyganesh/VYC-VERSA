import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Loader2, Mail, MessageSquare, Send, X } from 'lucide-react';
import { APP_VERSION, SUPPORT_EMAIL } from '../services/appInfo';
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_MAX_LENGTH,
  FeedbackCategory,
  submitFeedback,
  validateFeedbackInput,
} from '../services/feedback';
import { useSubBackHandler } from '../services/navigationStack';

interface FeedbackModalProps {
  open: boolean;
  animationsEnabled?: boolean;
  onClose: () => void;
}

export const FeedbackModal: React.FC<FeedbackModalProps> = ({
  open,
  animationsEnabled = true,
  onClose,
}) => {
  const [category, setCategory] = useState<FeedbackCategory>('General Feedback');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const submittingRef = useRef(false);

  useSubBackHandler('feedback-support-modal', open, () => {
    if (!submittingRef.current) onClose();
    return true;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const clientErr = validateFeedbackInput(category, message);
    if (clientErr) {
      setErrorMsg(clientErr);
      return;
    }

    submittingRef.current = true;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await submitFeedback(category, message);
      if (res.ok) {
        setSuccess(true);
        setMessage('');
      } else {
        setErrorMsg(res.error || 'Could not submit feedback.');
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setErrorMsg(null);
    setSuccess(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={animationsEnabled ? { opacity: 0 } : { opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={animationsEnabled ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: animationsEnabled ? 0.18 : 0 }}
          onClick={() => !submitting && resetAndClose()}
          data-no-swipe="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-start sm:items-center justify-center px-3 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-28 sm:pb-6 overflow-y-auto"
        >
          <motion.div
            initial={animationsEnabled ? { opacity: 0, y: 16, scale: 0.98 } : { opacity: 1 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={animationsEnabled ? { opacity: 0, y: 12, scale: 0.98 } : { opacity: 0 }}
            transition={
              animationsEnabled
                ? { type: 'spring', stiffness: 380, damping: 28 }
                : { duration: 0 }
            }
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg vyc-spatial-dock rounded-3xl overflow-hidden flex flex-col max-h-[calc(100dvh-8.5rem)] sm:max-h-[85vh]"
          >
            {/* Header with Top-Right Submit Action (clear of bottom dock) */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-2xl vyc-spatial-tile flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4 text-black dark:text-white" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-semibold text-black dark:text-white truncate">
                    Feedback &amp; Support
                  </h2>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                    v{APP_VERSION} · {SUPPORT_EMAIL}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!success && (
                  <button
                    type="submit"
                    form="vyc-feedback-form"
                    disabled={submitting}
                    className="min-h-[36px] px-3.5 rounded-full bg-black text-white dark:bg-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 shadow-sm"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Submit Feedback</span>
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={resetAndClose}
                  aria-label="Close feedback modal"
                  className="w-9 h-9 rounded-full vyc-spatial-pill flex items-center justify-center text-black dark:text-white shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {success ? (
                <div className="py-6 text-center space-y-3">
                  <span className="w-12 h-12 rounded-2xl vyc-spatial-tile flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6 text-black dark:text-white" />
                  </span>
                  <h3 className="text-base font-semibold text-black dark:text-white">
                    Feedback Sent
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 max-w-xs mx-auto leading-relaxed">
                    Thank you! Your feedback has been submitted to {SUPPORT_EMAIL}.
                  </p>
                  <div className="pt-2 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSuccess(false)}
                      className="px-4 py-2 rounded-xl vyc-spatial-pill text-xs font-semibold text-black dark:text-white"
                    >
                      Send Another
                    </button>
                    <button
                      type="button"
                      onClick={resetAndClose}
                      className="px-5 py-2 rounded-xl bg-black text-white dark:bg-white dark:text-black text-xs font-semibold"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form id="vyc-feedback-form" onSubmit={handleSubmit} className="space-y-3.5">
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                      Category
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {FEEDBACK_CATEGORIES.map((cat) => {
                        const active = category === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                              active
                                ? 'bg-black text-white dark:bg-white dark:text-black'
                                : 'vyc-spatial-tile text-neutral-700 dark:text-neutral-300'
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="vyc-feedback-message"
                        className="font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400"
                      >
                        Message
                      </label>
                      <span className="font-mono text-[11px] text-neutral-400">
                        {message.length}/{FEEDBACK_MAX_LENGTH}
                      </span>
                    </div>
                    <textarea
                      id="vyc-feedback-message"
                      rows={5}
                      maxLength={FEEDBACK_MAX_LENGTH}
                      value={message}
                      onChange={(e) => {
                        setMessage(e.target.value);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Describe a bug, suggest a UI improvement, or request a new tool..."
                      className="w-full rounded-2xl vyc-spatial-tile p-3.5 text-sm text-black dark:text-white placeholder:text-neutral-400 outline-none focus:ring-2 focus:ring-black/30 dark:focus:ring-white/30 resize-none"
                    />
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="rounded-2xl border border-black/20 dark:border-white/25 bg-black/5 dark:bg-white/10 p-3 flex items-start gap-2.5 text-xs text-black dark:text-white"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{errorMsg}</span>
                    </div>
                  )}

                  <div className="rounded-2xl vyc-spatial-tile px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5" />
                      Support: <strong className="text-black dark:text-white">{SUPPORT_EMAIL}</strong>
                    </span>
                    <span className="font-mono">v{APP_VERSION}</span>
                  </div>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
