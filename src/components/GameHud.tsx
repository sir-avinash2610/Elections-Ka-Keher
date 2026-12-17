import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  FastForward,
  Lock,
  MessageSquare,
  MessageSquareOff,
  Music,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { formatTime, getUnitUpgradeCost, SLOT_UNLOCK_COSTS } from '../game/config';
import { GameSpeed, HudSnapshot, MemeToast } from '../game/types';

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
  onSetSpeed: (speed: GameSpeed) => void;
  onToggleMusic: () => void;
  onToggleVoice: () => void;
  onToggleSfx: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
}

const ERA_PANEL_STYLES: string[] = [
  // Era 1: Carved Sandstone & Brass
  'border-amber-400/50 bg-gradient-to-b from-amber-950/92 via-stone-900/95 to-stone-950/96 shadow-[0_10px_28px_rgba(120,53,15,0.45),inset_0_1px_0_rgba(253,230,138,0.2)]',
  // Era 2: Bazaar Jade & Lacquer
  'border-emerald-400/50 bg-gradient-to-b from-emerald-950/92 via-teal-950/94 to-zinc-950/96 shadow-[0_10px_28px_rgba(6,78,59,0.48),inset_0_1px_0_rgba(167,243,208,0.2)]',
  // Era 3: Peacock Teal & Gold
  'border-teal-400/50 bg-gradient-to-b from-teal-950/92 via-emerald-950/93 to-stone-950/96 shadow-[0_10px_28px_rgba(17,94,89,0.48),inset_0_1px_0_rgba(153,246,228,0.2)]',
  // Era 4: Crimson Garnet & Gold
  'border-rose-400/55 bg-gradient-to-b from-rose-950/92 via-red-950/92 to-neutral-950/96 shadow-[0_10px_28px_rgba(136,19,55,0.5),inset_0_1px_0_rgba(254,205,211,0.2)]',
  // Era 5: Royal Amethyst & Studio Chrome
  'border-fuchsia-400/55 bg-gradient-to-b from-purple-950/92 via-fuchsia-950/90 to-zinc-950/96 shadow-[0_10px_28px_rgba(112,26,117,0.5),inset_0_1px_0_rgba(245,208,254,0.22)]',
  // Era 6: Cyber Cyan & Jade Alloy
  'border-cyan-400/55 bg-gradient-to-b from-cyan-950/92 via-teal-950/92 to-zinc-950/96 shadow-[0_10px_28px_rgba(14,116,144,0.5),inset_0_1px_0_rgba(165,243,252,0.22)]',
  // Era 7: Stratospheric Indigo & Gold
  'border-violet-400/55 bg-gradient-to-b from-violet-950/92 via-indigo-950/92 to-neutral-950/96 shadow-[0_10px_28px_rgba(76,29,149,0.52),inset_0_1px_0_rgba(221,214,254,0.24)]',
  // Era 8: Prismatic Nebula & Gold
  'border-amber-300/60 bg-gradient-to-b from-fuchsia-950/92 via-rose-950/90 to-stone-950/96 shadow-[0_10px_30px_rgba(245,158,11,0.42),inset_0_1px_0_rgba(253,230,138,0.28)]',
];

