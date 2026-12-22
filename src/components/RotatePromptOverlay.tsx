import React from 'react';
import { Maximize2, Smartphone } from 'lucide-react';

interface RotatePromptOverlayProps {
  visible: boolean;
  onRequestLandscape: () => void;
}

export const RotatePromptOverlay: React.FC<RotatePromptOverlayProps> = ({
  visible,
  onRequestLandscape,
}) => {
  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rotate device to landscape"
      className="safe-modal-pad fixed inset-0 z-[100] flex items-center justify-center bg-gradient-to-b from-zinc-950 via-[#0b0a14] to-black px-6 text-center"
    >
      <div className="flex w-full max-w-[340px] flex-col items-center gap-4 rounded-2xl border-2 border-zinc-500/45 bg-gradient-to-b from-zinc-900/95 via-zinc-950/95 to-black px-6 py-7 shadow-[0_28px_75px_rgba(0,0,0,0.85)]">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/40 bg-zinc-900 shadow-inner">
          <Smartphone className="animate-rotate-hint h-9 w-9 text-amber-300" aria-hidden="true" />
        </div>

        <div>
          <h2 className="font-display bg-gradient-to-b from-zinc-200 via-zinc-400 to-zinc-600 bg-clip-text text-2xl font-extrabold tracking-tight text-transparent">
            Rotate to Landscape
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-zinc-300">
            Turn your phone or tablet sideways to play <strong className="text-amber-300">Age of Elections</strong> in full landscape view with the complete battle HUD.
          </p>
        </div>

        <button
          type="button"
          onClick={onRequestLandscape}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-400/40 bg-gradient-to-b from-zinc-300 via-zinc-600 to-black px-5 py-2.5 text-xs font-extrabold text-zinc-100 shadow-[0_4px_0_#09090b] transition hover:brightness-110 active:translate-y-0.5"
        >
          <Maximize2 className="h-3.5 w-3.5 text-amber-300" />
          <span>Enter Fullscreen Landscape</span>
        </button>
      </div>
    </div>
  );
};
