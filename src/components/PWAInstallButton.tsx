import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { MonoButtonPrimary, MonoButtonSecondary } from './ToolShell';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <div className="text-xs font-mono text-neutral-500">
        Installed in standalone app mode
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={MonoButtonPrimary}>
        <Download className="w-4 h-4" />
        <span>Install Vyc Versa App</span>
      </button>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setShowGuide(true)} className={MonoButtonSecondary}>
        <Download className="w-4 h-4" />
        <span>{isIOS ? 'Install on iOS' : 'Install on Android'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#111111] border border-black/15 dark:border-white/15 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-black dark:text-white">
              {isIOS ? 'Add Vyc Versa to Home Screen' : 'Install Vyc Versa on Android'}
            </h3>
            {isIOS ? (
              <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.<br />
                3. Launch Vyc Versa fullscreen offline.
              </p>
            ) : (
              <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                1. Open this app URL in Chrome on Android.<br />
                2. Tap the browser menu (⋮) and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.<br />
                3. For a native signed APK, use the included Capacitor config (<code className="font-mono text-xs">capacitor.config.ts</code>) with Android Studio.
              </p>
            )}
            <button type="button" onClick={() => setShowGuide(false)} className={`${MonoButtonPrimary} w-full`}>
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
