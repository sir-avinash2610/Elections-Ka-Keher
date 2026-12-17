import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverlayModal } from './components/GameOverlayModal';
import { AGES, getRepairCost } from './game/config';
import { GameEngine } from './game/engine';
import { Difficulty, GameSpeed, HudSnapshot, MemeToast } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE_MENU',
  winner: null,
  difficulty: 'normal',
  gameSpeed: 1,
  elapsed: 0,
  gold: 185,
  xp: 0,
  age: 0,
  ageName: AGES[0].name,
  nextXpCost: AGES[0].xpCost,
  uiTheme: AGES[0].uiTheme,
  ultName: AGES[0].ultName,
  leftHp: AGES[0].baseMaxHp,
  leftMaxHp: AGES[0].baseMaxHp,
  rightHp: AGES[0].baseMaxHp,
  rightMaxHp: AGES[0].baseMaxHp,
  roster: AGES[0].leftUnits,
  unitStars: [1, 1, 1, 1],
  queueIcons: [],
  queueProgressPct: 0,
  selectedSlot: 0,
  slotsUnlocked: [true, false, false, false],
  turretSlots: [null, null, null, null],
  currentAgeTurret: AGES[0].turret,
  ultCooldown: 0,
  ultMaxCooldown: 40,
  repairCost: getRepairCost(0),
  repairCooldown: 0,
  repairMaxCooldown: 15,
  stats: {
    unitsSpawned: 0,
    enemiesDefeated: 0,
    goldEarned: 0,
    highestAge: 1,
  },
  winsCount: 0,
  musicMuted: false,
  voiceMuted: false,
  sfxMuted: false,
};

export default function App() {
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [memeToast, setMemeToast] = useState<MemeToast | null>(null);

  useEffect(() => {
    const canvas = mainCanvasRef.current;
    if (!canvas) return;

    const handleMemeToast = (toast: MemeToast) => {
      setMemeToast(toast);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setMemeToast((curr) => (curr && curr.id === toast.id ? null : curr));
      }, 2800);
    };

    const engine = new GameEngine(canvas, miniCanvasRef.current, setHud, handleMemeToast);
    engineRef.current = engine;
    engine.startLoop();

    const onResize = () => engine.resize();
    const onPointerMove = (e: PointerEvent) => engine.setPointerPosition(e.clientX, e.clientY);
    const onPointerUp = () => engine.endCanvasDrag();
    const onKeyDown = (e: KeyboardEvent) => {
      engine.setKey(e.code, true);
      const lower = e.key.toLowerCase();
      if (lower === 'm') engine.toggleMusic();
      else if (lower === 'v') engine.toggleVoice();
      else if (lower === 'p') engine.togglePause();
      else if (lower === 'f') engine.cycleGameSpeed();
      else if (lower === 'r') engine.repairPlayerBase();
      else if (e.key === '1') engine.queuePlayerUnit(0);
      else if (e.key === '2') engine.queuePlayerUnit(1);
      else if (e.key === '3') engine.queuePlayerUnit(2);
      else if (e.key === '4') engine.queuePlayerUnit(3);
      else if (lower === 'e') engine.evolvePlayerAge();
      else if (lower === 'q') engine.triggerLeftUltimate();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      engine.setKey(e.code, false);
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const handleCanvasPointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    engineRef.current?.startCanvasDrag(e.clientX);
  }, []);

  const handleScrubMinimap = useCallback((normalizedX: number) => {
    engineRef.current?.scrubMinimap(normalizedX);
  }, []);

  const handleQueueUnit = useCallback((classIdx: number) => {
    engineRef.current?.queuePlayerUnit(classIdx);
  }, []);

  const handleUpgradeUnitStar = useCallback((classIdx: number) => {
    engineRef.current?.upgradePlayerUnitStar(classIdx);
  }, []);

  const handleEvolve = useCallback(() => {
    engineRef.current?.evolvePlayerAge();
  }, []);

  const handleRepairBase = useCallback(() => {
    engineRef.current?.repairPlayerBase();
  }, []);

  const handleSelectSlot = useCallback((slot: number) => {
    engineRef.current?.selectSlot(slot);
  }, []);

  const handleTurretAction = useCallback(() => {
    engineRef.current?.handleTurretPrimaryAction();
  }, []);

  const handleTurretSell = useCallback(() => {
    engineRef.current?.handleTurretSell();
  }, []);

  const handleTriggerUltimate = useCallback(() => {
    engineRef.current?.triggerLeftUltimate();
  }, []);

  const handleSetSpeed = useCallback((speed: GameSpeed) => {
    engineRef.current?.setGameSpeed(speed);
  }, []);

  const handleSelectDifficulty = useCallback((diff: Difficulty) => {
    engineRef.current?.setDifficulty(diff);
  }, []);

  const handleToggleMusic = useCallback(() => {
    engineRef.current?.toggleMusic();
  }, []);

  const handleToggleVoice = useCallback(() => {
    engineRef.current?.toggleVoice();
  }, []);

  const handleToggleSfx = useCallback(() => {
    engineRef.current?.toggleSfx();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleStartOrRestart = useCallback(() => {
    engineRef.current?.startNewGame();
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0b0a14]">
      <canvas
        ref={mainCanvasRef}
        onPointerDown={handleCanvasPointerDown}
        className="block h-full w-full cursor-crosshair touch-none active:cursor-grabbing"
      />

      <GameHud
        hud={hud}
        memeToast={memeToast}
        miniCanvasRef={miniCanvasRef}
        onScrubMinimap={handleScrubMinimap}
        onQueueUnit={handleQueueUnit}
        onUpgradeUnitStar={handleUpgradeUnitStar}
        onEvolve={handleEvolve}
        onRepairBase={handleRepairBase}
        onSelectSlot={handleSelectSlot}
        onTurretAction={handleTurretAction}
        onTurretSell={handleTurretSell}
        onTriggerUltimate={handleTriggerUltimate}
        onSetSpeed={handleSetSpeed}
        onToggleMusic={handleToggleMusic}
        onToggleVoice={handleToggleVoice}
        onToggleSfx={handleToggleSfx}
        onTogglePause={handleTogglePause}
        onRestart={handleStartOrRestart}
      />

      <GameOverlayModal
        hud={hud}
        onSelectDifficulty={handleSelectDifficulty}
        onStartPlay={handleStartOrRestart}
      />
    </main>
  );
}