const UNIT_ARCHETYPE_STYLES = [
  // Slot 1: Melee — Garnet Crimson
  {
    card: 'border-rose-400/50 bg-gradient-to-b from-rose-800/90 to-rose-950/95 hover:border-rose-300 hover:from-rose-700',
    accent: 'text-rose-200',
    shadow: 'shadow-[0_4px_0_#4c0519,inset_0_1px_0_rgba(255,255,255,0.2)]',
  },
  // Slot 2: Ranged — Peacock Teal
  {
    card: 'border-teal-400/50 bg-gradient-to-b from-teal-800/90 to-emerald-950/95 hover:border-teal-300 hover:from-teal-700',
    accent: 'text-teal-200',
    shadow: 'shadow-[0_4px_0_#042f2e,inset_0_1px_0_rgba(255,255,255,0.2)]',
  },
  // Slot 3: Heavy — Royal Amethyst
  {
    card: 'border-violet-400/50 bg-gradient-to-b from-violet-800/90 to-purple-950/95 hover:border-violet-300 hover:from-violet-700',
    accent: 'text-violet-200',
    shadow: 'shadow-[0_4px_0_#2e1065,inset_0_1px_0_rgba(255,255,255,0.2)]',
  },
  // Slot 4: Siege — Burnished Gold
  {
    card: 'border-amber-400/55 bg-gradient-to-b from-amber-700/90 to-stone-900/95 hover:border-amber-300 hover:from-amber-600',
    accent: 'text-amber-200',
    shadow: 'shadow-[0_4px_0_#451a03,inset_0_1px_0_rgba(255,255,255,0.22)]',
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
  onSetSpeed,
  onToggleMusic,
  onToggleVoice,
  onToggleSfx,
  onTogglePause,
  onRestart,
}) => {
  const [goldPop, setGoldPop] = useState(false);
  const [xpPop, setXpPop] = useState(false);
  const prevGoldRef = useRef(hud.gold);
  const prevXpRef = useRef(hud.xp);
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
    if (hud.xp > prevXpRef.current) {
      setXpPop(true);
      const t = setTimeout(() => setXpPop(false), 160);
      prevXpRef.current = hud.xp;
      return () => clearTimeout(t);
    }
    prevXpRef.current = hud.xp;
  }, [hud.xp]);

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      if (!draggingMiniRef.current || !miniCanvasRef.current) return;
      const rect = miniCanvasRef.current.getBoundingClientRect();
      onScrubMinimap((e.clientX - rect.left) / rect.width);
    };
    const handlePointerUp = () => {
      draggingMiniRef.current = false;
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [miniCanvasRef, onScrubMinimap]);

  const handleMinimapPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingMiniRef.current = true;
    const rect = e.currentTarget.getBoundingClientRect();
    onScrubMinimap((e.clientX - rect.left) / rect.width);
  };

  const eraPanelClass = ERA_PANEL_STYLES[hud.age] ?? ERA_PANEL_STYLES[0];
  const canEvolve = hud.nextXpCost !== null && hud.xp >= hud.nextXpCost;
  const leftHpPct = Math.max(0, Math.min(100, (hud.leftHp / Math.max(1, hud.leftMaxHp)) * 100));
  const rightHpPct = Math.max(0, Math.min(100, (hud.rightHp / Math.max(1, hud.rightMaxHp)) * 100));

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
    const firstWord = currentAgeTurret.name.split(' ')[0];
    turretBtnLabel = `Build ${firstWord} (${currentAgeTurret.cost}g)`;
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

  const ultReady = hud.ultCooldown <= 0;
  const ultPct = ultReady
    ? 1
    : Math.max(0, Math.min(1, (hud.ultMaxCooldown - hud.ultCooldown) / hud.ultMaxCooldown));
  const radialCircumference = 2 * Math.PI * 8.5;
  const radialOffset = radialCircumference * (1 - ultPct);

  const memeCharacterLabel =
    memeToast?.character === 'modi'
      ? 'Modi'
      : memeToast?.character === 'rahul'
        ? 'Rahul'
        : 'Kejriwal';

  const memeBorderClass =
    memeToast?.character === 'modi'
      ? 'border-amber-400/85'
      : memeToast?.character === 'rahul'
        ? 'border-teal-400/85'
        : 'border-fuchsia-400/85';

  const memeNameClass =
    memeToast?.character === 'modi'
      ? 'text-amber-300'
      : memeToast?.character === 'rahul'
        ? 'text-teal-300'
        : 'text-fuchsia-300';

  return (
    <>
      {/* TOP HUD */}
      <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-20 flex flex-wrap items-start justify-between gap-2.5 xl:flex-nowrap">
        {/* TOP-LEFT: ECONOMY, 8-ERA EVOLUTION & BASE HP */}
        <div
          className={`pointer-events-auto flex min-w-[285px] flex-col gap-2 rounded-2xl border-2 px-3.5 py-2.5 transition-colors duration-300 ${eraPanelClass}`}
        >
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <div
              className={`inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-950/70 px-2.5 py-1 text-amber-300 shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)] transition-transform duration-150 ${
                goldPop ? 'scale-110' : 'scale-100'
              }`}
            >
              <span aria-hidden="true">🪙</span>
              <span className="font-mono-num">{hud.gold}</span>
            </div>

            <div
              className={`inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-950/70 px-2.5 py-1 text-cyan-300 shadow-[inset_0_2px_4px_rgba(0,0,0,0.5)] transition-transform duration-150 ${
                xpPop ? 'scale-110' : 'scale-100'
              }`}
            >
              <span aria-hidden="true">⭐</span>
              <span className="font-mono-num">{hud.xp}</span>
              <span className="text-xs font-bold text-cyan-200/80">XP</span>
            </div>

            <span className="font-mono-num ml-auto text-xs font-semibold text-amber-100/85">
              {formatTime(hud.elapsed)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="text-xs text-stone-300">
              Era <span className="font-mono-num font-bold text-amber-200">{hud.age + 1}/8</span>
              <span aria-hidden="true" className="mx-1.5 text-stone-500">
                ·
              </span>
              <strong className="font-bold text-amber-50">{hud.ageName}</strong>
            </div>

            <button
              type="button"
              onClick={onEvolve}
              disabled={!canEvolve}
              className={`relative overflow-hidden whitespace-nowrap shrink-0 rounded-lg border border-white/25 px-2.5 py-1.5 text-xs font-extrabold text-stone-950 transition-transform duration-100 focus-visible:outline-2 focus-visible:outline-amber-300 ${
                canEvolve
                  ? 'animate-evolve-bounce cursor-pointer bg-gradient-to-r from-amber-300 via-yellow-400 to-emerald-400 shadow-[0_3px_0_#78350f,0_0_16px_rgba(251,191,36,0.55)] hover:-translate-y-0.5 active:translate-y-0.5'
                  : 'cursor-not-allowed bg-stone-700/80 text-stone-400 opacity-60'
              }`}
            >
              {canEvolve && (
                <span
                  aria-hidden="true"
                  className="animate-shine-sweep pointer-events-none absolute inset-y-0 left-0 w-2/5 bg-gradient-to-r from-transparent via-white/55 to-transparent"
                />
              )}
              <span className="relative z-10">
                {hud.nextXpCost === null ? 'Final Era' : `Evolve (${hud.nextXpCost} XP)`}
              </span>
            </button>
          </div>

          {/* BASE HP BARS */}
          <div className="mt-0.5 flex flex-col gap-1.5">
            <div className="flex items-center gap-2 text-[11px]">
              <span className="w-[74px] truncate font-bold text-amber-300">Modi Base</span>
              <div className="relative h-2.5 flex-1 overflow-hidden rounded-full border border-amber-400/25 bg-black/70">
                <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="block h-full w-full">
                  <rect
                    x="0"
                    y="0"
                    width={leftHpPct}
                    height="10"
                    fill="rgba(255,255,255,0.55)"
                    className="transition-all duration-500 ease-out"
                  />
                  <rect
                    x="0"
                    y="0"
                    width={leftHpPct}
                    height="10"
                    fill="#f59e0b"
                    className="transition-all duration-150 ease-out"
                  />
                </svg>
              </div>
              <span className="font-mono-num w-[76px] text-right font-semibold text-amber-100/90">
                {hud.leftHp}/{hud.leftMaxHp}
              </span>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <span className="w-[74px] truncate font-bold text-teal-300">Rahul Base</span>
              <div className="relative h-2.5 flex-1 overflow-hidden rounded-full border border-teal-400/25 bg-black/70">
                <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="block h-full w-full">
                  <rect
                    x="0"
                    y="0"
                    width={rightHpPct}
                    height="10"
                    fill="rgba(255,255,255,0.55)"
                    className="transition-all duration-500 ease-out"
                  />
                  <rect
                    x="0"
                    y="0"
                    width={rightHpPct}
                    height="10"
                    fill="#14b8a6"
                    className="transition-all duration-150 ease-out"
                  />
                </svg>
              </div>
              <span className="font-mono-num w-[76px] text-right font-semibold text-teal-100/90">
                {hud.rightHp}/{hud.rightMaxHp}
              </span>
            </div>
          </div>
        </div>

        {/* TOP-CENTER: MINIMAP, 1x-3x SPEED & AUDIO CONTROLS */}
        <div className="pointer-events-auto order-3 flex w-full flex-col items-center xl:order-2 xl:w-auto">
          <div
            className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-3 py-2 transition-colors duration-300 ${eraPanelClass}`}
          >
            <canvas
              ref={miniCanvasRef}
              width={270}
              height={34}
              onPointerDown={handleMinimapPointerDown}
              aria-label="Battlefield minimap. Drag to pan camera."
              className="h-[34px] w-[270px] cursor-pointer rounded-lg border border-white/20 bg-black/75"
            />

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {/* SPEED TOGGLES (1x / 2x / 3x) */}
              <div
                className="flex items-center gap-0.5 rounded-lg border border-white/15 bg-black/50 p-0.5"
                role="group"
                aria-label="Battle Speed"
              >
                <FastForward className="mx-1 h-3 w-3 text-amber-300" aria-hidden="true" />
                {([1, 2, 3] as const).map((spd) => {
                  const active = hud.gameSpeed === spd;
                  const activeBg =
                    spd === 1
                      ? 'bg-emerald-500 text-stone-950'
                      : spd === 2
                        ? 'bg-amber-400 text-stone-950'
                        : 'bg-rose-500 text-white';
                  return (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onSetSpeed(spd)}
                      title={`Set game speed to ${spd}x [F]`}
                      className={`font-mono-num cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-extrabold transition ${
                        active ? activeBg : 'text-stone-300 hover:bg-white/10'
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
                title="Toggle Background Music [M]"
                className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-400/30 bg-emerald-950/75 px-2 py-1 text-[11px] font-bold text-emerald-100 transition hover:bg-emerald-900 active:translate-y-0.5 ${
                  hud.musicMuted ? 'opacity-50' : ''
                }`}
              >
                <Music className="h-3 w-3 text-emerald-300" />
                <span>{hud.musicMuted ? 'Off' : 'Music'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleVoice}
                title="Toggle Gemini AI Voices [V]"
                className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-fuchsia-400/30 bg-fuchsia-950/75 px-2 py-1 text-[11px] font-bold text-fuchsia-100 transition hover:bg-fuchsia-900 active:translate-y-0.5 ${
                  hud.voiceMuted ? 'opacity-50' : ''
                }`}
              >
                {hud.voiceMuted ? (
                  <MessageSquareOff className="h-3 w-3 text-fuchsia-300" />
                ) : (
                  <MessageSquare className="h-3 w-3 text-fuchsia-300" />
                )}
                <span>{hud.voiceMuted ? 'Off' : 'Voices'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleSfx}
                title="Toggle Sound Effects"
                className={`inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-cyan-400/30 bg-cyan-950/75 px-2 py-1 text-[11px] font-bold text-cyan-100 transition hover:bg-cyan-900 active:translate-y-0.5 ${
                  hud.sfxMuted ? 'opacity-50' : ''
                }`}
              >
                {hud.sfxMuted ? (
                  <VolumeX className="h-3 w-3 text-cyan-300" />
                ) : (
                  <Volume2 className="h-3 w-3 text-cyan-300" />
                )}
                <span>{hud.sfxMuted ? 'Off' : 'SFX'}</span>
              </button>

              <button
                type="button"
                onClick={onTogglePause}
                title="Pause or Resume Game [P]"
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-amber-400/30 bg-amber-950/75 px-2 py-1 text-[11px] font-bold text-amber-100 transition hover:bg-amber-900 active:translate-y-0.5"
              >
                {hud.phase === 'PAUSED' ? (
                  <Play className="h-3 w-3 text-amber-300" />
                ) : (
                  <Pause className="h-3 w-3 text-amber-300" />
                )}
                <span>{hud.phase === 'PAUSED' ? 'Resume' : 'Pause'}</span>
              </button>

              <button
                type="button"
                onClick={onRestart}
                title="Restart Match"
                className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-rose-400/30 bg-rose-950/75 px-2 py-1 text-[11px] font-bold text-rose-100 transition hover:bg-rose-900 active:translate-y-0.5"
              >
                <RotateCcw className="h-3 w-3 text-rose-300" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* TOP-RIGHT: 4-UNIT RECRUITMENT + STAR UPGRADES + 4 TURRETS + REPAIR + ERA ULTIMATE */}
        <div
          className={`pointer-events-auto order-2 flex max-w-full flex-col gap-2 rounded-2xl border-2 px-3.5 py-2.5 transition-colors duration-300 xl:order-3 xl:max-w-[600px] ${eraPanelClass}`}
        >
          {/* 4 TROOP CARDS + PER-UNIT STAR UPGRADE */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {hud.roster.map((unit, idx) => {
              const archetype = UNIT_ARCHETYPE_STYLES[idx] ?? UNIT_ARCHETYPE_STYLES[0];
              const star = hud.unitStars[idx] ?? 1;
              const upCost = getUnitUpgradeCost(unit, star);
              const trainDisabled = hud.gold < unit.cost || hud.queueIcons.length >= 5;
              const upDisabled = upCost === null || hud.gold < upCost;

              return (
                <div key={unit.name} className="flex flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => onQueueUnit(idx)}
                    disabled={trainDisabled}
                    className={`relative flex flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-white transition duration-100 focus-visible:outline-2 focus-visible:outline-amber-300 ${archetype.card} ${archetype.shadow} ${
                      trainDisabled
                        ? 'cursor-not-allowed opacity-45 shadow-none'
                        : 'cursor-pointer hover:-translate-y-0.5 active:translate-y-0.5'
                    }`}
                  >
                    <span className="font-mono-num absolute top-1 left-1.5 text-[9px] font-bold text-white/65">
                      [{idx + 1}]
                    </span>
                    <span className={`absolute top-1 right-1.5 text-[9px] font-bold capitalize ${archetype.accent}`}>
                      {unit.class}
                    </span>
                    <span className="mt-1 text-lg leading-none" aria-hidden="true">
                      {unit.icon}
                    </span>
                    <span className="mt-0.5 max-w-full truncate text-[11px] font-extrabold">
                      {unit.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num text-[11px] font-extrabold text-amber-300">
                        {unit.cost}g
                      </span>
                      <span className="text-[10px] text-yellow-300" title={`Tier ${star}`}>
                        {'★'.repeat(star)}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpgradeUnitStar(idx)}
                    disabled={upDisabled}
                    title={
                      upCost === null
                        ? 'Maximum Star Tier reached'
                        : `Upgrade ${unit.name} to ★${star + 1} (+38% HP & DMG)`
                    }
                    className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-0.5 text-[10px] font-extrabold transition ${
                      upCost === null
                        ? 'cursor-default border-amber-400/40 bg-amber-950/60 text-amber-200'
                        : upDisabled
                          ? 'cursor-not-allowed border-white/10 bg-black/40 text-stone-400 opacity-50'
                          : 'cursor-pointer border-amber-300/60 bg-gradient-to-r from-amber-500 to-yellow-500 text-stone-950 hover:brightness-110 active:translate-y-0.5'
                    }`}
                  >
                    <Star className="h-2.5 w-2.5 fill-current" />
                    <span className="font-mono-num">
                      {upCost === null ? '★3 Max' : `★${star + 1} (${upCost}g)`}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* SPAWN QUEUE STRIP */}
          <div className="flex items-center gap-2 rounded-lg border border-white/12 bg-black/45 px-2.5 py-1 text-[11px]">
            <span className="font-bold text-amber-200">Queue</span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
              <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="block h-full w-full">
                <defs>
                  <linearGradient id="queueJewelGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="50%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#f43f5e" />
                  </linearGradient>
                </defs>
                <rect
                  x="0"
                  y="0"
                  width={hud.queueProgressPct}
                  height="10"
                  fill="url(#queueJewelGrad)"
                />
              </svg>
            </div>
            <div className="flex items-center gap-1">
              {[0, 1, 2, 3, 4].map((slotIdx) => {
                const icon = hud.queueIcons[slotIdx];
                return (
                  <div
                    key={slotIdx}
                    className={`flex h-[18px] w-[18px] items-center justify-center rounded border text-[11px] transition-transform duration-150 ${
                      icon
                        ? 'scale-105 border-amber-200 bg-gradient-to-b from-emerald-500 to-teal-700'
                        : 'border-white/10 bg-white/8'
                    }`}
                  >
                    {icon ?? ''}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4 TURRET SLOTS + BASE REPAIR + ERA ULTIMATE */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/12 bg-black/45 px-2 py-1">
              {[0, 1, 2, 3].map((slotIdx) => {
                const unlocked = hud.slotsUnlocked[slotIdx];
                const built = Boolean(hud.turretSlots[slotIdx]);
                const active = hud.selectedSlot === slotIdx;
                return (
                  <button
                    key={slotIdx}
                    type="button"
                    onClick={() => onSelectSlot(slotIdx)}
                    className={`inline-flex cursor-pointer items-center gap-0.5 rounded-md border px-1.5 py-1 text-[11px] font-extrabold transition ${
                      active
                        ? 'border-amber-300 bg-amber-400/25 text-amber-100 shadow-[0_0_8px_rgba(251,191,36,0.35)]'
                        : unlocked
                          ? 'border-white/15 bg-white/8 text-stone-100 hover:bg-white/15'
                          : 'border-dashed border-white/20 bg-white/5 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    <span>T{slotIdx + 1}</span>
                    {!unlocked && <Lock className="h-2.5 w-2.5" />}
                    {unlocked && built && <Check className="h-2.5 w-2.5 text-emerald-400" />}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={onTurretAction}
                disabled={turretBtnDisabled}
                className={`whitespace-nowrap rounded-lg border border-white/20 bg-gradient-to-b px-2 py-1 text-[11px] font-extrabold text-white shadow-[0_2px_0_rgba(0,0,0,0.45)] transition active:translate-y-0.5 active:shadow-none ${turretBtnTone} ${
                  turretBtnDisabled ? 'cursor-not-allowed opacity-45 shadow-none' : 'cursor-pointer'
                }`}
              >
                {turretBtnLabel}
              </button>

              <button
                type="button"
                onClick={onTurretSell}
                disabled={sellDisabled}
                className={`whitespace-nowrap rounded-lg border border-white/20 bg-gradient-to-b from-rose-500 to-red-700 px-2 py-1 text-[11px] font-extrabold text-white shadow-[0_2px_0_rgba(0,0,0,0.45)] transition active:translate-y-0.5 active:shadow-none ${
                  sellDisabled ? 'cursor-not-allowed opacity-45 shadow-none' : 'cursor-pointer'
                }`}
              >
                {sellLabel}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onRepairBase}
                disabled={!canRepair}
                title="Repair 22% Base HP [R]"
                className={`inline-flex items-center gap-1 whitespace-nowrap rounded-xl border px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                  canRepair
                    ? 'cursor-pointer border-emerald-300/60 bg-gradient-to-b from-emerald-500 to-emerald-700 text-white shadow-[0_3px_0_#064e3b] hover:-translate-y-0.5 active:translate-y-0.5'
                    : 'cursor-not-allowed border-white/15 bg-black/45 text-stone-400 opacity-55'
                }`}
              >
                <Wrench className="h-3 w-3" />
                <span className="font-mono-num">
                  {hud.repairCooldown > 0
                    ? `${Math.ceil(hud.repairCooldown)}s`
                    : `Repair (${hud.repairCost}g)`}
                </span>
              </button>

              <button
                type="button"
                onClick={onTriggerUltimate}
                disabled={!ultReady}
                title={`Press [Q] to unleash ${hud.ultName}`}
                className={`relative flex min-w-[144px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-extrabold text-white transition duration-100 focus-visible:outline-2 focus-visible:outline-amber-300 ${
                  ultReady
                    ? `cursor-pointer border-amber-200/75 bg-gradient-to-r ${hud.uiTheme.ultGrad} shadow-[0_4px_0_rgba(0,0,0,0.55),0_0_18px_rgba(251,191,36,0.4)] hover:-translate-y-0.5 active:translate-y-0.5`
                    : 'cursor-not-allowed border-white/15 bg-black/50 text-stone-300 shadow-none'
                }`}
              >
                <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
                  <svg viewBox="0 0 22 22" className="h-5 w-5 -rotate-90">
                    <circle
                      cx="11"
                      cy="11"
                      r="8.5"
                      fill="none"
                      stroke="rgba(255,255,255,0.2)"
                      strokeWidth="2.5"
                    />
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
                  <span className="font-mono-num absolute inset-0 flex items-center justify-center text-[9px] font-bold">
                    {ultReady ? <Zap className="h-3 w-3 text-amber-100" /> : Math.ceil(hud.ultCooldown)}
                  </span>
                </span>
                <span className="font-mono-num">
                  {ultReady ? `${hud.ultName} [Q]` : `${Math.ceil(hud.ultCooldown)}s`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* LIVE MEME DIALOGUE BANNER */}
      <div
        aria-live="polite"
        className={`pointer-events-none fixed left-1/2 top-40 z-30 -translate-x-1/2 whitespace-nowrap rounded-full border-2 bg-stone-950/92 px-4 py-1.5 text-sm font-extrabold text-amber-50 shadow-[0_10px_28px_rgba(0,0,0,0.55)] transition-all duration-200 ${memeBorderClass} ${
          memeToast ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'
        }`}
      >
        {memeToast && (
          <>
            <span className={memeNameClass}>{memeCharacterLabel}:</span> “{memeToast.text}”
          </>
        )}
      </div>

      {/* PAUSE MODAL */}
      {hud.phase === 'PAUSED' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-xs">
          <div className="animate-modal-pop flex flex-col items-center gap-4 rounded-2xl border-2 border-amber-400/45 bg-gradient-to-br from-stone-900 via-purple-950 to-stone-950 px-8 py-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-extrabold text-amber-200">Battle Paused</h2>
            <p className="text-sm text-stone-300">
              Catch your breath before the next wave clashes.
            </p>
            <button
              type="button"
              onClick={onTogglePause}
              className="cursor-pointer whitespace-nowrap rounded-xl border border-amber-300/40 bg-gradient-to-r from-emerald-500 to-teal-600 px-6 py-2.5 text-sm font-extrabold text-white shadow-[0_4px_0_#064e3b] transition hover:-translate-y-0.5 active:translate-y-0.5"
            >
              Resume Battle
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM CAMERA & HOTKEY HINT */}
      <div className="pointer-events-none absolute bottom-2 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-full border border-amber-400/25 bg-stone-950/85 px-4 py-1 text-[11px] text-stone-300 lg:block">
        Camera: <strong className="text-amber-300">A/D</strong> ·{' '}
        <strong className="text-amber-300">←/→</strong> · Drag Canvas · Minimap
        <span aria-hidden="true" className="mx-2 text-stone-600">
          |
        </span>
        Hotkeys: <strong className="text-teal-300">1-4</strong> Units ·{' '}
        <strong className="text-teal-300">E</strong> Evolve ·{' '}
        <strong className="text-teal-300">R</strong> Repair ·{' '}
        <strong className="text-teal-300">Q</strong> Ultimate ·{' '}
        <strong className="text-teal-300">F</strong> Speed ·{' '}
        <strong className="text-teal-300">M/V/P</strong> Audio/Pause
      </div>
    </>
  );
};
