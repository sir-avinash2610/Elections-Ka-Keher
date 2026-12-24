import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Crown,
  Flag,
  HelpCircle,
  Lock,
  MessageSquare,
  MessageSquareOff,
  Music,
  Pause,
  Play,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Star,
  Swords,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  formatTime,
  getHeroModeStats,
  getStarStatMultiplier,
  getUnitUpgradeCost,
  MODI_HERO_DEF,
  SLOT_UNLOCK_COSTS,
} from '../game/config';
import { getRoleCounterLabel, getUnitRole } from '../game/storage';
import { CameraPreset, GameSpeed, HeroMode, HudSnapshot, MemeToast } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  memeToast: MemeToast | null;
  miniCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onScrubMinimap: (normalizedX: number) => void;
  onQueueUnit: (classIdx: number) => void;
  onUpgradeUnitStar: (classIdx: number) => void;
  onEvolve: () => void;
  onRepairBase: () => void;
  onSelectSlot: (slot: number) => void;
  onTurretAction: () => void;
  onTurretSell: () => void;
  onTriggerUltimate: () => void;
  onTriggerHeroDrop: () => void;
  onSetHeroMode: (mode: HeroMode) => void;
  onUpgradeHero: () => void;
  onSetCameraPreset: (preset: CameraPreset) => void;
  onOpenSoundDrawer: () => void;
  onOpenTips: () => void;
  onSetSpeed: (speed: GameSpeed) => void;
  onToggleMusic: () => void;
  onToggleVoice: () => void;
  onToggleSfx: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

const ERA_PANEL_STYLES: string[] = [
  'border-amber-400/45 bg-stone-950/92 shadow-[0_8px_24px_rgba(0,0,0,0.55)]',
  'border-emerald-400/45 bg-zinc-950/92 shadow-[0_8px_24px_rgba(0,0,0,0.55)]',
  'border-teal-400/45 bg-stone-950/92 shadow-[0_8px_24px_rgba(0,0,0,0.55)]',
  'border-rose-400/45 bg-neutral-950/92 shadow-[0_8px_24px_rgba(0,0,0,0.55)]',
  'border-fuchsia-400/45 bg-zinc-950/92 shadow-[0_8px_24px_rgba(0,0,0,0.55)]',
  'border-cyan-400/45 bg-zinc-950/92 shadow-[0_8px_24px_rgba(0,0,0,0.55)]',
  'border-violet-400/45 bg-neutral-950/92 shadow-[0_8px_24px_rgba(0,0,0,0.55)]',
  'border-amber-300/55 bg-stone-950/92 shadow-[0_8px_24px_rgba(0,0,0,0.55)]',
];

