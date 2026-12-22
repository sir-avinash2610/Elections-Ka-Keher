import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-950/80 px-3.5 py-2 text-xs font-bold text-emerald-200 transition hover:border-emerald-400 hover:bg-emerald-900/90 short:px-3 short:py-1.5 short:text-[11px]"
      >
        <Download className="h-3.5 w-3.5 text-emerald-300" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-950/80 px-3.5 py-2 text-xs font-bold text-emerald-200 transition hover:border-emerald-400 hover:bg-emerald-900/90 short:px-3 short:py-1.5 short:text-[11px]"
        >
          <Share className="h-3.5 w-3.5 text-emerald-300" />
          <span>Install App</span>
        </button>

        {showIOSGuide && (
          <div className="safe-modal-pad fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4">
            <div className="animate-modal-pop w-full max-w-sm rounded-2xl border-2 border-zinc-500/45 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black p-5 text-left shadow-2xl">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-extrabold text-zinc-100">
                  Install on iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 p-1 text-zinc-300 hover:bg-zinc-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-zinc-300">
                1. Tap the <strong className="text-amber-300">Share</strong> button in Safari.
                <br />
                2. Scroll down and tap <strong className="text-emerald-300">Add to Home Screen</strong>.
                <br />
                3. Launch from your home screen to play full-screen in landscape!
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full cursor-pointer rounded-xl border border-zinc-500 bg-gradient-to-b from-zinc-300 via-zinc-600 to-black py-2 text-xs font-extrabold text-zinc-100 hover:brightness-110"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
