import React from 'react';
import { Check, Lock, Trophy, X } from 'lucide-react';
import { DIFFICULTY_SETTINGS, formatTime } from '../game/config';
import { ACHIEVEMENTS, BANNER_SKINS, TROOP_PALETTES } from '../game/storage';
import { BannerId, CampaignProgress, Difficulty, PaletteId } from '../game/types';

interface CampaignSkinsModalProps {
  open: boolean;
  campaign: CampaignProgress;
  onClose: () => void;
  onEquipBanner: (id: BannerId) => void;
  onEquipPalette: (id: PaletteId) => void;
}

export const CampaignSkinsModal: React.FC<CampaignSkinsModalProps> = ({
  open,
  campaign,
  onClose,
  onEquipBanner,
  onEquipPalette,
}) => {
  if (!open) return null;

  return (
    <div className="safe-modal-pad pointer-events-auto fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 short:p-2">
      <div className="animate-modal-pop max-h-[92dvh] w-full max-w-[640px] overflow-y-auto rounded-2xl border-2 border-zinc-500/45 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black px-6 py-5 text-zinc-100 shadow-[0_28px_75px_rgba(0,0,0,0.85)] short:px-4 short:py-3.5">
        <div className="mb-4 flex items-center justify-between gap-3 short:mb-2.5">
          <div>
            <h2 className="font-display bg-gradient-to-b from-zinc-200 via-zinc-500 to-zinc-700 bg-clip-text text-2xl font-extrabold text-transparent short:text-xl">
              Campaign &amp; Skins
            </h2>
            <p className="text-xs text-zinc-400 short:text-[11px]">
              Clear higher difficulties to unlock Base Banners &amp; Troop Palettes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close campaign and skins modal"
            className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 p-1.5 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* WIN STREAK STRIP */}
        <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-amber-500/25 bg-zinc-900/70 px-3.5 py-2 text-xs">
          <span className="font-bold text-zinc-300">
            Current Streak:{' '}
            <strong className="font-mono-num text-amber-300">{campaign.currentStreak}</strong>
          </span>
          <span className="font-bold text-zinc-300">
            Best Streak:{' '}
            <strong className="font-mono-num text-emerald-300">{campaign.bestStreak}</strong>
          </span>
          <span className="font-bold text-zinc-300">
            Badges:{' '}
            <strong className="font-mono-num text-zinc-100">
              {campaign.unlockedAchievements.length}/{ACHIEVEMENTS.length}
            </strong>
          </span>
        </div>

        {/* DIFFICULTY RECORDS */}
        <div className="mb-5 grid grid-cols-3 gap-2">
          {(['normal', 'hard', 'impossible'] as Difficulty[]).map((diff) => {
            const wins = campaign.winsByDiff[diff] ?? 0;
            const best = campaign.bestTimes[diff];
            return (
              <div
                key={diff}
                className="flex flex-col items-center rounded-xl border border-zinc-800 bg-zinc-900/75 px-3 py-2.5 text-center"
              >
                <div className="flex items-center gap-1 text-xs font-extrabold text-zinc-200">
                  <Trophy
                    className={`h-3.5 w-3.5 ${
                      wins > 0 ? 'text-amber-400' : 'text-zinc-600'
                    }`}
                  />
                  <span>{DIFFICULTY_SETTINGS[diff].label}</span>
                </div>
                <div className="font-mono-num mt-1 text-xs font-bold text-zinc-300">
                  {wins} {wins === 1 ? 'Win' : 'Wins'}
                </div>
                <div className="font-mono-num text-[11px] text-zinc-500">
                  Best: {best !== null ? formatTime(best) : '—'}
                </div>
              </div>
            );
          })}
        </div>

        {/* BASE BANNERS */}
        <div className="mb-4">
          <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-zinc-400">
            Base Banners
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {BANNER_SKINS.map((b) => {
              const unlocked = campaign.unlockedBanners.includes(b.id);
              const equipped = campaign.equippedBanner === b.id;
              return (
                <div
                  key={b.id}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition ${
                    equipped
                      ? 'border-zinc-300/70 bg-zinc-800/80'
                      : unlocked
                        ? 'border-zinc-700 bg-zinc-900/70'
                        : 'border-zinc-800/80 bg-zinc-950/80 opacity-65'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 text-sm shadow-inner"
                      style={{ background: b.swatch }}
                    >
                      {unlocked ? b.emblem : <Lock className="h-3.5 w-3.5 text-white/85" />}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-zinc-100">{b.name}</div>
                      <div className="text-[10px] text-zinc-400">
                        {unlocked
                          ? 'Unlocked'
                          : `Beat ${b.unlockDiff ? DIFFICULTY_SETTINGS[b.unlockDiff].label : ''}`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked || equipped}
                    onClick={() => onEquipBanner(b.id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                      equipped
                        ? 'cursor-default border border-emerald-500/40 bg-emerald-950 text-emerald-300'
                        : unlocked
                          ? 'cursor-pointer border border-zinc-500 bg-gradient-to-b from-zinc-300 via-zinc-600 to-black text-zinc-100 hover:brightness-110'
                          : 'cursor-not-allowed border border-zinc-800 bg-zinc-900 text-zinc-500'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="h-3 w-3" /> Active
                      </>
                    ) : unlocked ? (
                      'Equip'
                    ) : (
                      'Locked'
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* TROOP PALETTES */}
        <div>
          <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-zinc-400">
            Troop Palettes
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {TROOP_PALETTES.map((p) => {
              const unlocked = campaign.unlockedPalettes.includes(p.id);
              const equipped = campaign.equippedPalette === p.id;
              return (
                <div
                  key={p.id}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition ${
                    equipped
                      ? 'border-zinc-300/70 bg-zinc-800/80'
                      : unlocked
                        ? 'border-zinc-700 bg-zinc-900/70'
                        : 'border-zinc-800/80 bg-zinc-950/80 opacity-65'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 shadow-inner"
                      style={{ background: p.swatch }}
                    >
                      {!unlocked && <Lock className="h-3.5 w-3.5 text-white/85" />}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-zinc-100">{p.name}</div>
                      <div className="text-[10px] text-zinc-400">
                        {unlocked
                          ? 'Unlocked'
                          : `Beat ${p.unlockDiff ? DIFFICULTY_SETTINGS[p.unlockDiff].label : ''}`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked || equipped}
                    onClick={() => onEquipPalette(p.id)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition ${
                      equipped
                        ? 'cursor-default border border-emerald-500/40 bg-emerald-950 text-emerald-300'
                        : unlocked
                          ? 'cursor-pointer border border-zinc-500 bg-gradient-to-b from-zinc-300 via-zinc-600 to-black text-zinc-100 hover:brightness-110'
                          : 'cursor-not-allowed border border-zinc-800 bg-zinc-900 text-zinc-500'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="h-3 w-3" /> Active
                      </>
                    ) : unlocked ? (
                      'Equip'
                    ) : (
                      'Locked'
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* LOCAL ACHIEVEMENTS */}
        <div className="mt-5">
          <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-zinc-400">
            Achievements
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ACHIEVEMENTS.map((ach) => {
              const unlocked = campaign.unlockedAchievements.includes(ach.id);
              return (
                <div
                  key={ach.id}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 transition ${
                    unlocked
                      ? 'border-amber-400/45 bg-zinc-800/80'
                      : 'border-zinc-800/80 bg-zinc-950/80 opacity-60'
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-sm ${
                      unlocked
                        ? 'border-amber-300/50 bg-amber-950/60'
                        : 'border-zinc-800 bg-zinc-900'
                    }`}
                  >
                    {unlocked ? ach.icon : <Lock className="h-3.5 w-3.5 text-zinc-500" />}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-zinc-100">{ach.title}</div>
                    <div className="text-[10px] text-zinc-400">{ach.description}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
