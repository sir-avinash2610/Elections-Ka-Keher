import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CampaignSkinsModal } from './components/CampaignSkinsModal';
import { FirstMatchTips } from './components/FirstMatchTips';
import { GameHud } from './components/GameHud';
import { GameOverlayModal } from './components/GameOverlayModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { RotatePromptOverlay } from './components/RotatePromptOverlay';
import { SoundDrawerModal } from './components/SoundDrawerModal';
import { AGES, getHeroUpgradeCost, getRepairCost, HERO_ACTIVE_DURATION, HERO_DROP_COOLDOWN } from './game/config';
import { GameEngine } from './game/engine';
import { loadCampaignProgress } from './game/storage';
import {
  BannerId,
  CameraPreset,
  Difficulty,
  GameMode,
  GameSpeed,
  HeroMode,
  HudSnapshot,
  MemeToast,
  PaletteId,
} from './game/types';

const TIPS_STORAGE_KEY = 'age_of_elections_tips_done';

function shouldShowRotatePrompt(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (h <= w) return false;
  const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = navigator.maxTouchPoints > 0;
  return isCoarsePointer || hasTouch || w <= 900;
}

async function tryLockLandscape(): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  try {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const isTouchDevice =
      (window.matchMedia?.('(pointer: coarse)').matches ?? false) || navigator.maxTouchPoints > 0;
    if (isTouchDevice && !document.fullscreenElement) {
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
    }
  } catch {
    // Fullscreen can be blocked by browser policy; orientation lock or manual rotate handles it.
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: 'landscape') => Promise<void>;
    };
    if (orientation?.lock) {
      await orientation.lock('landscape');
    }
  } catch {
    // Unsupported (e.g. iOS Safari) — handled by RotatePromptOverlay.
  }
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'TITLE_MENU',
  winner: null,
  difficulty: 'normal',
  gameMode: 'campaign',
  waveNumber: 0,
  gameSpeed: 1,
  cameraPreset: 'manual',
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
  heroCooldown: 0,
  heroMaxCooldown: HERO_DROP_COOLDOWN,
  heroActiveTime: 0,
  heroActiveMax: HERO_ACTIVE_DURATION,
  heroStar: 1,
  heroMode: 'melee',
  heroUpgradeCost: getHeroUpgradeCost(1, 0),
  boothOwner: null,
  boothProgress: 0,
  boothContested: false,
  activeBoss: null,
  activeEvent: null,
  repairCost: getRepairCost(0),
  repairCooldown: 0,
  repairMaxCooldown: 15,
  stats: {
    unitsSpawned: 0,
    enemiesDefeated: 0,
    goldEarned: 0,
    highestAge: 1,
    ultKills: 0,
    bossesDefeated: 0,
    boothControlSec: 0,
    topUnitName: '—',
    topUnitDamage: 0,
    isNewBestTime: false,
    isNewBestWave: false,
    wavesCleared: 0,
    newlyUnlockedLabel: null,
    newlyUnlockedAchievements: [],
  },
  winsCount: 0,
  campaign: loadCampaignProgress(),
  musicMuted: false,
  voiceMuted: false,
  sfxMuted: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const miniCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [memeToast, setMemeToast] = useState<MemeToast | null>(null);
  const [soundDrawerOpen, setSoundDrawerOpen] = useState(false);
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);
  const pausedByTipsRef = useRef(false);
  const [isPortraitMobile, setIsPortraitMobile] = useState<boolean>(() => shouldShowRotatePrompt());

  useEffect(() => {
    const mountEl = mountRef.current;
    const overlayCanvas = overlayCanvasRef.current;
    if (!mountEl || !overlayCanvas) return;

    const handleMemeToast = (toast: MemeToast) => {
      setMemeToast(toast);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setMemeToast((curr) => (curr && curr.id === toast.id ? null : curr));
      }, 2800);
    };

    const engine = new GameEngine(mountEl, overlayCanvas, miniCanvasRef.current, setHud, handleMemeToast);
    engineRef.current = engine;
    engine.startLoop();

    let orientTimer: ReturnType<typeof setTimeout> | null = null;
    const syncViewport = () => {
      engine.resize();
      setIsPortraitMobile(shouldShowRotatePrompt());
    };
    const onResize = () => syncViewport();
    const onOrientationChange = () => {
      syncViewport();
      if (orientTimer) clearTimeout(orientTimer);
      orientTimer = setTimeout(syncViewport, 200);
    };
    const onPointerMove = (e: PointerEvent) =>
      engine.setPointerPosition(e.clientX, e.clientY, e.pointerType);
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
      else if (lower === 'h') engine.triggerLeftHeroDrop();
      else if (lower === 'g') engine.togglePlayerHeroMode();
      else if (lower === 'q') engine.triggerLeftUltimate();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      engine.setKey(e.code, false);
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onOrientationChange);
    window.visualViewport?.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    syncViewport();

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (orientTimer) clearTimeout(orientTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onOrientationChange);
      window.visualViewport?.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setMinimapCanvas(miniCanvasRef.current);
  }, [hud.phase]);

  const handleCanvasPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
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

  const handleTriggerHeroDrop = useCallback(() => {
    engineRef.current?.triggerLeftHeroDrop();
  }, []);

  const handleSetHeroMode = useCallback((mode: HeroMode) => {
    engineRef.current?.setPlayerHeroMode(mode);
  }, []);

  const handleUpgradeHero = useCallback(() => {
    engineRef.current?.upgradePlayerHero();
  }, []);

  const handleSetCameraPreset = useCallback((preset: CameraPreset) => {
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleEquipBanner = useCallback((id: BannerId) => {
    engineRef.current?.equipBanner(id);
  }, []);

  const handleEquipPalette = useCallback((id: PaletteId) => {
    engineRef.current?.equipPalette(id);
  }, []);

  const handleClipsChanged = useCallback(() => {
    engineRef.current?.reloadCustomAudio();
  }, []);

  const handlePreviewBlob = useCallback((blob: Blob) => {
    engineRef.current?.playCustomPreview(blob);
  }, []);

  const handleSetSpeed = useCallback((speed: GameSpeed) => {
    engineRef.current?.setGameSpeed(speed);
  }, []);

  const handleSelectDifficulty = useCallback((diff: Difficulty) => {
    engineRef.current?.setDifficulty(diff);
  }, []);

  const handleSelectMode = useCallback((mode: GameMode) => {
    engineRef.current?.setGameMode(mode);
  }, []);

  const handleOpenTips = useCallback(() => {
    if (hud.phase === 'PLAYING') {
      pausedByTipsRef.current = true;
      engineRef.current?.setPaused(true);
    } else {
      pausedByTipsRef.current = false;
    }
    setTipsOpen(true);
  }, [hud.phase]);

  const handleCloseTips = useCallback(() => {
    try {
      localStorage.setItem(TIPS_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors (private browsing/quota).
    }
    setTipsOpen(false);
    if (pausedByTipsRef.current) {
      pausedByTipsRef.current = false;
      engineRef.current?.setPaused(false);
    }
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

  const handleRequestLandscape = useCallback(() => {
    void tryLockLandscape();
  }, []);

  const handleStartOrRestart = useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      ((window.matchMedia?.('(pointer: coarse)').matches ?? false) || navigator.maxTouchPoints > 0)
    ) {
      void tryLockLandscape();
    }
    engineRef.current?.startNewGame();
    let seenTips = false;
    try {
      seenTips = localStorage.getItem(TIPS_STORAGE_KEY) === '1';
    } catch {
      seenTips = true;
    }
    if (!seenTips) {
      pausedByTipsRef.current = true;
      engineRef.current?.setPaused(true);
      setTipsOpen(true);
    }
  }, []);

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#0b0a14]">
      <div
        ref={mountRef}
        onPointerDown={handleCanvasPointerDown}
        className="h-full w-full cursor-crosshair touch-none active:cursor-grabbing"
      />
      <canvas
        ref={overlayCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full"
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
        onTriggerHeroDrop={handleTriggerHeroDrop}
        onSetHeroMode={handleSetHeroMode}
        onUpgradeHero={handleUpgradeHero}
        onSetCameraPreset={handleSetCameraPreset}
        onOpenSoundDrawer={() => setSoundDrawerOpen(true)}
        onOpenTips={handleOpenTips}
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
        onSelectMode={handleSelectMode}
        onStartPlay={handleStartOrRestart}
        onOpenCampaign={() => setCampaignModalOpen(true)}
        onOpenSoundDrawer={() => setSoundDrawerOpen(true)}
      />

      <FirstMatchTips open={tipsOpen} onClose={handleCloseTips} />

      <SoundDrawerModal
        open={soundDrawerOpen}
        onClose={() => setSoundDrawerOpen(false)}
        onClipsChanged={handleClipsChanged}
        onPreviewBlob={handlePreviewBlob}
      />

      <CampaignSkinsModal
        open={campaignModalOpen}
        campaign={hud.campaign}
        onClose={() => setCampaignModalOpen(false)}
        onEquipBanner={handleEquipBanner}
        onEquipPalette={handleEquipPalette}
      />

      <RotatePromptOverlay
        visible={isPortraitMobile}
        onRequestLandscape={handleRequestLandscape}
      />

      <OfflineIndicator />
    </main>
  );
}
