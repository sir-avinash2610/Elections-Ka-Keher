import React from 'react';
import { DIFFICULTY_SETTINGS, formatTime } from '../game/config';
import { Difficulty, HudSnapshot } from '../game/types';

interface GameOverlayModalProps {
  hud: HudSnapshot;
  onSelectDifficulty: (diff: Difficulty) => void;
  onStartPlay: () => void;
}

export const GameOverlayModal: React.FC<GameOverlayModalProps> = ({
  hud,
  onSelectDifficulty,
  onStartPlay,
}) => {
  if (hud.phase !== 'TITLE_MENU' && hud.phase !== 'GAME_OVER') {
    return null;
  }

  const isGameOver = hud.phase === 'GAME_OVER';
  const isVictory = hud.winner === 'left';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="animate-modal-pop w-full max-w-[580px] rounded-2xl border-2 border-amber-400/45 bg-gradient-to-br from-rose-950/95 via-purple-950/95 to-emerald-950/95 px-8 py-7 text-center shadow-[0_28px_75px_rgba(0,0,0,0.78)]">
        <h1 className="font-display mb-2 bg-gradient-to-b from-zinc-300 via-zinc-600 to-black bg-clip-text text-3xl font-extrabold tracking-tight text-transparent drop-shadow-[0_1px_1px_rgba(255,255,255,0.25)] sm:text-4xl [text-wrap:balance]">
          {!isGameOver ? 'Age of Elections' : isVictory ? 'Victory!' : 'Defeat!'}
        </h1>

        {!isGameOver ? (
          <p className="mx-auto mb-5 max-w-lg text-sm leading-relaxed text-stone-200">
            Lead <strong className="text-amber-300">Narendra Modi&apos;s</strong> fortress against{' '}
            <strong className="text-teal-300">Rahul Gandhi&apos;s</strong> alliance and surprise{' '}
            <strong className="text-fuchsia-300">Arvind Kejriwal</strong> raids across{' '}
            <strong className="text-emerald-300">8 Historical-to-Space Eras</strong>.
            <br />
            <br />
            Upgrade individual troop <strong className="text-yellow-300">Star Tiers</strong>, toggle{' '}
            <strong className="text-rose-300">1x–3x Speed</strong>, fortify 4 turret mounts, repair
            your walls, and hear expressive AI character voice acting.
          </p>
        ) : (
          <p className="mx-auto mb-5 max-w-md text-sm leading-relaxed text-stone-200">
            {isVictory ? (
              <>
                Your forces triumphed in <strong className="text-amber-300">{hud.ageName}</strong>{' '}
                on <strong className="text-emerald-300">{DIFFICULTY_SETTINGS[hud.difficulty].label}</strong>{' '}
                difficulty!
              </>
            ) : (
              <>
                The rival coalition overwhelmed your base in{' '}
                <strong className="text-amber-300">{hud.ageName}</strong>. Adapt your star upgrades
                and strike back!
              </>
            )}
          </p>
        )}

        {/* DIFFICULTY SELECTOR */}
        <div className="mb-5 flex flex-col items-center gap-2">
          <span className="text-xs font-bold text-stone-300">Select Difficulty</span>
          <div className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-black/50 p-1">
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
                  className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition ${
                    active ? style : 'text-stone-300 hover:bg-white/10'
                  }`}
                >
                  {DIFFICULTY_SETTINGS[diff].label}
                </button>
              );
            })}
          </div>
        </div>

        {(isGameOver || hud.winsCount > 0) && (
          <div className="mb-6 flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-amber-300">
            {isGameOver && (
              <>
                <span className="font-mono-num">Time: {formatTime(hud.elapsed)}</span>
                <span aria-hidden="true" className="text-stone-500">
                  ·
                </span>
                <span className="font-mono-num text-teal-300">
                  Era Reached: {hud.stats.highestAge}/8
                </span>
                <span aria-hidden="true" className="text-stone-500">
                  ·
                </span>
                <span className="font-mono-num text-rose-300">
                  Defeated: {hud.stats.enemiesDefeated}
                </span>
                <span aria-hidden="true" className="text-stone-500">
                  ·
                </span>
                <span className="font-mono-num">Gold: {hud.stats.goldEarned}g</span>
              </>
            )}
            {hud.winsCount > 0 && (
              <>
                {isGameOver && (
                  <span aria-hidden="true" className="text-stone-500">
                    ·
                  </span>
                )}
                <span className="font-mono-num text-emerald-300">
                  Career Wins: {hud.winsCount}
                </span>
              </>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onStartPlay}
          className="cursor-pointer whitespace-nowrap rounded-xl border border-zinc-400/40 bg-gradient-to-b from-zinc-300 via-zinc-600 to-black px-8 py-3.5 text-base font-extrabold text-zinc-100 shadow-[0_5px_0_#09090b,0_12px_28px_rgba(0,0,0,0.65)] transition duration-150 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-zinc-300"
        >
          {isGameOver ? 'Play Again' : 'Start Battle'}
        </button>
      </div>
    </div>
  );
};
