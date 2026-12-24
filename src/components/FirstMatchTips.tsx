import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Crown, Flag, Swords, X } from 'lucide-react';

interface FirstMatchTipsProps {
  open: boolean;
  onClose: () => void;
}

const TIPS = [
  {
    icon: Swords,
    iconColor: 'text-amber-300',
    accentBorder: 'border-amber-400/45',
    badgeBg: 'bg-amber-500/15',
    title: 'Deploy & Upgrade Squads',
    body: 'Tap unit cards (or press 1–4) to send troops down the lane. Upgrade with ★ stars for stronger stats, and hit Evolve [E] as you earn XP to advance through 8 Eras.',
    shortcut: 'Keys: 1–4 Train · E Evolve',
  },
  {
    icon: Flag,
    iconColor: 'text-teal-300',
    accentBorder: 'border-teal-400/45',
    badgeBg: 'bg-teal-500/15',
    title: 'Hold the Booth & Counter',
    body: 'Control the center Polling Booth for bonus Gold and XP. Match roles smartly: MELEE beats RANGED, TANK resists RANGED, and SIEGE melts enemy bases.',
    shortcut: 'Bonus: +Gold & +XP while held',
  },
  {
    icon: Crown,
    iconColor: 'text-fuchsia-300',
    accentBorder: 'border-fuchsia-400/45',
    badgeBg: 'bg-fuchsia-500/15',
    title: 'Hero Drop & Era Ultimate',
    body: 'Summon Modi [H] for a frontline +25% Rally Aura and unleash your Era Ultimate [Q] to wipe massive enemy waves or turn back Mini-Boss raids.',
    shortcut: 'Keys: H Hero · Q Ultimate · R Repair',
  },
] as const;

export const FirstMatchTips: React.FC<FirstMatchTipsProps> = ({ open, onClose }) => {
  const [step, setStep] = useState(0);

  if (!open) return null;

  const current = TIPS[step];
  const Icon = current.icon;
  const isFirst = step === 0;
  const isLast = step === TIPS.length - 1;

  const handleClose = () => {
    setStep(0);
    onClose();
  };

  return (
    <div
      className="safe-modal-pad fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-[2px] short:p-2"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Battle Tips"
    >
      <div
        className={`animate-modal-pop relative w-full max-w-[440px] overflow-hidden rounded-2xl border-2 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black p-6 text-center shadow-[0_24px_64px_rgba(0,0,0,0.85)] short:max-w-[420px] short:px-5 short:py-3.5 ${current.accentBorder}`}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close tips"
          className="absolute right-3 top-3 cursor-pointer rounded-lg p-1 text-zinc-400 transition hover:bg-white/10 hover:text-white short:right-2 short:top-2"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-3 flex items-center justify-center gap-1.5 short:mb-2">
          {TIPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStep(idx)}
              aria-label={`Tip ${idx + 1} of ${TIPS.length}`}
              className={`h-1.5 cursor-pointer rounded-full transition-all ${
                idx === step ? 'w-6 bg-amber-300' : 'w-2 bg-zinc-700 hover:bg-zinc-500'
              }`}
            />
          ))}
        </div>

        <div
          className={`mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 short:mb-2 short:h-9 short:w-9 ${current.badgeBg}`}
        >
          <Icon className={`h-6 w-6 short:h-5 short:w-5 ${current.iconColor}`} />
        </div>

        <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400 short:text-[9px]">
          Quick Tip {step + 1} of {TIPS.length}
        </div>
        <h2 className="font-display mb-2 text-xl font-extrabold text-zinc-100 short:mb-1 short:text-base">
          {current.title}
        </h2>
        <p className="mx-auto mb-3 max-w-sm text-sm leading-relaxed text-zinc-300 short:mb-2 short:text-xs short:leading-snug">
          {current.body}
        </p>

        <div className="mx-auto mb-5 inline-flex items-center rounded-full border border-white/10 bg-zinc-900/90 px-3 py-1 font-mono-num text-[11px] font-bold text-zinc-300 short:mb-3 short:px-2.5 short:py-0.5 short:text-[10px]">
          {current.shortcut}
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="cursor-pointer rounded-xl px-3 py-2 text-xs font-bold text-zinc-400 transition hover:bg-white/5 hover:text-zinc-200 short:py-1.5 short:text-[11px]"
          >
            Skip
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-800/90 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:bg-zinc-700 short:px-2.5 short:py-1.5 short:text-[11px]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Back
              </button>
            )}
            <button
              type="button"
              onClick={() => (isLast ? handleClose() : setStep((s) => s + 1))}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-300/50 bg-gradient-to-r from-amber-400 to-orange-500 px-4 py-2 text-xs font-extrabold text-stone-950 shadow-[0_3px_0_#78350f] transition hover:brightness-110 active:translate-y-0.5 short:px-3.5 short:py-1.5 short:text-[11px]"
            >
              <span>{isLast ? 'Start Fighting!' : 'Next'}</span>
              {!isLast && <ChevronRight className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