const UNIT_ARCHETYPE_STYLES = [
  {
    card: 'border-rose-400/45 bg-gradient-to-b from-rose-800/90 to-rose-950/95 hover:border-rose-300 hover:from-rose-700',
    accent: 'text-rose-200',
  },
  {
    card: 'border-teal-400/45 bg-gradient-to-b from-teal-800/90 to-emerald-950/95 hover:border-teal-300 hover:from-teal-700',
    accent: 'text-teal-200',
  },
  {
    card: 'border-violet-400/45 bg-gradient-to-b from-violet-800/90 to-purple-950/95 hover:border-violet-300 hover:from-violet-700',
    accent: 'text-violet-200',
  },
  {
    card: 'border-amber-400/50 bg-gradient-to-b from-amber-700/90 to-stone-900/95 hover:border-amber-300 hover:from-amber-600',
    accent: 'text-amber-200',
  },
] as const;

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  memeToast,
  miniCanvasRef,
  onScrubMinimap,
  onQueueUnit,
  onUpgradeUnitStar,
  onEvolve,
  onRepairBase,
  onSelectSlot,
  onTurretAction,
  onTurretSell,
  onTriggerUltimate,
  onTriggerHeroDrop,
  onSetHeroMode,
  onUpgradeHero,
  onSetCameraPreset,
  onOpenSoundDrawer,
  onOpenTips,
  onSetSpeed,
  onToggleMusic,
  onToggleVoice,
  onToggleSfx,
  onTogglePause,
  onRestart,
}) => {
  const [goldPop, setGoldPop] = useState(false);
  const [turretsOpen, setTurretsOpen] = useState(false);
  const [heroMenuOpen, setHeroMenuOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const prevGoldRef = useRef(hud.gold);
  const draggingMiniRef = useRef(false);

  useEffect(() => {
    if (hud.gold > prevGoldRef.current + 15) {
      setGoldPop(true);
      const t = setTimeout(() => setGoldPop(false), 160);
      prevGoldRef.current = hud.gold;
      return () => clearTimeout(t);
    }
    prevGoldRef.current = hud.gold;
  }, [hud.gold]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!draggingMiniRef.current || !miniCanvasRef.current) return;
      const rect = miniCanvasRef.current.getBoundingClientRect();
      if (rect.width > 0) {
        onScrubMinimap((e.clientX - rect.left) / rect.width);
      }
    };
    const handlePointerUp = () => {
      draggingMiniRef.current = false;
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [miniCanvasRef, onScrubMinimap]);

  const handleMinimapPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingMiniRef.current = true;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width > 0) {
      onScrubMinimap((e.clientX - rect.left) / rect.width);
    }
  };

  const eraPanelClass = ERA_PANEL_STYLES[hud.age] ?? ERA_PANEL_STYLES[0];
  const canEvolve = hud.nextXpCost !== null && hud.xp >= hud.nextXpCost;
  const leftHpPct = Math.max(0, Math.min(100, (hud.leftHp / Math.max(1, hud.leftMaxHp)) * 100));
  const rightHpPct = Math.max(0, Math.min(100, (hud.rightHp / Math.max(1, hud.rightMaxHp)) * 100));
  const builtTurretCount = hud.turretSlots.filter(Boolean).length;

  const sel = hud.selectedSlot;
  const slotUnlocked = hud.slotsUnlocked[sel];
  const existingTurret = hud.turretSlots[sel];
  const currentAgeTurret = hud.currentAgeTurret;

  let turretBtnLabel = '';
  let turretBtnDisabled = false;
  let turretBtnTone = 'from-emerald-500 to-emerald-700';
  let sellDisabled = true;
  let sellLabel = 'Sell';

  if (!slotUnlocked) {
    const unlockCost = SLOT_UNLOCK_COSTS[sel];
    turretBtnLabel = `Unlock (${unlockCost}g)`;
    turretBtnDisabled = hud.gold < unlockCost;
    turretBtnTone = 'from-violet-500 to-purple-700';
  } else if (!existingTurret) {
    turretBtnLabel = `Build ${currentAgeTurret.name.split(' ')[0]} (${currentAgeTurret.cost}g)`;
    turretBtnDisabled = hud.gold < currentAgeTurret.cost;
    turretBtnTone = 'from-emerald-500 to-teal-700';
  } else if (existingTurret.age < hud.age) {
    const upCost = Math.max(50, currentAgeTurret.cost - Math.round(existingTurret.cost * 0.65));
    turretBtnLabel = `Upgrade (${upCost}g)`;
    turretBtnDisabled = hud.gold < upCost;
    turretBtnTone = 'from-cyan-500 to-teal-700';
    sellDisabled = false;
    sellLabel = `Sell (+${Math.round(existingTurret.cost * 0.7)}g)`;
  } else {
    turretBtnLabel = 'Max Tier';
    turretBtnDisabled = true;
    turretBtnTone = 'from-emerald-600 to-emerald-800';
    sellDisabled = false;
    sellLabel = `Sell (+${Math.round(existingTurret.cost * 0.7)}g)`;
  }

  const canRepair =
    hud.repairCooldown <= 0 && hud.leftHp < hud.leftMaxHp && hud.gold >= hud.repairCost;

  const canUpgradeHero = hud.heroUpgradeCost !== null && hud.gold >= hud.heroUpgradeCost;
  const heroMeleeStats = getHeroModeStats(MODI_HERO_DEF, 'melee', hud.age, hud.heroStar, 0.58, 1);
  const heroArcheryStats = getHeroModeStats(MODI_HERO_DEF, 'archery', hud.age, hud.heroStar, 0.58, 1);
  const heroCurrentStats = hud.heroMode === 'archery' ? heroArcheryStats : heroMeleeStats;
  const heroNextStats =
    hud.heroStar < 3
      ? getHeroModeStats(MODI_HERO_DEF, hud.heroMode, hud.age, hud.heroStar + 1, 0.58, 1)
      : null;

  const ultReady = hud.ultCooldown <= 0;
  const ultPct = ultReady
    ? 1
    : Math.max(0, Math.min(1, (hud.ultMaxCooldown - hud.ultCooldown) / hud.ultMaxCooldown));
  const radialCircumference = 2 * Math.PI * 8.5;
  const radialOffset = radialCircumference * (1 - ultPct);

  const memeCharacterLabel =
    memeToast?.character === 'modi'
      ? 'Modi Ji'
      : memeToast?.character === 'rahul'
        ? 'Rahul'
        : 'Kejriwal';

  const memeBorderClass =
    memeToast?.character === 'modi'
      ? 'border-amber-400/85'
      : memeToast?.character === 'rahul'
        ? 'border-teal-400/85'
        : 'border-sky-400/85';

  const memeNameClass =
    memeToast?.character === 'modi'
      ? 'text-amber-300'
      : memeToast?.character === 'rahul'
        ? 'text-teal-300'
        : 'text-sky-300';

  const showHud = hud.phase === 'PLAYING' || hud.phase === 'PAUSED' || hud.phase === 'COLLAPSING';

  return (
    <>
      {/* SLEEK SINGLE-ROW TOP BAR (keeps the center 3D sky & tall warriors 100% open across desktop, tablet & mobile landscape!) */}
      {showHud && (
        <header className="safe-top safe-inset-x pointer-events-none fixed z-20 flex items-center justify-between gap-2 short:gap-1 max-[1024px]:gap-1">
          {/* LEFT: Gold, XP, Era & Evolve */}
          <div
            className={`pointer-events-auto flex shrink-0 items-center gap-2 rounded-xl border px-3 py-1.5 text-xs max-[1024px]:gap-1.5 max-[1024px]:px-2 max-[1024px]:py-1 max-[1024px]:text-[11px] short:gap-1 short:rounded-lg short:px-1.5 short:py-0.5 short:text-[10px] max-[740px]:short:px-1 ${eraPanelClass}`}
          >
            <div
              className={`inline-flex items-center gap-1 font-extrabold text-amber-300 transition-transform duration-150 short:gap-0.5 short:text-[11px] ${
                goldPop ? 'scale-110' : 'scale-100'
              }`}
              title="Gold"
            >
              <span aria-hidden="true" className="short:text-sm short:leading-none">🪙</span>
              <span className="font-mono-num">{hud.gold}</span>
            </div>

            <span aria-hidden="true" className="text-zinc-600 max-[740px]:short:hidden">
              ·
            </span>

            <div className="inline-flex items-center gap-1 font-extrabold text-cyan-300 short:gap-0.5 short:text-[11px]" title="XP">
              <span aria-hidden="true" className="short:text-sm short:leading-none">⭐</span>
              <span className="font-mono-num">{hud.xp}</span>
            </div>

            <span aria-hidden="true" className="text-zinc-600 max-[740px]:short:hidden">
              ·
            </span>

            <div className="flex items-center gap-1 whitespace-nowrap text-stone-200">
              <span className="font-mono-num font-bold text-amber-200">E{hud.age + 1}</span>
              <span className="hidden text-zinc-400 xl:inline">{hud.ageName}</span>
            </div>

            <button
              type="button"
              onClick={onEvolve}
              disabled={!canEvolve}
              title="Advance to the next Era [E]"
              className={`relative shrink-0 overflow-hidden whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition max-[1024px]:px-2 max-[1024px]:py-0.5 max-[1024px]:text-[10px] short:rounded-md short:px-2 short:py-1 short:text-[10px] ${
                canEvolve
                  ? 'animate-evolve-bounce cursor-pointer bg-gradient-to-r from-amber-300 via-yellow-400 to-emerald-400 text-stone-950 shadow-[0_0_14px_rgba(251,191,36,0.5)] hover:brightness-110'
                  : 'cursor-not-allowed bg-zinc-800/80 text-zinc-400 opacity-65'
              }`}
            >
              {hud.nextXpCost === null ? (
                'Max'
              ) : canEvolve ? (
                <>
                  <span>Evolve!</span>
                  <span className="hidden xl:inline"> [E]</span>
                </>
              ) : (
                <>
                  <span className="hidden min-[820px]:inline">Evolve </span>
                  <span className="font-mono-num">{hud.nextXpCost}</span>
                </>
              )}
            </button>
          </div>

          {/* CENTER: Compact Base HP Tug-of-War + Minimap + Booth Status (always visible in landscape!) */}
          <div
            className={`pointer-events-auto flex min-w-0 shrink items-center gap-2.5 rounded-xl border px-3 py-1.5 max-[1279px]:gap-1.5 max-[1279px]:px-2 max-[1024px]:gap-1 max-[1024px]:px-1.5 max-[1024px]:py-1 short:gap-1 short:rounded-lg short:px-1.5 short:py-0.5 ${eraPanelClass}`}
          >
            {/* Modi Base HP */}
            <div className="flex items-center gap-1.5 max-[1024px]:gap-1">
              <span className="whitespace-nowrap text-[10px] font-extrabold text-amber-300 max-[740px]:text-[8px] short:text-[8px]">
                MODI
              </span>
              <div className="h-2.5 w-20 overflow-hidden rounded-full bg-zinc-800 max-[1279px]:w-14 max-[1024px]:w-10 max-[760px]:w-7 short:h-2 max-[760px]:short:w-5">
                <div
                  className="h-full bg-amber-400 transition-all duration-150"
                  style={{ width: `${leftHpPct}%` }}
                />
              </div>
              <span className="font-mono-num hidden w-9 text-right text-[10px] font-semibold text-amber-100 min-[820px]:inline max-[1024px]:w-7 max-[1024px]:text-[9px] short:text-[9px]">
                {hud.leftHp}
              </span>
            </div>

            {/* Minimap */}
            <div className="relative flex shrink items-center">
              <canvas
                ref={miniCanvasRef}
                width={176}
                height={20}
                onPointerDown={handleMinimapPointerDown}
                aria-label="Battlefield minimap. Drag to pan camera."
                className="h-[20px] w-[176px] cursor-pointer touch-none rounded border border-white/15 bg-black/80 max-[1279px]:w-[128px] max-[1024px]:w-[92px] max-[760px]:w-[64px] short:h-[18px] max-[760px]:short:w-[44px] min-[760px]:max-[1024px]:short:w-[82px]"
              />
            </div>

            {/* Rahul Base HP */}
            <div
              className="flex items-center gap-1.5 max-[1024px]:gap-1"
              title={hud.gameMode === 'endless' ? 'Shielded Endless Base' : undefined}
            >
              <span className="font-mono-num hidden w-9 text-[10px] font-semibold text-teal-100 min-[820px]:inline max-[1024px]:w-7 max-[1024px]:text-[9px] short:text-[9px]">
                {hud.gameMode === 'endless' ? '∞' : hud.rightHp}
              </span>
              <div className="h-2.5 w-20 overflow-hidden rounded-full bg-zinc-800 max-[1279px]:w-14 max-[1024px]:w-10 max-[760px]:w-7 short:h-2 max-[760px]:short:w-5">
                {hud.gameMode === 'endless' ? (
                  <div className="h-full w-full bg-gradient-to-r from-cyan-400 via-sky-300 to-fuchsia-400 opacity-90" />
                ) : (
                  <div
                    className="ml-auto h-full bg-teal-400 transition-all duration-150"
                    style={{ width: `${rightHpPct}%` }}
                  />
                )}
              </div>
              <span className="whitespace-nowrap text-[10px] font-extrabold text-teal-300 max-[740px]:text-[8px] short:text-[8px]">
                RAHUL
              </span>
            </div>

            {/* Booth Status icon */}
            <span
              title={
                hud.boothContested
                  ? 'Polling Booth Contested'
                  : hud.boothOwner === 'left'
                    ? 'Booth Controlled by Modi (+Gold/XP)'
                    : hud.boothOwner === 'right'
                      ? 'Booth Controlled by Rahul'
                      : 'Polling Booth Neutral'
              }
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap border-l border-white/10 pl-2 text-[10px] font-bold max-[1024px]:gap-0.5 max-[1024px]:pl-1.5 max-[760px]:text-[8.5px] short:text-[9.5px]"
            >
              <Flag
                className={`h-3 w-3 short:h-4 short:w-4 ${
                  hud.boothOwner === 'left'
                    ? 'text-amber-400'
                    : hud.boothOwner === 'right'
                      ? 'text-teal-400'
                      : 'text-zinc-400'
                }`}
              />
              <span className="font-mono-num text-zinc-200">
                {hud.boothContested
                  ? '!'
                  : `${Math.round(Math.abs(hud.boothProgress) * 100)}%`}
              </span>
            </span>

            {/* Endless Wave Counter */}
            {hud.gameMode === 'endless' && (
              <span
                title={`Endless Survival Wave ${hud.waveNumber}`}
                className="font-mono-num inline-flex shrink-0 items-center whitespace-nowrap border-l border-white/10 pl-1.5 text-[10px] font-extrabold text-fuchsia-300 max-[760px]:text-[9px] short:text-[9.5px]"
              >
                W{hud.waveNumber}
              </span>
            )}
          </div>

          {/* RIGHT: Timer, Speed, Compact Icon Controls (every icon visible!) */}
          <div
            className={`pointer-events-auto flex shrink-0 items-center gap-1 rounded-xl border px-2 py-1 max-[1024px]:gap-0.5 max-[1024px]:px-1.5 short:gap-0.5 short:rounded-lg short:px-1 short:py-0.5 max-[740px]:short:gap-0 max-[740px]:short:px-0.5 ${eraPanelClass}`}
          >
            <span className="font-mono-num hidden px-1.5 text-[11px] font-semibold text-amber-100/85 min-[1024px]:inline short:px-1 short:text-[10px]">
              {formatTime(hud.elapsed)}
            </span>

            <div
              className="flex items-center gap-0.5 rounded-lg bg-black/50 p-0.5 short:rounded-md"
              role="group"
              aria-label="Speed"
            >
              {([1, 2, 3] as const).map((spd) => {
                const active = hud.gameSpeed === spd;
                return (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => onSetSpeed(spd)}
                    title={`Game speed ${spd}x [F]`}
                    className={`font-mono-num cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-extrabold transition max-[1024px]:px-1 short:px-1.5 short:py-1 short:text-[10px] max-[740px]:short:px-1 ${
                      active
                        ? spd === 1
                          ? 'bg-emerald-500 text-stone-950'
                          : spd === 2
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-rose-500 text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onToggleMusic}
              title="Music [M]"
              aria-label="Toggle music"
              className={`cursor-pointer rounded-lg p-1.5 transition hover:bg-white/10 max-[1024px]:p-1 short:rounded-md short:p-1.5 max-[740px]:short:p-[3px] ${
                hud.musicMuted ? 'text-zinc-500' : 'text-emerald-300'
              }`}
            >
              <Music className="h-3.5 w-3.5 short:h-[18px] short:w-[18px] max-[740px]:short:h-[16px] max-[740px]:short:w-[16px]" />
            </button>

            <button
              type="button"
              onClick={onToggleVoice}
              title="Character Quotes [V]"
              aria-label="Toggle quotes"
              className={`cursor-pointer rounded-lg p-1.5 transition hover:bg-white/10 max-[1024px]:p-1 short:rounded-md short:p-1.5 max-[740px]:short:p-[3px] ${
                hud.voiceMuted ? 'text-zinc-500' : 'text-fuchsia-300'
              }`}
            >
              {hud.voiceMuted ? (
                <MessageSquareOff className="h-3.5 w-3.5 short:h-[18px] short:w-[18px] max-[740px]:short:h-[16px] max-[740px]:short:w-[16px]" />
              ) : (
                <MessageSquare className="h-3.5 w-3.5 short:h-[18px] short:w-[18px] max-[740px]:short:h-[16px] max-[740px]:short:w-[16px]" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleSfx}
              title="SFX"
              aria-label="Toggle sound effects"
              className={`cursor-pointer rounded-lg p-1.5 transition hover:bg-white/10 max-[1024px]:p-1 short:rounded-md short:p-1.5 max-[740px]:short:p-[3px] ${
                hud.sfxMuted ? 'text-zinc-500' : 'text-cyan-300'
              }`}
            >
              {hud.sfxMuted ? (
                <VolumeX className="h-3.5 w-3.5 short:h-[18px] short:w-[18px] max-[740px]:short:h-[16px] max-[740px]:short:w-[16px]" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 short:h-[18px] short:w-[18px] max-[740px]:short:h-[16px] max-[740px]:short:w-[16px]" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenSoundDrawer}
              title="Custom Audio Clips"
              aria-label="Open custom audio clips"
              className="cursor-pointer rounded-lg p-1.5 text-amber-300 transition hover:bg-white/10 max-[1024px]:p-1 short:rounded-md short:p-1.5 max-[740px]:short:p-[3px]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 short:h-[18px] short:w-[18px] max-[740px]:short:h-[16px] max-[740px]:short:w-[16px]" />
            </button>

            <button
              type="button"
              onClick={onOpenTips}
              title="Quick Battle Tips"
              aria-label="Open quick battle tips"
              className="cursor-pointer rounded-lg p-1.5 text-sky-300 transition hover:bg-white/10 max-[1024px]:p-1 short:rounded-md short:p-1.5 max-[740px]:short:p-[3px]"
            >
              <HelpCircle className="h-3.5 w-3.5 short:h-[18px] short:w-[18px] max-[740px]:short:h-[16px] max-[740px]:short:w-[16px]" />
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              title="Pause / Resume [P]"
              aria-label="Pause or resume"
              className="cursor-pointer rounded-lg p-1.5 text-amber-200 transition hover:bg-white/10 max-[1024px]:p-1 short:rounded-md short:p-1.5 max-[740px]:short:p-[3px]"
            >
              {hud.phase === 'PAUSED' ? (
                <Play className="h-3.5 w-3.5 short:h-[18px] short:w-[18px] max-[740px]:short:h-[16px] max-[740px]:short:w-[16px]" />
              ) : (
                <Pause className="h-3.5 w-3.5 short:h-[18px] short:w-[18px] max-[740px]:short:h-[16px] max-[740px]:short:w-[16px]" />
              )}
            </button>

            <button
              type="button"
              onClick={onRestart}
              title="Restart Match"
              aria-label="Restart match"
              className="cursor-pointer rounded-lg p-1.5 text-rose-300 transition hover:bg-white/10 max-[1024px]:p-1 short:rounded-md short:p-1.5 max-[740px]:short:p-[3px]"
            >
              <RotateCcw className="h-3.5 w-3.5 short:h-[18px] short:w-[18px] max-[740px]:short:h-[16px] max-[740px]:short:w-[16px]" />
            </button>
          </div>
        </header>
      )}

      {/* URGENT MINI-BOSS HP BAR (slim strip tucked cleanly right below top bar) */}
      {showHud && hud.activeBoss && (
        <div className="pointer-events-none fixed left-1/2 top-[56px] z-20 w-[290px] -translate-x-1/2 rounded-xl border border-rose-400/75 bg-zinc-950/92 px-3 py-1.5 shadow-[0_6px_20px_rgba(244,63,94,0.35)] sm:w-[340px] short:top-[44px] short:w-[230px] short:rounded-lg short:px-2.5 short:py-1">
          <div className="mb-1 flex items-center justify-between text-[10px] font-extrabold text-rose-300 short:mb-0.5 short:text-[9px]">
            <span className="truncate">BOSS · {hud.activeBoss.name}</span>
            <span className="font-mono-num text-rose-100">
              {hud.activeBoss.hp}/{hud.activeBoss.maxHp}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800 short:h-1.5">
            <div
              className="h-full bg-gradient-to-r from-rose-600 via-red-500 to-amber-400 transition-all duration-150"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.activeBoss.hp / Math.max(1, hud.activeBoss.maxHp)) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* LIVE ELECTION EVENT STRIP (slim countdown pill right under top bar) */}
      {showHud && hud.activeEvent && (
        <div
          className={`pointer-events-none fixed left-1/2 z-20 -translate-x-1/2 rounded-xl border bg-zinc-950/92 px-3 py-1 shadow-lg short:rounded-lg short:px-2 short:py-0.5 ${
            hud.activeBoss ? 'top-[102px] short:top-[78px]' : 'top-[56px] short:top-[44px]'
          }`}
          style={{ borderColor: hud.activeEvent.accentColor }}
        >
          <div className="flex items-center gap-2 whitespace-nowrap text-[10px] font-extrabold short:gap-1.5 short:text-[9px]">
            <span aria-hidden="true">{hud.activeEvent.badge}</span>
            <span style={{ color: hud.activeEvent.accentColor }}>{hud.activeEvent.title}</span>
            <span className="text-zinc-400">·</span>
            <span className="text-zinc-100">{hud.activeEvent.effectText}</span>
            <span className="font-mono-num text-amber-200">
              {Math.ceil(hud.activeEvent.remaining)}s
            </span>
          </div>
          <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${Math.max(0, Math.min(100, (hud.activeEvent.remaining / Math.max(0.1, hud.activeEvent.duration)) * 100))}%`,
                backgroundColor: hud.activeEvent.accentColor,
              }}
            />
          </div>
        </div>
      )}

      {/* LIVE COMIC MEME QUOTE TOAST */}
      {showHud && (
        <div
          aria-live="polite"
          className={`pointer-events-none fixed left-1/2 z-20 max-w-[92vw] -translate-x-1/2 truncate whitespace-nowrap rounded-full border-2 bg-stone-950/92 px-4 py-1 text-xs font-extrabold text-amber-50 shadow-[0_8px_22px_rgba(0,0,0,0.55)] transition-all duration-200 short:px-2.5 short:py-0.5 short:text-[10px] ${
            hud.activeBoss && hud.activeEvent
              ? 'top-[146px] short:top-[112px]'
              : hud.activeBoss || hud.activeEvent
                ? 'top-[104px] short:top-[79px]'
                : 'top-[58px] short:top-[46px]'
          } ${memeBorderClass} ${memeToast ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'}`}
        >
          {memeToast && (
            <>
              <span className={memeNameClass}>{memeCharacterLabel}:</span> “{memeToast.text}”
            </>
          )}
        </div>
      )}

      {/* PAUSE MODAL */}
      {hud.phase === 'PAUSED' && (
        <div className="safe-modal-pad pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/75">
          <div className="animate-modal-pop flex max-h-[92dvh] flex-col items-center gap-4 overflow-y-auto rounded-2xl border-2 border-zinc-500/45 bg-gradient-to-b from-zinc-900 via-zinc-950 to-black px-8 py-6 text-center shadow-2xl short:gap-2.5 short:px-6 short:py-4">
            <h2 className="font-display text-2xl font-extrabold text-zinc-100 short:text-xl">
              Battle Paused
            </h2>
            <p className="text-sm text-zinc-400 short:text-xs">
              Catch your breath before the next wave clashes.
            </p>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenSoundDrawer}
                className="cursor-pointer whitespace-nowrap rounded-xl border border-zinc-600 bg-zinc-800 px-4 py-2.5 text-sm font-bold text-zinc-100 transition hover:bg-zinc-700 short:px-3 short:py-1.5 short:text-xs"
              >
                Custom Audio
              </button>
              <button
                type="button"
                onClick={onTogglePause}
                className="cursor-pointer whitespace-nowrap rounded-xl border border-amber-300/40 bg-gradient-to-r from-emerald-500 to-teal-600 px-6 py-2.5 text-sm font-extrabold text-white shadow-[0_4px_0_#064e3b] transition hover:-translate-y-0.5 active:translate-y-0.5 short:px-4 short:py-1.5 short:text-xs"
              >
                Resume Battle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UNIFIED COMPACT BOTTOM BATTLE DOCK (single row on all landscape phones/tablets/desktops!) */}
      {showHud && (
        <div className="safe-bottom safe-inset-x pointer-events-none fixed z-20 flex items-end justify-center gap-2 short:gap-1.5">
          <div className="pointer-events-auto relative flex max-w-full flex-col items-center">
            {/* Collapse Toggle Handle */}
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="mb-1 inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-zinc-950/90 px-2.5 py-0.5 text-[10px] font-bold text-zinc-300 transition hover:text-white short:mb-0.5 short:px-2.5 short:py-0.5 short:text-[10px]"
            >
              {dockCollapsed ? <ChevronUp className="h-3 w-3 short:h-3.5 short:w-3.5" /> : <ChevronDown className="h-3 w-3 short:h-3.5 short:w-3.5" />}
              <span>{dockCollapsed ? 'Show Controls' : 'Hide'}</span>
            </button>

            {/* Collapsible Turret Management Popover Tray */}
            {!dockCollapsed && turretsOpen && (
              <div
                className={`mb-1.5 flex max-w-[96vw] flex-nowrap items-center justify-center gap-1.5 overflow-x-auto rounded-xl border px-3 py-2 short:mb-1 short:gap-1 short:rounded-lg short:px-2 short:py-1 ${eraPanelClass}`}
              >
                {[0, 1, 2, 3].map((slotIdx) => {
                  const unlocked = hud.slotsUnlocked[slotIdx];
                  const built = Boolean(hud.turretSlots[slotIdx]);
                  const active = hud.selectedSlot === slotIdx;
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      onClick={() => onSelectSlot(slotIdx)}
                      className={`inline-flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-extrabold transition short:px-1.5 short:py-0.5 short:text-[10px] ${
                        active
                          ? 'border-amber-300 bg-amber-400/20 text-amber-100'
                          : unlocked
                            ? 'border-white/15 bg-white/8 text-stone-200 hover:bg-white/15'
                            : 'border-dashed border-white/20 bg-white/5 text-stone-400 hover:text-stone-200'
                      }`}
                    >
                      <span>Slot {slotIdx + 1}</span>
                      {!unlocked && <Lock className="h-3 w-3 short:h-3.5 short:w-3.5" />}
                      {unlocked && built && <Check className="h-3 w-3 text-emerald-400 short:h-3.5 short:w-3.5" />}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={onTurretAction}
                  disabled={turretBtnDisabled}
                  className={`shrink-0 whitespace-nowrap rounded-lg bg-gradient-to-b px-3 py-1 text-[11px] font-extrabold text-white transition short:px-2 short:py-0.5 short:text-[10px] ${turretBtnTone} ${
                    turretBtnDisabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer hover:brightness-110'
                  }`}
                >
                  {turretBtnLabel}
                </button>

                <button
                  type="button"
                  onClick={onTurretSell}
                  disabled={sellDisabled}
                  className={`shrink-0 whitespace-nowrap rounded-lg bg-gradient-to-b from-rose-500 to-red-700 px-2.5 py-1 text-[11px] font-extrabold text-white transition short:px-2 short:py-0.5 short:text-[10px] ${
                    sellDisabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer hover:brightness-110'
                  }`}
                >
                  {sellLabel}
                </button>
              </div>
            )}

            {/* Collapsible Hero Mode & Upgrade Popover Tray */}
            {!dockCollapsed && heroMenuOpen && (
              <div
                className={`mb-1.5 flex max-w-[96vw] flex-nowrap items-center justify-center gap-2 overflow-x-auto rounded-xl border px-3 py-2 short:mb-1 short:gap-1.5 short:rounded-lg short:px-2 short:py-1 ${eraPanelClass}`}
              >
                <div className="flex shrink-0 items-center gap-1 rounded-lg bg-black/50 p-0.5">
                  <button
                    type="button"
                    onClick={() => onSetHeroMode('melee')}
                    title="Melee Mode: Higher HP & DMG, Close Range"
                    className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-extrabold transition short:px-2 short:py-0.5 short:text-[10px] ${
                      hud.heroMode === 'melee'
                        ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-stone-950'
                        : 'text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <Swords className="h-3.5 w-3.5 short:h-3 short:w-3" />
                    <span>Melee</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSetHeroMode('archery')}
                    title="Archery Mode: Long Range & Longer Duration, Lighter HP"
                    className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-extrabold transition short:px-2 short:py-0.5 short:text-[10px] ${
                      hud.heroMode === 'archery'
                        ? 'bg-gradient-to-r from-sky-400 to-cyan-500 text-stone-950'
                        : 'text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    <Crosshair className="h-3.5 w-3.5 short:h-3 short:w-3" />
                    <span>Archery</span>
                  </button>
                </div>

                <div className="font-mono-num flex shrink-0 items-center gap-2 whitespace-nowrap border-l border-white/10 pl-2 text-[10px] font-bold text-zinc-200 short:gap-1.5 short:pl-1.5 short:text-[9.5px]">
                  <span className="text-emerald-300">
                    HP {heroCurrentStats.def.hp}
                    {heroNextStats && (
                      <span className="text-emerald-400/75">→{heroNextStats.def.hp}</span>
                    )}
                  </span>
                  <span className="text-amber-300">
                    DMG {heroCurrentStats.def.dmg}
                    {heroNextStats && (
                      <span className="text-amber-400/75">→{heroNextStats.def.dmg}</span>
                    )}
                  </span>
                  <span className="text-sky-300">RNG {heroCurrentStats.def.range}</span>
                  <span className="text-fuchsia-300">
                    {heroCurrentStats.duration.toFixed(1).replace(/\.0$/, '')}s
                    {heroNextStats && (
                      <span className="text-fuchsia-400/75">
                        →{heroNextStats.duration.toFixed(1).replace(/\.0$/, '')}s
                      </span>
                    )}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={onUpgradeHero}
                  disabled={!canUpgradeHero}
                  title="Upgrade Hero Attack, Health & Duration"
                  className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition short:px-2 short:py-0.5 short:text-[10px] ${
                    hud.heroUpgradeCost === null
                      ? 'cursor-default bg-amber-950/75 text-amber-200'
                      : canUpgradeHero
                        ? 'cursor-pointer bg-gradient-to-r from-amber-300 to-yellow-500 text-stone-950 hover:brightness-110'
                        : 'cursor-not-allowed bg-zinc-800/80 text-zinc-500'
                  }`}
                >
                  <Star className="h-3 w-3 fill-current" />
                  <span className="font-mono-num">
                    {hud.heroUpgradeCost === null
                      ? 'Max ★3'
                      : `Upgrade ★${hud.heroStar + 1} (${hud.heroUpgradeCost}g)`}
                  </span>
                </button>
              </div>
            )}

            {/* Main Horizontal Dock (strictly single-row on landscape phones & tablets!) */}
            {!dockCollapsed && (
              <div
                className={`flex max-w-full flex-nowrap items-center justify-center gap-2 rounded-2xl border px-2.5 py-2 max-[1279px]:gap-1.5 max-[1279px]:px-2 max-[1279px]:py-1.5 short:gap-1 short:rounded-xl short:px-1.5 short:py-1 ${eraPanelClass}`}
              >
                {/* Queue thin progress line + 4 Units */}
                <div className="flex min-w-0 flex-col gap-1 short:gap-0.5">
                  <div className="flex items-center gap-1.5 short:gap-1">
                    <div className="grid grid-cols-4 gap-1.5 max-[1024px]:gap-1 short:gap-1">
                      {hud.roster.map((unit, idx) => {
                        const archetype = UNIT_ARCHETYPE_STYLES[idx] ?? UNIT_ARCHETYPE_STYLES[0];
                        const star = hud.unitStars[idx] ?? 1;
                        const upCost = getUnitUpgradeCost(unit, star);
                        const trainDisabled = hud.gold < unit.cost || hud.queueIcons.length >= 5;
                        const upDisabled = upCost === null || hud.gold < upCost;
                        const role = getUnitRole(unit.class);
                        const roleBonus = getRoleCounterLabel(role);
                        const curMult = getStarStatMultiplier(star);
                        const nxtMult = getStarStatMultiplier(Math.min(3, star + 1));

                        return (
                          <div key={unit.name} className="group/up relative flex flex-col gap-0.5">
                            <button
                              type="button"
                              onClick={() => onQueueUnit(idx)}
                              disabled={trainDisabled}
                              className={`relative flex min-w-[92px] items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left text-white transition max-[1279px]:min-w-[80px] max-[1279px]:px-1.5 max-[1279px]:py-1 max-[1024px]:min-w-[68px] max-[760px]:min-w-[54px] short:min-w-[56px] short:gap-0 short:rounded-lg short:px-1.5 short:py-1 min-[760px]:short:min-w-[62px] max-[919px]:short:flex-col max-[919px]:short:items-center max-[919px]:short:justify-center max-[919px]:short:text-center min-[920px]:short:min-w-[82px] min-[920px]:short:gap-1.5 min-[920px]:short:px-1.5 min-[920px]:short:py-1 ${archetype.card} ${
                                trainDisabled
                                  ? 'cursor-not-allowed opacity-45'
                                  : 'cursor-pointer hover:-translate-y-0.5 active:translate-y-0'
                              }`}
                            >
                              <span
                                className="shrink-0 text-lg leading-none max-[1024px]:text-base short:text-[22px] min-[780px]:short:text-2xl"
                                aria-hidden="true"
                              >
                                {unit.icon}
                              </span>
                              <div className="min-w-0 leading-tight min-[920px]:flex-1 max-[919px]:short:flex-none">
                                <div className="flex items-center justify-between gap-1 max-[919px]:short:hidden short:gap-0.5">
                                  <span className="truncate text-[11px] font-extrabold max-[1024px]:text-[10px] short:text-[10px]">
                                    {unit.name.split(' ')[0]}
                                  </span>
                                  <span className="font-mono-num hidden text-[9px] text-white/60 xl:inline">
                                    {idx + 1}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 text-[10px] max-[919px]:short:justify-center max-[919px]:short:pt-0.5 short:gap-0.5 short:text-[10px]">
                                  <span className="font-mono-num font-bold text-amber-300">
                                    {unit.cost}g
                                  </span>
                                  <span
                                    className={`hidden text-[9px] font-bold min-[840px]:inline max-[1023px]:short:hidden short:text-[8px] ${archetype.accent}`}
                                  >
                                    {role}
                                  </span>
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => onUpgradeUnitStar(idx)}
                              disabled={upDisabled}
                              className={`inline-flex items-center justify-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9px] font-extrabold transition short:px-1 short:py-0.5 short:text-[9px] ${
                                upCost === null
                                  ? 'cursor-default bg-amber-950/70 text-amber-200'
                                  : upDisabled
                                    ? 'cursor-not-allowed bg-black/45 text-zinc-500'
                                    : 'cursor-pointer bg-amber-400 text-stone-950 hover:bg-amber-300'
                              }`}
                            >
                              <Star className="h-2.5 w-2.5 shrink-0 fill-current short:h-3 short:w-3" />
                              <span className="font-mono-num truncate">
                                {upCost === null ? '★3' : `★${star + 1} ${upCost}g`}
                              </span>
                            </button>

                            {/* Upward Hover Tooltip (desktop pointer only) */}
                            <div className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 hidden w-44 -translate-x-1/2 rounded-xl border border-amber-400/45 bg-zinc-950/96 p-2.5 text-left text-[10px] text-zinc-200 shadow-2xl group-hover/up:block short:hidden">
                              <div className="mb-1 flex items-center justify-between font-extrabold text-amber-300">
                                <span>{unit.name}</span>
                                <span>{role}</span>
                              </div>
                              <div className="font-mono-num flex flex-col gap-0.5">
                                <div>
                                  HP: {Math.round(unit.hp * curMult.hp)}
                                  {upCost !== null && (
                                    <span className="font-bold text-emerald-300">
                                      {' → '}
                                      {Math.round(unit.hp * nxtMult.hp)}
                                    </span>
                                  )}
                                </div>
                                <div>
                                  DMG: {Math.round(unit.dmg * curMult.dmg)}
                                  {upCost !== null && (
                                    <span className="font-bold text-amber-300">
                                      {' → '}
                                      {Math.round(unit.dmg * nxtMult.dmg)}
                                    </span>
                                  )}
                                </div>
                                <div>Range: {unit.range}</div>
                              </div>
                              <div className="mt-1 border-t border-zinc-800 pt-1 text-[9px] font-bold text-teal-300">
                                {roleBonus}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Subtle Queue Bar */}
                  {hud.queueIcons.length > 0 && (
                    <div className="flex items-center gap-1.5 px-1 short:px-0.5">
                      <div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-400 to-amber-400"
                          style={{ width: `${hud.queueProgressPct}%` }}
                        />
                      </div>
                      <div className="flex items-center gap-0.5 text-[10px] leading-none short:text-[11px]">
                        {hud.queueIcons.map((ic, i) => (
                          <span key={i}>{ic}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Vertical Hairline Divider */}
                <div aria-hidden="true" className="h-10 w-px shrink-0 bg-white/10 short:h-11" />

                {/* Action Buttons: Turrets, Hero Drop, Repair, Ultimate */}
                <div className="flex shrink-0 items-center gap-1.5 max-[1024px]:gap-1 short:gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setHeroMenuOpen(false);
                      setTurretsOpen((o) => !o);
                    }}
                    title="Manage Base Turrets"
                    className={`inline-flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border px-2.5 py-1.5 text-[10px] font-extrabold transition max-[1024px]:px-2 max-[1024px]:py-1 short:rounded-lg short:px-2 short:py-1.5 short:text-[9.5px] ${
                      turretsOpen
                        ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100'
                        : 'border-white/15 bg-black/45 text-zinc-200 hover:bg-white/10'
                    }`}
                  >
                    <Shield className="h-4 w-4 text-emerald-300 short:h-5 short:w-5" />
                    <span className="font-mono-num whitespace-nowrap">
                      <span className="hidden min-[800px]:inline">Turret </span>
                      {builtTurretCount}/4
                    </span>
                  </button>

                  <div className="flex flex-col gap-0.5">
                    <button
                      type="button"
                      onClick={onTriggerHeroDrop}
                      disabled={hud.heroCooldown > 0}
                      title={`Drop Modi Champion [H] (${hud.heroMode === 'archery' ? 'Archery' : 'Melee'} Mode, ★${hud.heroStar})`}
                      className={`inline-flex flex-col items-center justify-center gap-0.5 rounded-xl border px-2.5 py-1 text-[10px] font-extrabold transition max-[1024px]:px-2 max-[1024px]:py-0.5 short:rounded-lg short:px-2 short:py-1 short:text-[9.5px] ${
                        hud.heroActiveTime > 0
                          ? 'border-amber-200 bg-amber-400 text-stone-950'
                          : hud.heroCooldown <= 0
                            ? hud.heroMode === 'archery'
                              ? 'cursor-pointer border-sky-300/80 bg-gradient-to-b from-sky-500 to-cyan-700 text-white hover:brightness-110'
                              : 'cursor-pointer border-amber-300/70 bg-gradient-to-b from-amber-500 to-orange-700 text-white hover:brightness-110'
                            : 'cursor-not-allowed border-white/10 bg-black/45 text-zinc-500'
                      }`}
                    >
                      <span className="inline-flex items-center gap-0.5">
                        <Crown className="h-3.5 w-3.5 short:h-4 short:w-4" />
                        {hud.heroMode === 'archery' ? (
                          <Crosshair className="h-3 w-3 opacity-90 short:h-3.5 short:w-3.5" />
                        ) : (
                          <Swords className="h-3 w-3 opacity-90 short:h-3.5 short:w-3.5" />
                        )}
                      </span>
                      <span className="font-mono-num whitespace-nowrap leading-none">
                        {hud.heroActiveTime > 0 ? (
                          `${Math.ceil(hud.heroActiveTime)}s`
                        ) : hud.heroCooldown <= 0 ? (
                          <>
                            <span>Hero</span>
                            <span className="hidden xl:inline"> [H]</span>
                          </>
                        ) : (
                          `${Math.ceil(hud.heroCooldown)}s`
                        )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setTurretsOpen(false);
                        setHeroMenuOpen((o) => !o);
                      }}
                      title="Switch Hero Mode [G] & Upgrade Hero"
                      className={`inline-flex cursor-pointer items-center justify-center gap-0.5 rounded-md px-1.5 py-0.5 text-[9px] font-extrabold transition short:px-1 short:py-0.5 short:text-[8.5px] ${
                        heroMenuOpen
                          ? 'bg-sky-400 text-stone-950'
                          : canUpgradeHero
                            ? 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                            : 'bg-white/10 text-amber-200 hover:bg-white/20'
                      }`}
                    >
                      <Star className="h-2.5 w-2.5 shrink-0 fill-current" />
                      <span className="font-mono-num whitespace-nowrap">
                        {hud.heroStar} {hud.heroMode === 'archery' ? 'Bow' : 'Mel'}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onRepairBase}
                    disabled={!canRepair}
                    title="Repair 22% Base HP [R]"
                    className={`inline-flex flex-col items-center justify-center gap-0.5 rounded-xl border px-2.5 py-1.5 text-[10px] font-extrabold transition max-[1024px]:px-2 max-[1024px]:py-1 short:rounded-lg short:px-2 short:py-1.5 short:text-[9.5px] ${
                      canRepair
                        ? 'cursor-pointer border-emerald-300/60 bg-gradient-to-b from-emerald-500 to-emerald-700 text-white hover:brightness-110'
                        : 'cursor-not-allowed border-white/10 bg-black/45 text-zinc-500'
                    }`}
                  >
                    <Wrench className="h-4 w-4 short:h-5 short:w-5" />
                    <span className="font-mono-num whitespace-nowrap">
                      {hud.repairCooldown > 0 ? (
                        `${Math.ceil(hud.repairCooldown)}s`
                      ) : (
                        <>
                          <span>{hud.repairCost}g</span>
                          <span className="hidden xl:inline"> [R]</span>
                        </>
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onTriggerUltimate}
                    disabled={!ultReady}
                    title={`Unleash ${hud.ultName} [Q]`}
                    className={`inline-flex min-w-[72px] flex-col items-center justify-center gap-0.5 rounded-xl border px-2.5 py-1.5 text-[10px] font-extrabold text-white transition max-[1024px]:min-w-[50px] max-[1024px]:px-2 max-[1024px]:py-1 short:min-w-[46px] short:rounded-lg short:px-2 short:py-1.5 short:text-[9.5px] ${
                      ultReady
                        ? `cursor-pointer border-amber-200/75 bg-gradient-to-r ${hud.uiTheme.ultGrad} hover:brightness-110`
                        : 'cursor-not-allowed border-white/10 bg-black/45 text-zinc-400'
                    }`}
                  >
                    <span className="relative flex h-4 w-4 items-center justify-center short:h-5 short:w-5">
                      <svg viewBox="0 0 22 22" className="h-4 w-4 -rotate-90 short:h-5 short:w-5">
                        <circle cx="11" cy="11" r="8.5" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2.5" />
                        <circle
                          cx="11"
                          cy="11"
                          r="8.5"
                          fill="none"
                          stroke="#fde047"
                          strokeWidth="2.5"
                          strokeDasharray={radialCircumference}
                          strokeDashoffset={radialOffset}
                          strokeLinecap="round"
                        />
                      </svg>
                      {ultReady && <Zap className="absolute h-2.5 w-2.5 text-amber-100 short:h-3 short:w-3" />}
                    </span>
                    <span className="font-mono-num whitespace-nowrap">
                      {ultReady ? (
                        <>
                          <span>Ult</span>
                          <span className="hidden xl:inline"> [Q]</span>
                        </>
                      ) : (
                        `${Math.ceil(hud.ultCooldown)}s`
                      )}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* COMPACT CAMERA SWITCHER (inline on mobile/tablet so it NEVER hides or overlaps; fixed bottom-right on tall desktop!) */}
          <div className="safe-right safe-bottom pointer-events-auto flex shrink-0 items-center gap-0.5 rounded-full border border-white/15 bg-zinc-950/90 p-1 shadow-lg max-[1024px]:rounded-xl max-[1024px]:p-0.5 short:rounded-xl short:p-0.5 xl:fixed">
            <Camera className="mx-1 h-3 w-3 shrink-0 text-amber-300 max-[740px]:mx-0.5 short:mx-1 short:h-4 short:w-4" aria-hidden="true" />
            {(
              [
                { id: 'my_base', label: 'Base', compact: 'B' },
                { id: 'frontline', label: 'Mid', compact: 'M' },
                { id: 'enemy_base', label: 'Enemy', compact: 'E' },
                { id: 'zoom_out', label: 'All', compact: 'A' },
              ] as Array<{ id: CameraPreset; label: string; compact: string }>
            ).map((cam) => {
              const active = hud.cameraPreset === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onSetCameraPreset(cam.id)}
                  title={`Camera: ${cam.label}`}
                  className={`cursor-pointer whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-extrabold transition max-[1024px]:px-1.5 max-[760px]:px-1.5 short:px-2 short:py-1.5 short:text-[10.5px] ${
                    active ? 'bg-amber-400 text-stone-950' : 'text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  <span className="hidden min-[780px]:inline">{cam.label}</span>
                  <span className="min-[780px]:hidden">{cam.compact}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
};
