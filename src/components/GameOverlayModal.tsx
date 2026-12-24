import React from 'react';
import { SlidersHorizontal, Trophy } from 'lucide-react';
import { DIFFICULTY_SETTINGS, formatTime } from '../game/config';
import { Difficulty, GameMode, HudSnapshot } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface GameOverlayModalProps {
  hud: HudSnapshot;
  onSelectDifficulty: (diff: Difficulty) => void;
  onSelectMode: (mode: GameMode) => void;
  onStartPlay: () => void;
  onOpenCampaign: () => void;
  onOpenSoundDrawer: () => void;
}

export const GameOverlayModal: React.FC<GameOverlayModalProps> = ({
  hud,
  onSelectDifficulty,
  onSelectMode,
  onStartPlay,
  onOpenCampaign,
  onOpenSoundDrawer,
}) => {
  if (hud.phase !== 'TITLE_MENU' && hud.phase !== 'GAME_OVER') {
    return null;
  }

  const isGameOver = hud.phase === 'GAME_OVER';
  const isVictory = hud.winner === 'left';
  const isEndless = hud.gameMode === 'endless';

  return (
    <div className="safe-modal-pad fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 short:p-2">
      <div className="animate-modal-pop max-h-[94dvh] w-full max-w-[600px] overflow-y-auto rounded-2xl border-2 border-zinc-500/45 bg-gradient-to-b from-zinc-900/95 via-zinc-950/96 to-black/98 px-8 py-7 text-center shadow-[0_28px_75px_rgba(0,0,0,0.85)] short:max-w-[560px] short:px-5 short:py-4">
        <h1 className="font-display mb-2 bg-gradient-to-b from-zinc-300 via-zinc-600 to-black bg-clip-text text-3xl font-extrabold tracking-tight text-transparent drop-shadow-[0_1px_1px_rgba(255,255,255,0.25)] sm:text-4xl short:mb-1 short:text-2xl [text-wrap:balance]">
          {!isGameOver
            ? 'Age of Elections'
            : isEndless
              ? 'Wave Run Complete!'
              : isVictory
                ? 'Victory!'
                : 'Defeat!'}
        </h1>

        {!isGameOver ? (
          <p className="mx-auto mb-5 max-w-lg text-sm leading-relaxed text-zinc-300 short:mb-2.5 short:text-[11px] short:leading-snug">
            Lead <strong className="text-amber-300">Narendra Modi&apos;s</strong> fortress against{' '}
            <strong className="text-teal-300">Rahul Gandhi&apos;s</strong> alliance,{' '}
            <strong className="text-fuchsia-300">Arvind Kejriwal</strong> raids, and escalating
            Mini-Bosses across <strong className="text-emerald-300">8 Historical-to-Space Eras</strong>.
            <br className="short:hidden" />
            <br className="short:hidden" />
            <span className="hidden short:inline"> </span>
            Capture the mid-lane <strong className="text-amber-200">Polling Booth</strong>, trigger
            frontline <strong className="text-yellow-300">Hero Drops [H]</strong>, exploit the
            counter-triangle, and unlock <strong className="text-zinc-100">Campaign Skins</strong>.
          </p>
        ) : (
          <p className="mx-auto mb-4 max-w-md text-sm leading-relaxed text-zinc-300 short:mb-2 short:text-xs short:leading-snug">
            {isEndless ? (
              <>
                You held the line until <strong className="text-fuchsia-300">Wave {hud.waveNumber}</strong>{' '}
                in <strong className="text-amber-300">{hud.ageName}</strong> on{' '}
                <strong className="text-emerald-300">{DIFFICULTY_SETTINGS[hud.difficulty].label}</strong>{' '}
                difficulty.
              </>
            ) : isVictory ? (
              <>
                Your forces triumphed in <strong className="text-amber-300">{hud.ageName}</strong>{' '}
                on <strong className="text-emerald-300">{DIFFICULTY_SETTINGS[hud.difficulty].label}</strong>{' '}
                difficulty!
              </>
            ) : (
              <>
                The rival coalition overwhelmed your base in{' '}
                <strong className="text-amber-300">{hud.ageName}</strong>. Adapt your counter
                squads and strike back!
              </>
            )}
          </p>
        )}

        {/* MODE SELECTOR */}
        <div className="mb-3 flex flex-col items-center gap-1.5 short:mb-2 short:gap-1">
          <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-700/80 bg-black/60 p-1 short:p-0.5">
            {(
              [
                { id: 'campaign', label: 'Campaign', activeClass: 'bg-amber-400 text-stone-950' },
                {
                  id: 'endless',
                  label: 'Endless Waves',
                  activeClass: 'bg-gradient-to-r from-fuchsia-500 to-cyan-500 text-white',
                },
              ] as const
            ).map((m) => {
              const active = hud.gameMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  className={`cursor-pointer rounded-lg px-3.5 py-1 text-xs font-extrabold transition short:px-3 short:py-0.5 short:text-[11px] ${
                    active ? m.activeClass : 'text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
          {isEndless && (
            <span className="text-[11px] font-bold text-cyan-300/90 short:text-[10px]">
              Shielded enemy base · Escalating waves
              {hud.campaign.endlessBestWave > 0 && (
                <span className="font-mono-num text-amber-300">
                  {' '}
                  · Best: W{hud.campaign.endlessBestWave} · {hud.campaign.endlessBestKills} kills
                </span>
              )}
            </span>
          )}
        </div>

        {/* DIFFICULTY SELECTOR */}
        <div className="mb-4 flex flex-col items-center gap-2 short:mb-2.5 short:gap-1">
          <span className="text-xs font-bold text-zinc-400 short:text-[10px]">Select Difficulty</span>
          <div className="inline-flex items-center gap-1 rounded-xl border border-zinc-700/80 bg-black/60 p-1 short:p-0.5">
            {(['normal', 'hard', 'impossible'] as const).map((diff) => {
              const active = hud.difficulty === diff;
              const style =
                diff === 'normal'
                  ? 'bg-emerald-500 text-stone-950'
                  : diff === 'hard'
                    ? 'bg-amber-400 text-stone-950'
                    : 'bg-rose-600 text-white';
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => onSelectDifficulty(diff)}
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition short:px-3 short:py-1 short:text-[11px] ${
                    active ? style : 'text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  {DIFFICULTY_SETTINGS[diff].label}
                </button>
              );
            })}
          </div>
          {hud.difficulty === 'impossible' && (
            <span className="text-[11px] font-bold text-rose-400 short:text-[10px]">
              Brutal AI · Stronger Enemy Stats &amp; Bases · Double Kejriwal Raids · Faster Bosses
            </span>
          )}
        </div>

        {/* RICHER END-OF-MATCH SUMMARY */}
        {isGameOver && (
          <div className="mb-5 flex flex-col gap-2 short:mb-2.5 short:gap-1.5">
            {isEndless && hud.stats.isNewBestWave && (
              <div className="mx-auto rounded-full border border-fuchsia-400/55 bg-fuchsia-950/75 px-3 py-0.5 text-[11px] font-extrabold text-fuchsia-200 short:text-[10px]">
                ★ New Best Wave! (Wave {Math.max(hud.stats.wavesCleared, hud.waveNumber)})
              </div>
            )}
            {!isEndless && hud.stats.isNewBestTime && (
              <div className="mx-auto rounded-full border border-amber-400/50 bg-amber-950/70 px-3 py-0.5 text-[11px] font-extrabold text-amber-300 short:text-[10px]">
                ★ New Best Time! ({formatTime(hud.elapsed)})
              </div>
            )}
            {!isEndless && hud.stats.newlyUnlockedLabel && (
              <div className="mx-auto rounded-full border border-emerald-400/50 bg-emerald-950/70 px-3 py-0.5 text-[11px] font-extrabold text-emerald-300 short:text-[10px]">
                Unlocked: {hud.stats.newlyUnlockedLabel}
              </div>
            )}
            {hud.stats.newlyUnlockedAchievements.length > 0 && (
              <div className="mx-auto rounded-full border border-amber-400/55 bg-amber-950/80 px-3 py-0.5 text-[11px] font-extrabold text-amber-200 short:text-[10px]">
                Achievement: {hud.stats.newlyUnlockedAchievements.join(' · ')}
              </div>
            )}
            {isEndless ? (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-900/75 p-3 text-left text-xs sm:grid-cols-3 short:grid-cols-3 short:gap-1.5 short:p-2 short:text-[11px]">
                <div>
                  <div className="text-[10px] text-zinc-400 short:text-[9px]">Waves Cleared</div>
                  <div className="font-mono-num font-extrabold text-fuchsia-300">
                    {hud.stats.wavesCleared}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400 short:text-[9px]">Enemies Defeated</div>
                  <div className="font-mono-num font-extrabold text-rose-300">
                    {hud.stats.enemiesDefeated}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400 short:text-[9px]">Survival Time</div>
                  <div className="font-mono-num font-extrabold text-zinc-100">
                    {formatTime(hud.elapsed)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400 short:text-[9px]">Era Reached</div>
                  <div className="font-mono-num font-extrabold text-teal-300">
                    {hud.stats.highestAge}/8
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400 short:text-[9px]">Top Unit (DMG)</div>
                  <div className="truncate font-extrabold text-amber-300">
                    {hud.stats.topUnitName}
                    {hud.stats.topUnitDamage > 0 && (
                      <span className="font-mono-num text-[10px] text-zinc-400 short:text-[9px]">
                        {' '}
                        ({hud.stats.topUnitDamage})
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400 short:text-[9px]">Best Wave</div>
                  <div className="font-mono-num font-extrabold text-emerald-300">
                    W{Math.max(hud.campaign.endlessBestWave, hud.stats.wavesCleared)}
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-900/75 p-3 text-left text-xs sm:grid-cols-3 short:grid-cols-3 short:gap-1.5 short:p-2 short:text-[11px]">
                <div>
                  <div className="text-[10px] text-zinc-400 short:text-[9px]">Match Time</div>
                  <div className="font-mono-num font-extrabold text-zinc-100">
                    {formatTime(hud.elapsed)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400 short:text-[9px]">Era Reached</div>
                  <div className="font-mono-num font-extrabold text-teal-300">
                    {hud.stats.highestAge}/8
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400 short:text-[9px]">Top Unit (DMG)</div>
                  <div className="truncate font-extrabold text-amber-300">
                    {hud.stats.topUnitName}
                    {hud.stats.topUnitDamage > 0 && (
                      <span className="font-mono-num text-[10px] text-zinc-400 short:text-[9px]">
                        {' '}
                        ({hud.stats.topUnitDamage})
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400 short:text-[9px]">Ultimate Kills</div>
                  <div className="font-mono-num font-extrabold text-fuchsia-300">
                    {hud.stats.ultKills}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400 short:text-[9px]">Bosses Defeated</div>
                  <div className="font-mono-num font-extrabold text-rose-300">
                    {hud.stats.bossesDefeated}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-zinc-400 short:text-[9px]">Booth Control</div>
                  <div className="font-mono-num font-extrabold text-emerald-300">
                    {formatTime(hud.stats.boothControlSec)}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {!isGameOver && (hud.winsCount > 0 || hud.campaign.bestStreak > 0) && (
          <div className="mb-4 flex flex-wrap items-center justify-center gap-3 text-xs font-bold short:mb-2 short:text-[11px]">
            <span className="font-mono-num text-emerald-300">Career Wins: {hud.winsCount}</span>
            {hud.campaign.currentStreak > 0 && (
              <span className="font-mono-num text-amber-300">
                Streak: {hud.campaign.currentStreak}
              </span>
            )}
            {hud.campaign.bestStreak > 1 && (
              <span className="font-mono-num text-zinc-400">
                Best: {hud.campaign.bestStreak}
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onStartPlay}
            className="cursor-pointer whitespace-nowrap rounded-xl border border-zinc-400/40 bg-gradient-to-b from-zinc-300 via-zinc-600 to-black px-8 py-3.5 text-base font-extrabold text-zinc-100 shadow-[0_5px_0_#09090b,0_12px_28px_rgba(0,0,0,0.65)] transition duration-150 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-zinc-300 short:px-6 short:py-2 short:text-sm"
          >
            {isGameOver ? 'Play Again' : 'Start Battle'}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 short:mt-2.5">
          <button
            type="button"
            onClick={onOpenCampaign}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900/90 px-3.5 py-2 text-xs font-bold text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-800 short:px-3 short:py-1.5 short:text-[11px]"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            <span>Campaign &amp; Skins</span>
          </button>
          <button
            type="button"
            onClick={onOpenSoundDrawer}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900/90 px-3.5 py-2 text-xs font-bold text-zinc-200 transition hover:border-zinc-500 hover:bg-zinc-800 short:px-3 short:py-1.5 short:text-[11px]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-300" />
            <span>Custom Audio</span>
          </button>
          <PWAInstallButton />
        </div>
      </div>
    </div>
  );
};
