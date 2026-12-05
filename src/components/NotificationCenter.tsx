import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { AppNotification, subscribeNotifications } from '../services/notifications';

export const NotificationCenter: React.FC = () => {
  const [items, setItems] = useState<AppNotification[]>([]);

  useEffect(() => {
    return subscribeNotifications((item) => {
      setItems((prev) => [item, ...prev].slice(0, 3));
      const ms = item.duration ?? 3400;
      window.setTimeout(() => {
        setItems((prev) => prev.filter((x) => x.id !== item.id));
      }, ms);
    });
  }, []);

  const dismiss = (id: string) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
  };

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed top-[72px] left-1/2 -translate-x-1/2 z-50 w-full max-w-md px-4 pointer-events-none flex flex-col gap-2"
    >
      <AnimatePresence initial={false}>
        {items.map((item) => {
          const Icon =
            item.type === 'success'
              ? CheckCircle2
              : item.type === 'error'
                ? AlertCircle
                : Info;
          const badgeLabel =
            item.type === 'success' ? 'Done' : item.type === 'error' ? 'Failed' : 'Notice';

          return (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: -18, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -14, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 460, damping: 26 }}
              role={item.type === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto vyc-spatial-dock rounded-2xl px-4 py-3 flex items-start gap-3 text-black dark:text-white"
            >
              <span
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                  item.type === 'error'
                    ? 'bg-black text-white dark:bg-white dark:text-black'
                    : 'vyc-spatial-tile text-black dark:text-white'
                }`}
              >
                <Icon className="w-4 h-4" strokeWidth={2} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold truncate">{item.title}</span>
                  <span className="text-[11px] font-mono text-neutral-500 dark:text-neutral-400 shrink-0">
                    · {badgeLabel}
                  </span>
                </div>
                {item.message && (
                  <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-300 leading-snug break-words">
                    {item.message}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="min-h-[32px] min-w-[32px] -mr-1 -mt-0.5 rounded-lg flex items-center justify-center text-neutral-500 hover:text-black dark:hover:text-white transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
