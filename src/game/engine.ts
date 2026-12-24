import { AudioEngine } from './audio';
import {
  AGES,
  ARMORED_RATH_DEF,
  BASE_WIDTH,
  COLLAPSE_DURATION,
  DIFFICULTY_SETTINGS,
  getHeroModeStats,
  getHeroUpgradeCost,
  getRepairCost,
  getStarStatMultiplier,
  getUnitUpgradeCost,
  HERO_ACTIVE_DURATION,
  HERO_AURA_RADIUS,
  HERO_DROP_COOLDOWN,
  KEJRIWAL_BASE_STATS,
  LEFT_BASE_X,
  MEDIA_MECH_DEF,
  MEME_LINES,
  MODI_HERO_DEF,
  pickLine,
  POLLING_BOOTH_RADIUS,
  POLLING_BOOTH_X,
  RAHUL_HERO_DEF,
  RIGHT_BASE_X,
  SLOT_UNLOCK_COSTS,
  WORLD_WIDTH,
} from './config';
import {
  createSceneryProps,
  getTurretCoords,
  renderMinimap,
} from './renderer';
import { Battlefield3D } from './scene3d/Battlefield3D';
import {
  ELECTION_EVENTS,
  getTotalWins,
  getUnitRole,
  loadCampaignProgress,
  recordCampaignDefeat,
  recordCampaignVictory,
  recordEndlessRun,
  saveCampaignProgress,
} from './storage';
import {
  ActiveBossHud,
  BannerId,
  BossType,
  CameraPreset,
  CampaignProgress,
  CharacterId,
  Difficulty,
  FactionState,
  GameMode,
  GameSpeed,
  GameWorldState,
  HeroMode,
  HudSnapshot,
  MemeToast,
  PaletteId,
  ProjectedLabel,
  ProjectileType,
  Side,
  SkyHazardEntity,
  UnitDef,
  UnitEntity,
  UnitRole,
} from './types';

function computeCounterMultiplier(
  attackerRole: UnitRole | 'TURRET',
  defenderRole: UnitRole | 'BASE'
): { mult: number; tag: string | null; tagColor: string } {
  if (attackerRole === 'SIEGE' && defenderRole === 'BASE') {
    return { mult: 1.75, tag: 'SIEGE!', tagColor: '#f59e0b' };
  }
  if (attackerRole === 'MELEE' && defenderRole === 'RANGED') {
    return { mult: 1.5, tag: 'CRIT!', tagColor: '#fde047' };
  }
  if ((attackerRole === 'RANGED' || attackerRole === 'TURRET') && defenderRole === 'TANK') {
    return { mult: 0.5, tag: 'RESIST', tagColor: '#94a3b8' };
  }
  return { mult: 1.0, tag: null, tagColor: '#ffffff' };
}

export class GameEngine {
  private battlefield3D: Battlefield3D;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private miniCanvas: HTMLCanvasElement | null = null;
  private miniCtx: CanvasRenderingContext2D | null = null;

  private audio: AudioEngine;
  private game: GameWorldState;

  private viewW = 1280;
  private viewH = 720;
  private groundY = 620;

  private rafId: number | null = null;
  private lastTime = 0;
  private hudTick = 0;
  private nextUnitId = 1;
  private nextProjectileId = 1;
  private nextHazardId = 1;
  private nextTumbleId = 1;
  private toastId = 1;
  private campaign: CampaignProgress = loadCampaignProgress();
  private dustTick = 0;
  private baseSmokeTick = 0;
  private collapseDebrisTick = 0;

  private keys: Record<string, boolean> = {};
  private mouseX = 640;
  private mouseY = 360;
  private lastPointerType = 'mouse';
  private isDraggingCanvas = false;
  private dragStartX = 0;
  private dragStartCamX = 0;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onMemeToast: (toast: MemeToast) => void;

  constructor(
    mountContainer: HTMLDivElement,
    overlayCanvas: HTMLCanvasElement,
    miniCanvas: HTMLCanvasElement | null,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onMemeToast: (toast: MemeToast) => void
  ) {
    this.battlefield3D = new Battlefield3D(mountContainer);
    this.overlayCanvas = overlayCanvas;
    const oCtx = overlayCanvas.getContext('2d');
    if (!oCtx) throw new Error('Could not acquire 2D overlay canvas context');
    this.overlayCtx = oCtx;

    this.setMinimapCanvas(miniCanvas);
    this.onHudUpdate = onHudUpdate;
    this.onMemeToast = onMemeToast;

    const scenery = createSceneryProps();

    this.audio = new AudioEngine(
      () => this.game.paused || !this.game.running || this.game.over,
      (character, text) => this.handleMemeVisual(character, text)
    );

    this.game = this.createInitialState('normal');
    this.game.weatherParticles = scenery.weather;
    this.resize();
    this.emitHud();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.miniCanvas = canvas;
    this.miniCtx = canvas ? canvas.getContext('2d') : null;
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.battlefield3D.resize(this.viewW, this.viewH);
    this.overlayCanvas.width = Math.floor(this.viewW * dpr);
    this.overlayCanvas.height = Math.floor(this.viewH * dpr);
    this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.groundY = Math.max(370, this.viewH - 96);
    const maxCam = Math.max(0, WORLD_WIDTH - this.viewW);
    this.game.cameraX = Math.max(0, Math.min(maxCam, this.game.cameraX));
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTime = 0;
    const tick = (timestamp: number) => {
      this.loop(timestamp);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.battlefield3D.dispose();
    this.audio.dispose();
  }

  public setKey(code: string, pressed: boolean): void {
    this.keys[code] = pressed;
  }

  public setPointerPosition(x: number, y: number, pointerType = 'mouse'): void {
    this.mouseX = x;
    this.mouseY = y;
    this.lastPointerType = pointerType;
    if (this.isDraggingCanvas) {
      const dx = this.dragStartX - x;
      const maxCam = Math.max(0, WORLD_WIDTH - this.viewW);
      this.game.cameraX = Math.max(0, Math.min(maxCam, this.dragStartCamX + dx));
      if (Math.abs(dx) > 4 && this.game.cameraPreset !== 'manual') {
        this.game.cameraPreset = 'manual';
      }
    }
  }

  public startCanvasDrag(clientX: number): void {
    this.isDraggingCanvas = true;
    this.dragStartX = clientX;
    this.dragStartCamX = this.game.cameraX;
  }

  public endCanvasDrag(): void {
    this.isDraggingCanvas = false;
  }

  public scrubMinimap(normalizedX: number): void {
    const rx = Math.max(0, Math.min(1, normalizedX));
    const maxCam = Math.max(0, WORLD_WIDTH - this.viewW);
    this.game.cameraX = Math.max(0, Math.min(maxCam, rx * WORLD_WIDTH - this.viewW * 0.5));
    this.game.cameraPreset = 'manual';
  }

  private createInitialState(difficulty: Difficulty, gameMode: GameMode = 'campaign'): GameWorldState {
    const existingWeather = this.game?.weatherParticles || createSceneryProps().weather;
    return {
      running: false,
      paused: false,
      collapsing: false,
      collapseSide: null,
      collapseTimer: 0,
      collapseDuration: COLLAPSE_DURATION,
      over: false,
      winner: null,
      difficulty,
      gameMode,
      waveNumber: 0,
      waveTimer: 1.6,
      waveSpawnRemaining: 0,
      waveSpawnTick: 0,
      gameSpeed: 1,
      cameraPreset: 'manual',
      elapsed: 0,
      cameraX: 0,
      screenShake: 0,
      selectedSlot: 0,
      left: {
        side: 'left',
        gold: 185,
        xp: 0,
        age: 0,
        hp: AGES[0].baseMaxHp,
        maxHp: AGES[0].baseMaxHp,
        unitStars: [1, 1, 1, 1],
        heroStar: 1,
        heroMode: 'melee',
        slotsUnlocked: [true, false, false, false],
        turrets: [null, null, null, null],
        queue: [],
        queueTimer: 0,
        ultCooldown: 0,
        ultMaxCooldown: 40,
        heroCooldown: 0,
        heroMaxCooldown: HERO_DROP_COOLDOWN,
        repairCooldown: 0,
        repairMaxCooldown: 15,
        leaderCheer: 0,
        goldDripAccum: 0,
      },
      right: (() => {
        const diffCfg = DIFFICULTY_SETTINGS[difficulty];
        const maxHp = Math.round(AGES[0].baseMaxHp * diffCfg.aiBaseHpMult);
        return {
          side: 'right' as const,
          gold: 185 + diffCfg.aiStartGoldBonus,
          xp: diffCfg.aiStartXpBonus,
          age: 0,
          hp: maxHp,
          maxHp,
          unitStars: [1, 1, 1, 1] as [number, number, number, number],
          heroStar: 1,
          heroMode: 'melee' as HeroMode,
          slotsUnlocked: [true, false, false, false] as [boolean, boolean, boolean, boolean],
          turrets: [null, null, null, null] as [null, null, null, null],
          queue: [],
          queueTimer: 0,
          ultCooldown: Math.round(18 * diffCfg.aiUltCooldownMult),
          ultMaxCooldown: Math.round(46 * diffCfg.aiUltCooldownMult),
          heroCooldown: Math.round(30 * diffCfg.aiHeroCooldownMult),
          heroMaxCooldown: Math.round(58 * diffCfg.aiHeroCooldownMult),
          repairCooldown: 0,
          repairMaxCooldown: difficulty === 'impossible' ? 12 : 18,
          leaderCheer: 0,
          goldDripAccum: 0,
          aiDecisionTimer: 0.8 * diffCfg.aiThinkRate,
          kejriwalTimer: difficulty === 'impossible' ? 10 : 15,
          bossTimer: difficulty === 'impossible' ? 38 : 62,
          bossCount: 0,
        };
      })(),
      booth: {
        x: POLLING_BOOTH_X,
        radius: POLLING_BOOTH_RADIUS,
        owner: null,
        progress: 0,
        contested: false,
        dripTimer: 2.0,
        leftControlSec: 0,
      },
      units: [],
      deathTumbles: [],
      projectiles: [],
      particles: [],
      weatherParticles: existingWeather,
      scorchMarks: [],
      shockwaves: [],
      floatTexts: [],
      ultEffects: [],
      skyHazards: [],
      speechBubbles: [],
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
      damageByUnit: {},
      killsByUnit: {},
      equippedBanner: this.campaign.equippedBanner,
      equippedPalette: this.campaign.equippedPalette,
      activeEvent: null,
      nextEventTimer: 32,
      lastEventId: null,
    };
  }

  /* --- PUBLIC USER ACTIONS --- */

  public setDifficulty(diff: Difficulty): void {
    this.game.difficulty = diff;
    this.emitHud();
  }

  public setGameMode(mode: GameMode): void {
    this.game.gameMode = mode;
    this.emitHud();
  }

  public setGameSpeed(speed: GameSpeed): void {
    this.game.gameSpeed = speed;
    this.emitHud();
  }

  public cycleGameSpeed(): void {
    const next: GameSpeed = this.game.gameSpeed === 1 ? 2 : this.game.gameSpeed === 2 ? 3 : 1;
    this.setGameSpeed(next);
  }

  public startNewGame(difficulty?: Difficulty, mode?: GameMode): void {
    const chosenDiff = difficulty ?? this.game.difficulty;
    const chosenMode = mode ?? this.game.gameMode;
    this.audio.stopActiveVoice();
    this.audio.startMusic();
    this.audio.prewarmVoices();
    this.game = this.createInitialState(chosenDiff, chosenMode);
    this.game.running = true;
    this.emitHud();
    setTimeout(() => {
      if (this.game.running && !this.game.over) {
        this.audio.speakMeme('modi', pickLine(MEME_LINES.modi.start), true);
      }
    }, 350);
  }

  public setPaused(paused: boolean): void {
    if (!this.game.running || this.game.over) return;
    this.game.paused = paused;
    this.emitHud();
  }

  public togglePause(): void {
    if (!this.game.running || this.game.over) return;
    this.game.paused = !this.game.paused;
    this.emitHud();
  }

  public toggleMusic(): void {
    this.audio.init();
    this.audio.musicMuted = !this.audio.musicMuted;
    if (!this.audio.musicMuted) {
      this.audio.startMusic();
    }
    this.emitHud();
  }

  public toggleVoice(): void {
    this.audio.voiceMuted = !this.audio.voiceMuted;
    if (this.audio.voiceMuted) {
      this.audio.stopActiveVoice();
    }
    this.emitHud();
  }

  public toggleSfx(): void {
    this.audio.init();
    this.audio.sfxMuted = !this.audio.sfxMuted;
    this.emitHud();
  }

  public selectSlot(slot: number): void {
    this.game.selectedSlot = Math.max(0, Math.min(3, slot));
    this.emitHud();
  }

  public setCameraPreset(preset: CameraPreset): void {
    this.game.cameraPreset = preset;
    const maxCam = Math.max(0, WORLD_WIDTH - this.viewW);
    if (preset === 'my_base') {
      this.game.cameraX = 0;
    } else if (preset === 'enemy_base') {
      this.game.cameraX = maxCam;
    } else if (preset === 'frontline') {
      const frontLeft = this.game.units
        .filter((u) => u.side === 'left')
        .reduce((mx, u) => Math.max(mx, u.x), LEFT_BASE_X + 240);
      this.game.cameraX = Math.max(0, Math.min(maxCam, frontLeft - this.viewW * 0.45));
    }
    this.emitHud();
  }

  public equipBanner(bannerId: BannerId): void {
    if (!this.campaign.unlockedBanners.includes(bannerId)) return;
    this.campaign.equippedBanner = bannerId;
    this.game.equippedBanner = bannerId;
    saveCampaignProgress(this.campaign);
    this.emitHud();
  }

  public equipPalette(paletteId: PaletteId): void {
    if (!this.campaign.unlockedPalettes.includes(paletteId)) return;
    this.campaign.equippedPalette = paletteId;
    this.game.equippedPalette = paletteId;
    saveCampaignProgress(this.campaign);
    this.emitHud();
  }

  public reloadCustomAudio(): void {
    void this.audio.reloadCustomClips();
  }

  public playCustomPreview(blob: Blob): void {
    this.audio.previewCustomClip(blob);
  }

  public triggerLeftHeroDrop(): void {
    if (!this.game.running || this.game.paused || this.game.over || this.game.collapsing) return;
    this.audio.init();
    const f = this.game.left;
    if (f.heroCooldown > 0) return;

    f.heroCooldown = f.heroMaxCooldown;
    f.leaderCheer = 2.6;
    const frontX = this.game.units
      .filter((u) => u.side === 'left' && !u.isHero)
      .reduce((mx, u) => Math.max(mx, u.x), LEFT_BASE_X + BASE_WIDTH + 220);
    const dropX = Math.min(RIGHT_BASE_X - 220, frontX + 60);

    const { def: scaledDef, role, duration } = getHeroModeStats(
      MODI_HERO_DEF,
      f.heroMode,
      f.age,
      f.heroStar,
      0.58,
      1
    );
    this.spawnHeroUnit('left', 'modi', scaledDef, f.age, dropX, f.heroMode, f.heroStar, role, duration);
    this.audio.heroDrop();
    this.audio.speakMeme('modi', pickLine(MEME_LINES.modi.heroDrop), true);
    this.game.screenShake = Math.max(this.game.screenShake, 0.55);
    this.emitHud();
  }

  public setPlayerHeroMode(mode: HeroMode): void {
    const f = this.game.left;
    if (f.heroMode === mode) return;
    f.heroMode = mode;

    const activeHero = this.game.units.find((u) => u.side === 'left' && u.isHero && u.hp > 0);
    if (activeHero) {
      const hpRatio = Math.max(0.05, Math.min(1, activeHero.hp / Math.max(1, activeHero.maxHp)));
      const timeRatio = Math.max(
        0.05,
        Math.min(1, (activeHero.heroTimer ?? HERO_ACTIVE_DURATION) / Math.max(0.1, activeHero.heroMaxTimer ?? HERO_ACTIVE_DURATION))
      );
      const { def, role, duration } = getHeroModeStats(
        MODI_HERO_DEF,
        mode,
        activeHero.age,
        activeHero.starLevel,
        0.58,
        1
      );
      activeHero.heroMode = mode;
      activeHero.def = def;
      activeHero.role = role;
      activeHero.maxHp = def.hp;
      activeHero.hp = Math.max(1, Math.round(def.hp * hpRatio));
      activeHero.dmg = def.dmg;
      activeHero.speed = def.speed;
      activeHero.heroMaxTimer = duration;
      activeHero.heroTimer = duration * timeRatio;
      this.spawnBurst(activeHero.x, this.groundY - 40, mode === 'archery' ? '#38bdf8' : '#fbbf24', 12);
      this.addFloatText(
        activeHero.x,
        this.groundY - 125,
        mode === 'archery' ? '🏹 Archery Mode!' : '⚔ Melee Mode!',
        mode === 'archery' ? '#7dd3fc' : '#fde047',
        14
      );
    }
    this.emitHud();
  }

  public togglePlayerHeroMode(): void {
    this.setPlayerHeroMode(this.game.left.heroMode === 'melee' ? 'archery' : 'melee');
  }

  public upgradePlayerHero(): void {
    if (!this.game.running || this.game.paused || this.game.over) return;
    this.audio.init();
    const f = this.game.left;
    const cost = getHeroUpgradeCost(f.heroStar, f.age);
    if (cost === null || f.gold < cost) return;

    f.gold -= cost;
    f.heroStar += 1;
    this.audio.levelUp();

    const activeHero = this.game.units.find((u) => u.side === 'left' && u.isHero && u.hp > 0);
    if (activeHero) {
      const mode = activeHero.heroMode ?? f.heroMode;
      const { def, role, duration } = getHeroModeStats(
        MODI_HERO_DEF,
        mode,
        activeHero.age,
        f.heroStar,
        0.58,
        1
      );
      const hpDelta = Math.max(0, def.hp - activeHero.maxHp);
      const timeDelta = Math.max(0, duration - (activeHero.heroMaxTimer ?? HERO_ACTIVE_DURATION));
      activeHero.starLevel = f.heroStar;
      activeHero.def = def;
      activeHero.role = role;
      activeHero.maxHp = def.hp;
      activeHero.hp = Math.min(def.hp, activeHero.hp + hpDelta);
      activeHero.dmg = def.dmg;
      activeHero.speed = def.speed;
      activeHero.heroMaxTimer = duration;
      activeHero.heroTimer = (activeHero.heroTimer ?? HERO_ACTIVE_DURATION) + timeDelta;
      this.spawnBurst(activeHero.x, this.groundY - 45, '#fde047', 16);
      this.addFloatText(activeHero.x, this.groundY - 135, `Modi Hero ★${f.heroStar}!`, '#fde047', 15);
    } else {
      this.addFloatText(LEFT_BASE_X + 90, this.groundY - 125, `Modi Hero ★${f.heroStar}!`, '#fde047', 15);
    }
    this.emitHud();
  }

  private triggerRightHeroDrop(): void {
    const f = this.game.right;
    if (f.heroCooldown > 0) return;
    f.heroCooldown = f.heroMaxCooldown;
    f.leaderCheer = 2.2;
    const frontX = this.game.units
      .filter((u) => u.side === 'right' && !u.isHero && !u.isBoss)
      .reduce((mn, u) => Math.min(mn, u.x), RIGHT_BASE_X - 220);
    const dropX = Math.max(LEFT_BASE_X + BASE_WIDTH + 220, frontX - 50);
    const diffCfg = DIFFICULTY_SETTINGS[this.game.difficulty];
    const { def: scaledDef, role, duration } = getHeroModeStats(
      RAHUL_HERO_DEF,
      'melee',
      f.age,
      1,
      0.56,
      diffCfg.aiStatMult
    );
    this.spawnHeroUnit('right', 'rahul', scaledDef, f.age, dropX, 'melee', 1, role, duration);
    this.audio.heroDrop();
    this.audio.speakMeme('rahul', pickLine(MEME_LINES.rahul.heroDrop), true);
  }

  private spawnHeroUnit(
    side: Side,
    heroId: CharacterId,
    def: UnitDef,
    ageIdx: number,
    dropX: number,
    heroMode: HeroMode,
    starLevel: number,
    role: 'TANK' | 'RANGED',
    duration: number
  ): void {
    const dir: 1 | -1 = side === 'left' ? 1 : -1;
    const dropLabel =
      side === 'left'
        ? heroMode === 'archery'
          ? '🏹 MODI ARCHER DROP!'
          : '⚡ MODI RALLY DROP!'
        : '🔥 RAHUL RALLY DROP!';
    this.game.units.push({
      id: this.nextUnitId++,
      side,
      dir,
      x: dropX,
      y: this.groundY - 260, // Leaps down from the sky!
      def,
      role,
      age: ageIdx,
      starLevel,
      isSpecial: false,
      isHero: true,
      heroId,
      heroMode,
      heroTimer: duration,
      heroMaxTimer: duration,
      auraRadius: HERO_AURA_RADIUS,
      hp: def.hp,
      maxHp: def.hp,
      dmg: def.dmg,
      speed: def.speed,
      atkCooldown: 0.25,
      walkPhase: 0,
      isWalking: true,
      attackAnim: 0,
      hitFlash: 0,
      blinkTimer: 2,
    });
    this.addShockwave(dropX, this.groundY - 10, side === 'left' ? '#fbbf24' : '#2dd4bf', 180);
    this.spawnBurst(dropX, this.groundY - 18, side === 'left' ? '#fbbf24' : '#2dd4bf', 20);
    this.addFloatText(
      dropX,
      this.groundY - 135,
      dropLabel,
      side === 'left' ? '#fde047' : '#2dd4bf',
      16
    );
  }

  public queuePlayerUnit(classIdx: number): void {
    if (!this.game.running || this.game.paused || this.game.over) return;
    this.audio.init();
    const faction = this.game.left;
    const unitDef = AGES[faction.age].leftUnits[classIdx];
    if (!unitDef || faction.queue.length >= 5 || faction.gold < unitDef.cost) return;
    faction.gold -= unitDef.cost;
    faction.queue.push({
      slotIdx: classIdx,
      def: unitDef,
      age: faction.age,
      starLevel: faction.unitStars[classIdx],
    });
    if (faction.queue.length === 1) faction.queueTimer = unitDef.trainTime;
    this.audio.build();
    this.emitHud();
  }

  public upgradePlayerUnitStar(classIdx: number): void {
    if (!this.game.running || this.game.paused || this.game.over) return;
    this.audio.init();
    const f = this.game.left;
    const currentStar = f.unitStars[classIdx];
    const unitDef = AGES[f.age].leftUnits[classIdx];
    const cost = getUnitUpgradeCost(unitDef, currentStar);
    if (cost === null || f.gold < cost) return;

    f.gold -= cost;
    f.unitStars[classIdx] = currentStar + 1;
    this.audio.levelUp();
    this.addFloatText(
      LEFT_BASE_X + 90,
      this.groundY - 125,
      `${unitDef.name} ★${f.unitStars[classIdx]}!`,
      '#fde047',
      15
    );
    this.emitHud();
  }

  public repairPlayerBase(): void {
    if (!this.game.running || this.game.paused || this.game.over) return;
    this.audio.init();
    const f = this.game.left;
    const cost = getRepairCost(f.age);
    if (f.repairCooldown > 0 || f.hp >= f.maxHp || f.gold < cost) return;

    f.gold -= cost;
    const healAmt = Math.round(f.maxHp * 0.22);
    f.hp = Math.min(f.maxHp, f.hp + healAmt);
    f.repairCooldown = f.repairMaxCooldown;
    this.audio.build();
    this.spawnBurst(LEFT_BASE_X + BASE_WIDTH / 2, this.groundY - 70, '#10b981', 16);
    this.addFloatText(LEFT_BASE_X + 80, this.groundY - 120, `+${healAmt} HP`, '#34d399', 15);
    this.emitHud();
  }

  public evolvePlayerAge(): void {
    if (!this.game.running || this.game.paused || this.game.over) return;
    this.audio.init();
    const f = this.game.left;
    const curAge = AGES[f.age];
    if (f.age >= AGES.length - 1 || curAge.xpCost === null || f.xp < curAge.xpCost) return;

    f.xp -= curAge.xpCost;
    f.age += 1;
    const newAge = AGES[f.age];
    const hpGain = newAge.baseMaxHp - f.maxHp;
    f.maxHp = newAge.baseMaxHp;
    f.hp = Math.min(f.maxHp, f.hp + hpGain + 200);
    f.leaderCheer = 2.4;
    this.game.stats.highestAge = Math.max(this.game.stats.highestAge, f.age + 1);

    this.audio.levelUp();
    if (!this.audio.playCustomClip('evolve')) {
      this.audio.speakMeme('modi', pickLine(MEME_LINES.modi.evolve), true);
    } else {
      this.handleMemeVisual('modi', pickLine(MEME_LINES.modi.evolve));
    }
    this.spawnBurst(LEFT_BASE_X + BASE_WIDTH / 2, this.groundY - 90, newAge.ultColor, 32);
    this.addShockwave(LEFT_BASE_X + BASE_WIDTH / 2, this.groundY - 60, newAge.ultColor, 150);
    this.addFloatText(
      LEFT_BASE_X + 75,
      this.groundY - 150,
      `ERA ${f.age + 1}: ${newAge.name}!`,
      '#fde047',
      18
    );
    this.emitHud();
  }

  public handleTurretPrimaryAction(): void {
    if (!this.game.running || this.game.paused || this.game.over) return;
    this.audio.init();
    const f = this.game.left;
    const slot = this.game.selectedSlot;

    if (!f.slotsUnlocked[slot]) {
      const unlockCost = SLOT_UNLOCK_COSTS[slot];
      if (f.gold >= unlockCost) {
        f.gold -= unlockCost;
        f.slotsUnlocked[slot] = true;
        this.audio.build();
        this.addFloatText(LEFT_BASE_X + 80, this.groundY - 120, `Slot T${slot + 1} Unlocked!`, '#c084fc', 14);
      }
      this.emitHud();
      return;
    }

    const tDef = AGES[f.age].turret;
    const existing = f.turrets[slot];

    if (!existing && f.gold >= tDef.cost) {
      f.gold -= tDef.cost;
      f.turrets[slot] = { ...tDef, age: f.age, cooldown: 0, angle: 0, recoil: 0 };
      this.audio.build();
      this.audio.speakMeme('modi', pickLine(MEME_LINES.modi.turret), false);
      const pos = getTurretCoords('left', slot, this.groundY);
      this.spawnBurst(pos.x, pos.y, tDef.color, 12);
    } else if (existing && existing.age < f.age) {
      const upCost = Math.max(50, tDef.cost - Math.round(existing.cost * 0.65));
      if (f.gold >= upCost) {
        f.gold -= upCost;
        f.turrets[slot] = { ...tDef, age: f.age, cooldown: 0, angle: existing.angle, recoil: 0 };
        this.audio.levelUp();
        const pos = getTurretCoords('left', slot, this.groundY);
        this.spawnBurst(pos.x, pos.y, tDef.color, 16);
        this.addFloatText(pos.x, pos.y - 24, 'Upgraded!', '#38bdf8', 13);
      }
    }
    this.emitHud();
  }

  public handleTurretSell(): void {
    if (!this.game.running || this.game.paused || this.game.over) return;
    this.audio.init();
    const f = this.game.left;
    const slot = this.game.selectedSlot;
    const turret = f.turrets[slot];
    if (!turret) return;
    const refund = Math.round(turret.cost * 0.7);
    f.gold += refund;
    f.turrets[slot] = null;
    this.audio.coin();
    const pos = getTurretCoords('left', slot, this.groundY);
    this.addFloatText(pos.x, pos.y - 20, `+${refund}g`, '#fbbf24', 14);
    this.emitHud();
  }

  private spawnSkyHazardWave(side: Side, ageIdx: number, baseDmg: number): void {
    const ageData = AGES[ageIdx];
    const enemySide: Side = side === 'left' ? 'right' : 'left';
    const enemies = this.game.units.filter((u) => u.side === enemySide && u.hp > 0);
    const waveCount = Math.min(12, 6 + Math.floor(ageIdx * 0.8));

    this.game.ultEffects.push({
      side,
      ultType: ageData.ultType,
      age: ageIdx,
      color: ageData.ultColor,
      timer: ageData.ultType === 'lightning' ? 4.6 : 4.2,
      duration: ageData.ultType === 'lightning' ? 4.6 : 4.2,
    });

    for (let i = 0; i < waveCount; i++) {
      let targetX: number;
      if (enemies.length > 0 && i < enemies.length * 2) {
        const pick = enemies[i % enemies.length];
        targetX = pick.x + (Math.random() - 0.5) * 90;
      } else {
        targetX =
          LEFT_BASE_X +
          BASE_WIDTH +
          160 +
          Math.random() * (RIGHT_BASE_X - LEFT_BASE_X - BASE_WIDTH - 240);
      }

      const startX =
        ageData.ultType === 'lightning' ||
        ageData.ultType === 'drone_lasers' ||
        ageData.ultType === 'orbital_railgun'
          ? targetX
          : targetX + (side === 'left' ? -240 : 240) + (Math.random() - 0.5) * 80;

      const hazard: SkyHazardEntity = {
        id: this.nextHazardId++,
        side,
        ultType: ageData.ultType,
        age: ageIdx,
        startX,
        targetX,
        targetZ: (Math.random() - 0.5) * 2.2,
        startY: ageData.ultType === 'volcano' ? 24 : 21 + Math.random() * 5,
        delay: ageData.ultType === 'lightning' ? i * 0.24 : i * 0.2,
        duration:
          ageData.ultType === 'lightning'
            ? 1.18
            : ageData.ultType === 'drone_lasers' || ageData.ultType === 'alien_invasion'
              ? 1.48
              : 1.24 + Math.random() * 0.16,
        elapsed: 0,
        dmg: baseDmg,
        radius: 135 + ageIdx * 14,
        color: ageData.ultColor,
        impacted: false,
      };
      this.game.skyHazards.push(hazard);
    }
  }

  public triggerLeftUltimate(): void {
    if (!this.game.running || this.game.paused || this.game.over) return;
    this.audio.init();
    const f = this.game.left;
    if (f.ultCooldown > 0) return;

    const ageData = AGES[f.age];
    f.ultCooldown = f.ultMaxCooldown;
    f.leaderCheer = 2.6;
    this.game.screenShake = 0.65;
    this.audio.ultimate();
    if (!this.audio.playCustomClip('ultimate')) {
      this.audio.speakMeme('modi', pickLine(MEME_LINES.modi.ult), true);
    } else {
      this.handleMemeVisual('modi', pickLine(MEME_LINES.modi.ult));
    }

    const baseDmg = 145 + f.age * 125;
    this.spawnSkyHazardWave('left', f.age, baseDmg);

    this.addFloatText(
      this.game.cameraX + this.viewW / 2,
      175,
      `⚡ ${ageData.ultName.toUpperCase()}! ⚡`,
      ageData.ultColor,
      24
    );
    this.emitHud();
  }

  /* --- INTERNAL SIMULATION --- */

  private handleMemeVisual(character: CharacterId, text: string): void {
    this.onMemeToast({ id: this.toastId++, character, text });

    const borderCol =
      character === 'modi' ? '#f59e0b' : character === 'rahul' ? '#14b8a6' : '#38bdf8';

    let bx = WORLD_WIDTH / 2;
    let by = this.groundY - 190;
    if (character === 'modi') {
      bx = LEFT_BASE_X + 60;
      by = this.groundY - (138 + this.game.left.age * 10) - 96;
      this.game.left.leaderCheer = Math.max(this.game.left.leaderCheer, 1.8);
    } else if (character === 'rahul') {
      bx = RIGHT_BASE_X + BASE_WIDTH - 60;
      by = this.groundY - (138 + this.game.right.age * 10) - 96;
      this.game.right.leaderCheer = Math.max(this.game.right.leaderCheer, 1.8);
    } else {
      const kej = this.game.units.find((u) => u.isSpecial);
      if (kej) {
        bx = kej.x;
        by = this.groundY - 96;
      } else {
        bx = RIGHT_BASE_X - 30;
        by = this.groundY - 105;
      }
    }
    this.game.speechBubbles.push({ x: bx, y: by, text, color: borderCol, life: 2.7, maxLife: 2.7 });
  }

  private triggerRightUltimate(): void {
    const f = this.game.right;
    if (f.ultCooldown > 0) return;
    f.ultCooldown = f.ultMaxCooldown;
    f.leaderCheer = 2.6;
    this.game.screenShake = 0.55;
    this.audio.ultimate();
    this.audio.speakMeme('rahul', pickLine(MEME_LINES.rahul.ult), true);

    const baseDmg = 120 + f.age * 100;
    this.spawnSkyHazardWave('right', f.age, baseDmg);

    this.addFloatText(
      this.game.cameraX + this.viewW / 2,
      175,
      `🌊 ${AGES[f.age].ultName.toUpperCase()}! 🌊`,
      '#2dd4bf',
      24
    );
  }

  private spawnUnitOnField(
    side: Side,
    def: UnitDef,
    ageIdx: number,
    starLevel = 1,
    isSpecial = false,
    bossType?: BossType
  ): void {
    const startX = side === 'left' ? LEFT_BASE_X + BASE_WIDTH + 10 : RIGHT_BASE_X - 10;
    const dir: 1 | -1 = side === 'left' ? 1 : -1;
    const mult = getStarStatMultiplier(starLevel);
    const aiStatMult =
      side === 'right' && !bossType && !isSpecial
        ? DIFFICULTY_SETTINGS[this.game.difficulty].aiStatMult
        : 1.0;
    const maxHp = Math.round(def.hp * mult.hp * aiStatMult);
    const dmg = Math.round(def.dmg * mult.dmg * aiStatMult);
    const speed = Math.round(def.speed * mult.speed);

    this.game.units.push({
      id: this.nextUnitId++,
      side,
      dir,
      x: startX,
      y: this.groundY,
      def,
      role: bossType === 'rath' ? 'SIEGE' : bossType === 'media_mech' ? 'RANGED' : getUnitRole(def.class),
      age: ageIdx,
      starLevel,
      isSpecial,
      isBoss: Boolean(bossType),
      bossType,
      hp: maxHp,
      maxHp,
      dmg,
      speed,
      atkCooldown: 0,
      walkPhase: Math.random() * Math.PI * 2,
      isWalking: true,
      attackAnim: 0,
      hitFlash: 0,
      blinkTimer: 2 + Math.random() * 3,
    });
    if (side === 'left') this.game.stats.unitsSpawned++;
  }

  private spawnKejriwal(): void {
    const rAge = this.game.right.age;
    const diffCfg = DIFFICULTY_SETTINGS[this.game.difficulty];
    const scale = (1 + rAge * 0.7) * diffCfg.aiStatMult;
    const scaledDef: UnitDef = {
      ...KEJRIWAL_BASE_STATS,
      hp: Math.round(KEJRIWAL_BASE_STATS.hp * scale),
      dmg: Math.round(KEJRIWAL_BASE_STATS.dmg * scale),
    };
    this.spawnUnitOnField('right', scaledDef, rAge, this.game.difficulty === 'impossible' ? 2 : 1, true);
    // Double Kejriwal raid on Impossible after Era 2!
    if (this.game.difficulty === 'impossible' && rAge >= 2) {
      this.spawnUnitOnField('right', scaledDef, rAge, 2, true);
    }
    // Play custom Kejriwal clip only if the user explicitly uploaded one (no made-up quotes)
    this.audio.playCustomClip('kejriwal');
  }

  private spawnMiniBoss(): void {
    const ai = this.game.right;
    const bossCount = ai.bossCount ?? 0;
    const bossType: BossType = bossCount % 2 === 0 ? 'rath' : 'media_mech';
    ai.bossCount = bossCount + 1;

    const baseDef = bossType === 'rath' ? ARMORED_RATH_DEF : MEDIA_MECH_DEF;
    const diffCfg = DIFFICULTY_SETTINGS[this.game.difficulty];
    const scale = (1 + ai.age * 0.65 + bossCount * 0.3) * diffCfg.aiStatMult;
    const scaledDef: UnitDef = {
      ...baseDef,
      hp: Math.round(baseDef.hp * scale),
      dmg: Math.round(baseDef.dmg * scale),
    };

    this.spawnUnitOnField('right', scaledDef, ai.age, 2, false, bossType);
    this.audio.bossHorn();
    this.game.screenShake = Math.max(this.game.screenShake, 0.5);
    this.addFloatText(
      RIGHT_BASE_X - 100,
      this.groundY - 170,
      `⚠ ${baseDef.name.toUpperCase()}!`,
      '#fb7185',
      18
    );
    this.onMemeToast({
      id: this.toastId++,
      character: 'rahul',
      text: `Boss Alert: ${baseDef.name} deployed!`,
    });
  }

  private updateAI(dt: number): void {
    const ai = this.game.right;
    const diffCfg = DIFFICULTY_SETTINGS[this.game.difficulty];

    ai.kejriwalTimer = (ai.kejriwalTimer ?? 15) - dt;
    if (ai.kejriwalTimer <= 0) {
      this.spawnKejriwal();
      ai.kejriwalTimer = Math.max(10, 26 - ai.age * 1.6 + diffCfg.kejriwalIntervalBonus);
    }

    // Escalating Mini-Boss Raids
    ai.bossTimer = (ai.bossTimer ?? 62) - dt;
    if (ai.bossTimer <= 0) {
      const hasBoss = this.game.units.some((u) => u.isBoss);
      if (!hasBoss || this.game.difficulty === 'impossible') {
        this.spawnMiniBoss();
        ai.bossTimer = Math.max(32, 74 - ai.age * 3 + diffCfg.bossIntervalBonus);
      } else {
        ai.bossTimer = 10;
      }
    }

    // Periodic AI Rahul Hero Drop
    if (ai.heroCooldown <= 0) {
      const leftCount = this.game.units.filter((u) => u.side === 'left').length;
      if (leftCount >= (this.game.difficulty === 'impossible' ? 1 : 3)) this.triggerRightHeroDrop();
    }

    if (ai.ultCooldown <= 0) {
      const leftCount = this.game.units.filter((u) => u.side === 'left').length;
      if (leftCount >= (this.game.difficulty === 'impossible' ? 2 : 3)) this.triggerRightUltimate();
    }

    ai.aiDecisionTimer = (ai.aiDecisionTimer ?? 1.2) - dt;
    if (ai.aiDecisionTimer > 0) return;
    ai.aiDecisionTimer = (0.85 + Math.random() * 0.55) * diffCfg.aiThinkRate;

    // AI Evolve (scales base max HP cleanly by aiBaseHpMult!)
    if (ai.age < AGES.length - 1) {
      const curAge = AGES[ai.age];
      if (curAge.xpCost !== null && ai.xp >= curAge.xpCost) {
        ai.xp -= curAge.xpCost;
        ai.age += 1;
        const newAge = AGES[ai.age];
        const newMaxHp = Math.round(newAge.baseMaxHp * diffCfg.aiBaseHpMult);
        const hpGain = newMaxHp - ai.maxHp;
        ai.maxHp = newMaxHp;
        ai.hp = Math.min(ai.maxHp, ai.hp + hpGain + (this.game.difficulty === 'impossible' ? 320 : 150));
        ai.leaderCheer = 2.4;
        this.audio.speakMeme('rahul', pickLine(MEME_LINES.rahul.evolve), true);
        this.spawnBurst(RIGHT_BASE_X + BASE_WIDTH / 2, this.groundY - 90, '#2dd4bf', 24);
        this.addFloatText(
          RIGHT_BASE_X + 40,
          this.groundY - 150,
          `Rahul Base: ${newAge.name}!`,
          '#2dd4bf',
          16
        );
        return;
      }
    }

    // AI Repair
    const repThresh = this.game.difficulty === 'impossible' ? 0.72 : 0.55;
    if (ai.repairCooldown <= 0 && ai.hp < ai.maxHp * repThresh) {
      const repCost = getRepairCost(ai.age);
      if (ai.gold >= repCost + (this.game.difficulty === 'impossible' ? 0 : 100)) {
        ai.gold -= repCost;
        ai.hp = Math.min(ai.maxHp, ai.hp + Math.round(ai.maxHp * 0.24));
        ai.repairCooldown = ai.repairMaxCooldown;
        this.spawnBurst(RIGHT_BASE_X + BASE_WIDTH / 2, this.groundY - 70, '#2dd4bf', 12);
      }
    }

    // AI Turrets (4 slots)
    const curTurret = AGES[ai.age].turret;
    const goldReserve = this.game.difficulty === 'impossible' ? 0 : 80;
    for (let s = 0; s < 4; s++) {
      if (
        !ai.slotsUnlocked[s] &&
        ai.gold >= SLOT_UNLOCK_COSTS[s] + goldReserve &&
        (this.game.difficulty === 'impossible' || ai.age >= s)
      ) {
        ai.gold -= SLOT_UNLOCK_COSTS[s];
        ai.slotsUnlocked[s] = true;
        return;
      }
      if (ai.slotsUnlocked[s] && !ai.turrets[s] && ai.gold >= curTurret.cost + goldReserve) {
        ai.gold -= curTurret.cost;
        ai.turrets[s] = { ...curTurret, age: ai.age, cooldown: 0, angle: Math.PI, recoil: 0 };
        return;
      }
      if (
        ai.slotsUnlocked[s] &&
        ai.turrets[s] &&
        ai.turrets[s]!.age < ai.age &&
        ai.gold >= curTurret.cost + (this.game.difficulty === 'impossible' ? 40 : 300)
      ) {
        ai.gold += Math.round(ai.turrets[s]!.cost * 0.7);
        ai.gold -= curTurret.cost;
        ai.turrets[s] = { ...curTurret, age: ai.age, cooldown: 0, angle: Math.PI, recoil: 0 };
        return;
      }
    }

    // AI Star Upgrades (much more aggressive on Hard/Impossible!)
    for (let slot = 0; slot < 4; slot++) {
      const star = ai.unitStars[slot];
      const uDef = AGES[ai.age].rightUnits[slot];
      const upCost = getUnitUpgradeCost(uDef, star);
      const buffer = this.game.difficulty === 'impossible' ? 30 : 220;
      if (upCost !== null && ai.gold >= upCost + buffer && Math.random() < diffCfg.aiUpgradeChance) {
        ai.gold -= upCost;
        ai.unitStars[slot] = star + 1;
        return;
      }
    }

    // AI Troop Recruitment (smart counter-spawning on Hard/Impossible!)
    if (ai.queue.length < diffCfg.aiMaxQueue) {
      const roster = AGES[ai.age].rightUnits;
      const leftUnits = this.game.units.filter((u) => u.side === 'left');
      const leftNearBase = leftUnits.some((u) => u.x > RIGHT_BASE_X - 420);
      const leftRangedCount = leftUnits.filter((u) => u.role === 'RANGED').length;
      const leftMeleeCount = leftUnits.filter((u) => u.role === 'MELEE').length;
      const roll = Math.random();
      let pickIdx = 0;

      if (this.game.difficulty === 'impossible' && leftRangedCount >= 2 && ai.gold >= roster[0].cost) {
        pickIdx = roll < 0.65 ? 0 : 2; // Rush melee/tank into ranged squads!
      } else if (this.game.difficulty === 'impossible' && leftMeleeCount >= 3 && ai.gold >= roster[2].cost) {
        pickIdx = roll < 0.55 ? 2 : 3; // Counter swarms with Tank & Siege!
      } else if (leftNearBase && ai.gold >= roster[0].cost) {
        pickIdx = roll < 0.5 ? 0 : 1;
      } else if (ai.gold >= roster[3].cost && roll > 0.72) pickIdx = 3;
      else if (ai.gold >= roster[2].cost && roll > 0.45) pickIdx = 2;
      else if (ai.gold >= roster[1].cost && roll > 0.24) pickIdx = 1;

      const chosen = roster[pickIdx];
      if (ai.gold >= chosen.cost) {
        ai.gold -= chosen.cost;
        ai.queue.push({
          slotIdx: pickIdx,
          def: chosen,
          age: ai.age,
          starLevel: ai.unitStars[pickIdx],
        });
        if (ai.queue.length === 1) ai.queueTimer = chosen.trainTime;
        if (pickIdx >= 2 && Math.random() < 0.4) {
          this.audio.speakMeme('rahul', pickLine(MEME_LINES.rahul.heavy), false);
        }
      }
    }
  }

  private updateFactionEconomyAndQueue(faction: FactionState, dt: number): void {
    const activeEvtId = this.game.activeEvent?.id ?? null;
    const diffMult =
      faction.side === 'right' ? DIFFICULTY_SETTINGS[this.game.difficulty].aiResourceMult : 1.0;
    const freebieBonus = activeEvtId === 'freebie' ? 12 : 0;
    const drip = AGES[faction.age].goldDrip * diffMult + freebieBonus;
    faction.goldDripAccum += drip * dt;
    if (faction.goldDripAccum >= 1) {
      const whole = Math.floor(faction.goldDripAccum);
      faction.gold += whole;
      faction.goldDripAccum -= whole;
      if (faction.side === 'left') this.game.stats.goldEarned += whole;
    }

    const cdMult = activeEvtId === 'rally' ? 1.35 : 1.0;
    if (faction.ultCooldown > 0) faction.ultCooldown = Math.max(0, faction.ultCooldown - dt * cdMult);
    if (faction.heroCooldown > 0) faction.heroCooldown = Math.max(0, faction.heroCooldown - dt * cdMult);
    if (faction.repairCooldown > 0) faction.repairCooldown = Math.max(0, faction.repairCooldown - dt);
    if (faction.leaderCheer > 0) faction.leaderCheer = Math.max(0, faction.leaderCheer - dt);

    const trainMult = activeEvtId === 'exit_poll' ? 1.3 : 1.0;
    if (faction.queue.length > 0) {
      faction.queueTimer -= dt * trainMult;
      if (faction.queueTimer <= 0) {
        const spawnX = faction.side === 'left' ? LEFT_BASE_X + BASE_WIDTH + 10 : RIGHT_BASE_X - 10;
        const blocked = this.game.units.some(
          (u) => u.side === faction.side && Math.abs(u.x - spawnX) < 30
        );
        if (!blocked) {
          const item = faction.queue.shift()!;
          this.spawnUnitOnField(faction.side, item.def, item.age, item.starLevel);
          if (faction.queue.length > 0) faction.queueTimer = faction.queue[0].def.trainTime;
        } else {
          faction.queueTimer = 0.05;
        }
      }
    }

    const turretRateMult = activeEvtId === 'power_cut' ? 0.75 : 1.0;
    const enemySide: Side = faction.side === 'left' ? 'right' : 'left';
    for (let s = 0; s < 4; s++) {
      const t = faction.turrets[s];
      if (!t) continue;
      if (t.cooldown > 0) t.cooldown -= dt * turretRateMult;
      if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 5);

      const pos = getTurretCoords(faction.side, s, this.groundY);
      let target: UnitEntity | null = null;
      let bestDist = t.range;
      for (const u of this.game.units) {
        if (u.side !== enemySide || u.hp <= 0) continue;
        const dist = Math.hypot(u.x - pos.x, this.groundY - 28 - pos.y);
        if (dist <= bestDist) {
          bestDist = dist;
          target = u;
        }
      }

      if (target) {
        t.angle = Math.atan2(this.groundY - 28 - pos.y, target.x - pos.x);
        if (t.cooldown <= 0) {
          t.cooldown = 1 / t.rate;
          t.recoil = 1;
          this.fireProjectile(
            faction.side,
            'TURRET',
            t.name,
            pos.x,
            pos.y,
            target.x,
            this.groundY - 28,
            t.dmg,
            t.projType,
            t.color,
            t.arc ? 420 : 540,
            Boolean(t.arc),
            t.splash ?? 0,
            1.0
          );
          if (t.projType === 'laser' || t.projType === 'plasma' || t.projType === 'antimatter') {
            this.audio.laser();
          } else {
            this.audio.shoot();
          }
        }
      }
    }
  }

  private fireProjectile(
    side: Side,
    sourceRole: UnitRole | 'TURRET',
    sourceUnitName: string,
    x: number,
    y: number,
    tx: number,
    ty: number,
    dmg: number,
    type: ProjectileType,
    color: string,
    speed = 420,
    arc = false,
    splash = 0,
    baseBonus = 1.0
  ): void {
    const dx = tx - x;
    const dy = ty - y;
    const dist = Math.max(20, Math.abs(dx));

    let vx: number;
    let vy: number;
    let gravity = 0;

    if (arc) {
      gravity = 560;
      const flightTime = Math.max(0.45, Math.min(1.25, dist / speed));
      vx = dx / flightTime;
      vy = (dy - 0.5 * gravity * flightTime * flightTime) / flightTime;
    } else {
      const len = Math.max(1, Math.hypot(dx, dy));
      vx = (dx / len) * speed;
      vy = (dy / len) * speed;
    }

    this.game.projectiles.push({
      id: this.nextProjectileId++,
      side,
      sourceRole,
      sourceUnitName,
      x,
      y,
      vx,
      vy,
      gravity,
      dmg,
      splash,
      baseBonus,
      type,
      color,
      life: 2.2,
      trail: [],
    });
  }

  private damageUnit(
    u: UnitEntity,
    dmg: number,
    color = '#ffffff',
    attackerName?: string,
    fromUlt = false,
    callout?: string
  ): void {
    u.hp -= dmg;
    u.hitFlash = 0.16;

    if (u.side === 'right' && attackerName) {
      this.game.damageByUnit[attackerName] = (this.game.damageByUnit[attackerName] ?? 0) + dmg;
    }

    // Directional hit sparks opposite to attacker direction
    const sparkDir = u.side === 'left' ? -1 : 1;
    for (let i = 0; i < 3; i++) {
      this.game.particles.push({
        x: u.x,
        y: this.groundY - 28 * u.def.size,
        vx: sparkDir * (60 + Math.random() * 110),
        vy: -40 - Math.random() * 90,
        color: callout === 'CRIT!' ? '#fde047' : color,
        size: 1.8 + Math.random() * 2,
        life: 0.22 + Math.random() * 0.16,
        maxLife: 0.38,
      });
    }

    const labelText = callout ? `${callout} -${Math.round(dmg)}` : `-${Math.round(dmg)}`;
    this.addFloatText(
      u.x,
      this.groundY - 62 * u.def.size,
      labelText,
      color,
      callout === 'CRIT!' ? 14 : 12
    );
    if (u.hp <= 0) this.handleUnitDeath(u, fromUlt, attackerName);
  }

  private handleUnitDeath(u: UnitEntity, fromUlt = false, killerName?: string): void {
    if (u._deadProcessed) return;
    u._deadProcessed = true;

    // Leader Heroes retreat dramatically instead of dying permanently
    if (u.isHero) {
      this.spawnBurst(u.x, this.groundY - 36, u.side === 'left' ? '#fbbf24' : '#2dd4bf', 18);
      this.addShockwave(u.x, this.groundY - 12, u.side === 'left' ? '#fbbf24' : '#2dd4bf', 110);
      this.addFloatText(
        u.x,
        this.groundY - 110,
        u.heroId === 'modi' ? 'Modi Retreats!' : 'Rahul Retreats!',
        '#fde047',
        14
      );
      return;
    }

    const killerFaction = u.side === 'left' ? this.game.right : this.game.left;
    const diffCfg = DIFFICULTY_SETTINGS[this.game.difficulty];
    const diffMult = killerFaction.side === 'right' ? diffCfg.aiResourceMult : diffCfg.playerBountyMult;
    const starBonus = 1 + (u.starLevel - 1) * 0.25;
    let goldReward = Math.round(
      (u.isBoss ? 340 + u.age * 110 : u.isSpecial ? 140 + u.age * 70 : u.def.cost * 1.25) *
        starBonus *
        diffMult
    );
    const xpMult = this.game.activeEvent?.id === 'viral' ? 2.0 : 1.0;
    let xpReward = Math.round(
      (u.isBoss ? 420 + u.age * 140 : u.isSpecial ? 160 + u.age * 90 : u.def.cost * 1.65) *
        starBonus *
        diffMult *
        xpMult
    );

    if (u.isBoss && u.side === 'right') {
      goldReward = Math.round(goldReward * 1.35);
      xpReward = Math.round(xpReward * 1.35);
      this.game.stats.bossesDefeated++;
      this.audio.jackpot();
      this.spawnBurst(u.x, this.groundY - 40, '#fde047', 28);
      this.addShockwave(u.x, this.groundY - 15, '#fde047', 165);
      this.addFloatText(u.x, this.groundY - 125, `JACKPOT! +${goldReward}g +${xpReward}xp`, '#fde047', 18);
      this.onMemeToast({
        id: this.toastId++,
        character: 'modi',
        text: `Boss Defeated! +${goldReward}g Jackpot!`,
      });
    } else if (u.side === 'right') {
      this.addFloatText(u.x, this.groundY - 76, `+${goldReward}g +${xpReward}xp`, '#fbbf24', 12);
    }

    killerFaction.gold += goldReward;
    killerFaction.xp += xpReward;

    if (u.side === 'right') {
      this.game.stats.enemiesDefeated++;
      this.game.stats.goldEarned += goldReward;
      if (fromUlt) this.game.stats.ultKills++;
      if (killerName) {
        this.game.killsByUnit[killerName] = (this.game.killsByUnit[killerName] ?? 0) + 1;
      }
      this.audio.coin();
      // Preserve existing modi_death.mp3 trigger on Blue team unit deaths!
      this.audio.playModiDeath();
    }

    // Knockback death tumble silhouette
    if (this.game.deathTumbles.length < 28) {
      const knockDir = u.side === 'left' ? -1 : 1;
      this.game.deathTumbles.push({
        id: this.nextTumbleId++,
        x: u.x,
        y: this.groundY - 26,
        vx: knockDir * (140 + Math.random() * 100),
        vy: -220 - Math.random() * 110,
        rotZ: 0,
        vRot: knockDir * (6 + Math.random() * 5),
        side: u.side,
        color: u.isBoss ? '#f43f5e' : u.side === 'left' ? '#f97316' : '#0d9488',
        size: u.isBoss ? 1.85 : Math.max(0.75, u.def.size * 0.85),
        life: 0.72,
        maxLife: 0.72,
      });
    }

    this.spawnBurst(u.x, this.groundY - 26, u.side === 'left' ? '#fbbf24' : '#2dd4bf', u.isBoss ? 24 : 12);
  }

  private updateEndlessWaves(dt: number): void {
    const ai = this.game.right;
    const diffCfg = DIFFICULTY_SETTINGS[this.game.difficulty];

    // Drip-spawn remaining units in the current wave
    if (this.game.waveSpawnRemaining > 0) {
      this.game.waveSpawnTick -= dt;
      if (this.game.waveSpawnTick <= 0) {
        this.game.waveSpawnTick = Math.max(0.55, 1.35 - this.game.waveNumber * 0.05);
        this.game.waveSpawnRemaining -= 1;

        const wAge = Math.min(AGES.length - 1, Math.floor((this.game.waveNumber - 1) / 2));
        ai.age = Math.max(ai.age, wAge);
        const roster = AGES[wAge].rightUnits;
        const roll = Math.random();
        const pickIdx =
          this.game.waveNumber >= 4 && roll > 0.76 ? 3 :
          this.game.waveNumber >= 2 && roll > 0.5 ? 2 :
          roll > 0.28 ? 1 : 0;
        const star =
          this.game.waveNumber >= 7 ? 3 :
          this.game.waveNumber >= 3 && Math.random() < 0.45 ? 2 : 1;
        this.spawnUnitOnField('right', roster[pickIdx], wAge, star);
      }
      return;
    }

    const aliveEnemies = this.game.units.filter((u) => u.side === 'right' && u.hp > 0).length;
    this.game.waveTimer -= dt;

    // Start next wave when cleared or timer runs out
    if (aliveEnemies === 0 || this.game.waveTimer <= 0) {
      if (this.game.waveNumber > 0 && aliveEnemies === 0) {
        // Wave Clear Jackpot!
        const bonusGold = 110 + this.game.waveNumber * 35;
        const bonusXp = 90 + this.game.waveNumber * 28;
        this.game.left.gold += bonusGold;
        this.game.left.xp += bonusXp;
        this.game.stats.goldEarned += bonusGold;
        this.game.left.hp = Math.min(
          this.game.left.maxHp,
          this.game.left.hp + Math.round(this.game.left.maxHp * 0.08)
        );
        this.game.stats.wavesCleared = this.game.waveNumber;
        this.audio.jackpot();
        this.addFloatText(
          this.game.cameraX + this.viewW / 2,
          this.groundY - 145,
          `WAVE ${this.game.waveNumber} CLEARED! +${bonusGold}g`,
          '#34d399',
          18
        );
      }

      this.game.waveNumber += 1;
      const w = this.game.waveNumber;
      const waveAge = Math.min(AGES.length - 1, Math.floor((w - 1) / 2));
      ai.age = Math.max(ai.age, waveAge);
      ai.maxHp = Math.round(AGES[waveAge].baseMaxHp * diffCfg.aiBaseHpMult);
      ai.hp = ai.maxHp;

      this.game.waveSpawnRemaining = Math.min(24, 4 + w * 2);
      this.game.waveSpawnTick = 0.25;
      this.game.waveTimer = Math.max(18, 30 - w * 0.6);

      if (w % 3 === 0) {
        this.spawnKejriwal();
      }
      if (w % 4 === 0) {
        this.spawnMiniBoss();
      }
      this.addFloatText(
        this.game.cameraX + this.viewW / 2,
        175,
        `🌊 WAVE ${w} INCOMING! 🌊`,
        '#fde047',
        24
      );
      this.emitHud();
    }
  }

  private damageBase(side: Side, dmg: number, callout?: string): void {
    const f = side === 'left' ? this.game.left : this.game.right;
    if (side === 'right' && this.game.gameMode === 'endless') {
      // Enemy stronghold is shielded in Endless Survival mode
      this.addFloatText(RIGHT_BASE_X, this.groundY - 110, 'SHIELDED', '#7dd3fc', 13);
      return;
    }
    f.hp = Math.max(0, f.hp - dmg);
    this.game.screenShake = Math.max(this.game.screenShake, 0.14);
    const bx = side === 'left' ? LEFT_BASE_X + BASE_WIDTH : RIGHT_BASE_X;
    this.addFloatText(
      bx,
      this.groundY - 110,
      callout ? `${callout} -${Math.round(dmg)}` : `-${Math.round(dmg)}`,
      callout === 'SIEGE!' ? '#f59e0b' : '#ef4444',
      callout ? 16 : 14
    );
    if (f.hp <= 0 && !this.game.over && !this.game.collapsing) {
      this.startCollapse(side);
    }
  }

  private startCollapse(losingSide: Side): void {
    this.game.collapsing = true;
    this.game.collapseSide = losingSide;
    this.game.collapseTimer = COLLAPSE_DURATION;
    this.game.collapseDuration = COLLAPSE_DURATION;
    this.game.screenShake = 0.85;
    this.audio.explosion();
    const bx = losingSide === 'left' ? LEFT_BASE_X + BASE_WIDTH / 2 : RIGHT_BASE_X + BASE_WIDTH / 2;
    this.spawnBurst(bx, this.groundY - 90, '#f97316', 38);
    this.addShockwave(bx, this.groundY - 35, '#fbbf24', 220);
    this.emitHud();
  }

  private endGame(winnerSide: Side): void {
    this.game.collapsing = false;
    this.game.over = true;
    this.game.winner = winnerSide;
    this.game.screenShake = 0.65;
    this.audio.explosion();

    // Compute Top Performing Unit by damage dealt
    let bestUnit = '—';
    let bestDmg = 0;
    for (const [name, d] of Object.entries(this.game.damageByUnit)) {
      if (d > bestDmg) {
        bestDmg = d;
        bestUnit = name;
      }
    }
    this.game.stats.topUnitName = bestUnit;
    this.game.stats.topUnitDamage = Math.round(bestDmg);
    this.game.stats.boothControlSec = Math.round(this.game.booth.leftControlSec);

    if (this.game.gameMode === 'endless') {
      const wavesCleared = Math.max(0, this.game.stats.wavesCleared);
      const result = recordEndlessRun(
        this.campaign,
        wavesCleared,
        this.game.stats.enemiesDefeated,
        this.game.elapsed,
        this.game.stats
      );
      this.campaign = result.next;
      this.game.stats.isNewBestWave = result.isNewBestWave;
      this.game.stats.newlyUnlockedAchievements = result.newlyUnlockedAchievements;
      this.audio.speakMeme('rahul', pickLine(MEME_LINES.rahul.victory), true);
    } else if (winnerSide === 'left') {
      const result = recordCampaignVictory(
        this.campaign,
        this.game.difficulty,
        this.game.elapsed,
        this.game.stats
      );
      this.campaign = result.next;
      this.game.stats.isNewBestTime = result.isNewBestTime;
      this.game.stats.newlyUnlockedLabel = result.newlyUnlockedLabel;
      this.game.stats.newlyUnlockedAchievements = result.newlyUnlockedAchievements;

      this.audio.levelUp();
      if (!this.audio.playCustomClip('victory')) {
        this.audio.speakMeme('modi', pickLine(MEME_LINES.modi.victory), true);
      } else {
        this.handleMemeVisual('modi', pickLine(MEME_LINES.modi.victory));
      }
    } else {
      const result = recordCampaignDefeat(this.campaign, this.game.stats);
      this.campaign = result.next;
      this.game.stats.newlyUnlockedAchievements = result.newlyUnlockedAchievements;
      this.audio.speakMeme('rahul', pickLine(MEME_LINES.rahul.victory), true);
    }
    this.emitHud();
  }

  private updateElectionEvents(dt: number): void {
    if (this.game.activeEvent) {
      this.game.activeEvent.remaining -= dt;
      if (this.game.activeEvent.remaining <= 0) {
        this.game.activeEvent = null;
        this.game.nextEventTimer = 34 + Math.random() * 14;
      }
      return;
    }
    this.game.nextEventTimer -= dt;
    if (this.game.nextEventTimer <= 0) {
      const candidates = ELECTION_EVENTS.filter((e) => e.id !== this.game.lastEventId);
      const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? ELECTION_EVENTS[0];
      this.game.lastEventId = chosen.id;
      this.game.activeEvent = {
        id: chosen.id,
        title: chosen.title,
        badge: chosen.badge,
        effectText: chosen.effectText,
        accentColor: chosen.accentColor,
        remaining: chosen.duration,
        duration: chosen.duration,
      };
      this.audio.boothCapture();
      this.game.left.leaderCheer = Math.max(this.game.left.leaderCheer, 1.8);
      this.game.right.leaderCheer = Math.max(this.game.right.leaderCheer, 1.8);
      this.addFloatText(
        this.game.cameraX + this.viewW * 0.5,
        this.groundY - 190,
        `⚡ ${chosen.title.toUpperCase()}! ${chosen.effectText}`,
        chosen.accentColor,
        18
      );
      this.onMemeToast({
        id: this.toastId++,
        character: chosen.id === 'power_cut' ? 'kejriwal' : chosen.id === 'exit_poll' ? 'rahul' : 'modi',
        text: `${chosen.badge} ${chosen.title}: ${chosen.effectText}!`,
      });
    }
  }

  private updatePollingBooth(dt: number): void {
    const b = this.game.booth;
    const leftInside = this.game.units.some(
      (u) => u.side === 'left' && u.hp > 0 && Math.abs(u.x - b.x) <= b.radius
    );
    const rightInside = this.game.units.some(
      (u) => u.side === 'right' && u.hp > 0 && Math.abs(u.x - b.x) <= b.radius
    );

    b.contested = leftInside && rightInside;
    if (!b.contested) {
      const rate = 0.24;
      if (leftInside && !rightInside) {
        b.progress = Math.min(1, b.progress + rate * dt);
      } else if (rightInside && !leftInside) {
        b.progress = Math.max(-1, b.progress - rate * dt);
      }
    }

    const prevOwner = b.owner;
    if (b.progress >= 1) b.owner = 'left';
    else if (b.progress <= -1) b.owner = 'right';
    else if (Math.abs(b.progress) < 0.05 && prevOwner !== null && (leftInside || rightInside)) {
      b.owner = null;
    }

    if (b.owner !== prevOwner && b.owner !== null) {
      this.audio.boothCapture();
      this.addShockwave(b.x, this.groundY - 12, b.owner === 'left' ? '#fbbf24' : '#2dd4bf', 155);
      this.addFloatText(
        b.x,
        this.groundY - 150,
        b.owner === 'left' ? 'BOOTH CAPTURED! +Gold/XP' : 'Enemy Holds Booth!',
        b.owner === 'left' ? '#fde047' : '#2dd4bf',
        15
      );
    }

    if (b.owner === 'left') {
      b.leftControlSec += dt;
      this.game.stats.boothControlSec = Math.round(b.leftControlSec);
    }

    if (b.owner) {
      b.dripTimer -= dt;
      if (b.dripTimer <= 0) {
        b.dripTimer = 2.0;
        const f = b.owner === 'left' ? this.game.left : this.game.right;
        const gBonus = 10 + f.age * 7;
        const xBonus = (14 + f.age * 10) * (this.game.activeEvent?.id === 'viral' ? 2 : 1);
        f.gold += gBonus;
        f.xp += xBonus;
        if (b.owner === 'left') {
          this.game.stats.goldEarned += gBonus;
          this.addFloatText(b.x, this.groundY - 130, `+${gBonus}g +${xBonus}xp`, '#fde047', 12);
        }
      }
    }
  }

  private updateUnits(dt: number): number {
    // Apply Leader Hero Rally Aura (+25% dmg & atk speed) & hero duration timer
    const activeHeroes = this.game.units.filter((u) => u.isHero && u.hp > 0);
    for (const u of this.game.units) {
      u.buffed = activeHeroes.some(
        (h) => h.side === u.side && Math.abs(h.x - u.x) <= (h.auraRadius ?? HERO_AURA_RADIUS)
      );
      if (u.isHero) {
        // Sky drop landing physics
        if (u.y < this.groundY) {
          u.y = Math.min(this.groundY, u.y + 680 * dt);
        }
        u.heroTimer = (u.heroTimer ?? HERO_ACTIVE_DURATION) - dt;
        if (u.heroTimer <= 0 && !u._deadProcessed) {
          u.hp = 0;
          this.handleUnitDeath(u);
        }
      }
    }

    const leftUnits = this.game.units
      .filter((u) => u.side === 'left' && u.hp > 0)
      .sort((a, b) => b.x - a.x);
    const rightUnits = this.game.units
      .filter((u) => u.side === 'right' && u.hp > 0)
      .sort((a, b) => a.x - b.x);
    let activeCombatCount = 0;

    this.dustTick += dt;
    const emitDust = this.dustTick >= 0.16;
    if (emitDust) this.dustTick = 0;

    const stepSide = (list: UnitEntity[], enemyList: UnitEntity[], enemyBaseEdge: number) => {
      for (let i = 0; i < list.length; i++) {
        const u = list[i];
        if (u.atkCooldown > 0) u.atkCooldown -= dt;
        if (u.attackAnim > 0) u.attackAnim = Math.max(0, u.attackAnim - dt * 4);
        if (u.hitFlash > 0) u.hitFlash = Math.max(0, u.hitFlash - dt);
        u.blinkTimer -= dt;
        if (u.blinkTimer < -0.14) u.blinkTimer = 2.4 + Math.random() * 3.5;

        let targetUnit: UnitEntity | null = null;
        let minDist = Infinity;
        for (const e of enemyList) {
          const dist = Math.abs(e.x - u.x);
          if (dist < minDist) {
            minDist = dist;
            targetUnit = e;
          }
        }

        const baseDist = Math.abs(enemyBaseEdge - u.x);
        const inUnitRange = Boolean(targetUnit && minDist <= u.def.range);
        const inBaseRange = baseDist <= u.def.range + 12;

        const atkSpeedMult = u.buffed ? 1.25 : 1.0;
        const dmgBuffMult = u.buffed ? 1.25 : 1.0;

        if (inUnitRange || inBaseRange) {
          u.isWalking = false;
          activeCombatCount++;
          if (u.atkCooldown <= 0) {
            u.atkCooldown = 1 / (u.def.rate * atkSpeedMult);
            u.attackAnim = 1;
            const targetX = inUnitRange && targetUnit ? targetUnit.x : enemyBaseEdge;
            const effectiveDmg = Math.round(u.dmg * dmgBuffMult);

            if (u.def.class === 'ranged' || u.isSpecial || u.def.proj) {
              const pColor = u.isBoss
                ? '#e879f9'
                : u.isSpecial
                  ? '#38bdf8'
                  : u.side === 'left'
                    ? '#fbbf24'
                    : '#2dd4bf';
              this.fireProjectile(
                u.side,
                u.role,
                u.def.name,
                u.x + u.dir * 14,
                this.groundY - 38 * u.def.size,
                targetX,
                this.groundY - 28,
                effectiveDmg,
                u.def.proj || 'paper',
                pColor,
                u.def.arc ? 390 : 410,
                Boolean(u.def.arc),
                u.def.splash ?? 0,
                u.def.baseBonus ?? 1.0
              );
              this.audio.shoot();
            } else {
              this.audio.melee();
              if (inUnitRange && targetUnit) {
                const counter = computeCounterMultiplier(u.role, targetUnit.role);
                const finalDmg = Math.round(effectiveDmg * counter.mult);
                this.damageUnit(
                  targetUnit,
                  finalDmg,
                  counter.tagColor,
                  u.def.name,
                  false,
                  counter.tag ?? undefined
                );
                // Giant Armored Rath AoE knockback slam!
                if (u.bossType === 'rath') {
                  this.addShockwave(targetUnit.x, this.groundY - 10, '#f43f5e', 95);
                  for (const ally of enemyList) {
                    if (ally !== targetUnit && Math.abs(ally.x - targetUnit.x) <= 90) {
                      this.damageUnit(ally, Math.round(finalDmg * 0.5), '#fb7185', u.def.name);
                      ally.x -= ally.dir * 26;
                    }
                  }
                }
                this.spawnBurst(targetUnit.x, this.groundY - 26, '#fff', 4);
              } else {
                const counter = computeCounterMultiplier(u.role, 'BASE');
                const siegeMult = Math.max(counter.mult, u.def.baseBonus ?? 1.0);
                const dmgToBase = Math.round(effectiveDmg * siegeMult);
                this.damageBase(
                  u.side === 'left' ? 'right' : 'left',
                  dmgToBase,
                  u.role === 'SIEGE' ? 'SIEGE!' : undefined
                );
                this.spawnBurst(enemyBaseEdge, this.groundY - 40, '#ef4444', 6);
              }
            }
          }
        } else {
          let blockedByAlly = false;
          if (i > 0) {
            const ahead = list[i - 1];
            const gap = Math.abs(ahead.x - u.x);
            const minGap = u.def.class === 'ranged' && ahead.def.class !== 'ranged' ? 24 : 38;
            if (gap < minGap) blockedByAlly = true;
          }

          if (!blockedByAlly) {
            const moveMult = this.game.activeEvent?.id === 'exit_poll' ? 1.3 : 1.0;
            u.isWalking = true;
            u.x += u.dir * u.speed * moveMult * dt;
            u.walkPhase += dt * (u.speed * moveMult * 0.13);
            if (emitDust && (u.isBoss || u.role === 'TANK' || u.speed >= 78)) {
              this.game.particles.push({
                x: u.x - u.dir * 10,
                y: this.groundY - 6,
                vx: -u.dir * (18 + Math.random() * 20),
                vy: -14 - Math.random() * 16,
                color: '#d6d3d1',
                size: u.isBoss ? 3.2 : 1.7,
                life: 0.34,
                maxLife: 0.34,
                gravity: -15,
              });
            }
          } else {
            u.isWalking = false;
          }
        }
      }
    };

    stepSide(leftUnits, rightUnits, RIGHT_BASE_X);
    stepSide(rightUnits, leftUnits, LEFT_BASE_X + BASE_WIDTH);
    this.game.units = this.game.units.filter((u) => u.hp > 0);
    return Math.min(1, activeCombatCount / 5);
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.game.projectiles.length - 1; i >= 0; i--) {
      const p = this.game.projectiles[i];
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 10) p.trail.shift();
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      let hit = false;
      const enemySide: Side = p.side === 'left' ? 'right' : 'left';

      for (const u of this.game.units) {
        if (u.side === enemySide && u.hp > 0) {
          if (
            Math.abs(p.x - u.x) < 24 * (u.isBoss ? 1.4 : 1) &&
            p.y >= this.groundY - 76 * u.def.size &&
            p.y <= this.groundY + 12
          ) {
            if (p.splash > 0) {
              this.applySplashDamage(
                enemySide,
                p.x,
                p.dmg,
                p.splash,
                p.color,
                p.sourceUnitName,
                false,
                p.sourceRole
              );
            } else {
              const counter = computeCounterMultiplier(p.sourceRole, u.role);
              const finalDmg = Math.round(p.dmg * counter.mult);
              this.damageUnit(
                u,
                finalDmg,
                counter.tag ? counter.tagColor : p.color,
                p.sourceUnitName,
                false,
                counter.tag ?? undefined
              );
              this.spawnBurst(p.x, p.y, p.color, 5);
            }
            hit = true;
            break;
          }
        }
      }

      if (!hit) {
        if (p.side === 'left' && p.x >= RIGHT_BASE_X && p.x <= RIGHT_BASE_X + BASE_WIDTH) {
          const siegeMult = Math.max(p.baseBonus, p.sourceRole === 'SIEGE' ? 1.75 : 1.0);
          this.damageBase(
            'right',
            Math.round(p.dmg * siegeMult),
            p.sourceRole === 'SIEGE' ? 'SIEGE!' : undefined
          );
          if (p.sourceUnitName) {
            this.game.damageByUnit[p.sourceUnitName] =
              (this.game.damageByUnit[p.sourceUnitName] ?? 0) + Math.round(p.dmg * siegeMult);
          }
          this.spawnBurst(p.x, p.y, p.color, 7);
          if (p.splash > 0) this.addShockwave(p.x, p.y, p.color, p.splash);
          hit = true;
        } else if (p.side === 'right' && p.x <= LEFT_BASE_X + BASE_WIDTH && p.x >= LEFT_BASE_X) {
          const siegeMult = Math.max(p.baseBonus, p.sourceRole === 'SIEGE' ? 1.75 : 1.0);
          this.damageBase(
            'left',
            Math.round(p.dmg * siegeMult),
            p.sourceRole === 'SIEGE' ? 'SIEGE!' : undefined
          );
          this.spawnBurst(p.x, p.y, p.color, 7);
          if (p.splash > 0) this.addShockwave(p.x, p.y, p.color, p.splash);
          hit = true;
        }
      }

      if (!hit && p.y >= this.groundY + 4) {
        if (p.splash > 0) {
          this.applySplashDamage(
            enemySide,
            p.x,
            p.dmg,
            p.splash,
            p.color,
            p.sourceUnitName,
            false,
            p.sourceRole
          );
        }
        hit = true;
      }

      if (hit || p.life <= 0) {
        this.game.projectiles.splice(i, 1);
      }
    }
  }

  private applySplashDamage(
    enemySide: Side,
    impactX: number,
    dmg: number,
    radius: number,
    color: string,
    attackerName?: string,
    fromUlt = false,
    sourceRole?: UnitRole | 'TURRET'
  ): void {
    for (const u of this.game.units) {
      if (u.side === enemySide && u.hp > 0 && Math.abs(u.x - impactX) <= radius) {
        if (sourceRole) {
          const counter = computeCounterMultiplier(sourceRole, u.role);
          this.damageUnit(
            u,
            Math.round(dmg * counter.mult),
            counter.tag ? counter.tagColor : color,
            attackerName,
            fromUlt,
            counter.tag ?? undefined
          );
        } else {
          this.damageUnit(u, dmg, color, attackerName, fromUlt);
        }
      }
    }
    this.spawnBurst(impactX, this.groundY - 14, color, 12);
    this.addShockwave(impactX, this.groundY - 8, color, radius);
    this.addScorchMark(impactX, Math.min(28, radius * 0.45));
  }

  private emitBaseDamageEffects(dt: number): void {
    this.baseSmokeTick += dt;
    if (this.baseSmokeTick < 0.14) return;
    this.baseSmokeTick = 0;

    for (const f of [this.game.left, this.game.right]) {
      const ratio = f.hp / Math.max(1, f.maxHp);
      if (ratio >= 0.7) continue;
      const bx = f.side === 'left' ? LEFT_BASE_X + BASE_WIDTH * 0.5 : RIGHT_BASE_X + BASE_WIDTH * 0.5;
      // Light smoke below 70%, dark smoke + sparks below 40%, flames below 15%
      const smokeCol = ratio < 0.4 ? '#27272a' : '#a8a29e';
      this.game.particles.push({
        x: bx + (Math.random() - 0.5) * 90,
        y: this.groundY - 95 - Math.random() * 40,
        vx: (Math.random() - 0.5) * 28,
        vy: -55 - Math.random() * 35,
        color: smokeCol,
        size: ratio < 0.15 ? 4.8 : ratio < 0.4 ? 3.8 : 2.6,
        life: 0.75,
        maxLife: 0.75,
        gravity: -40,
      });
      if (ratio < 0.4) {
        this.game.particles.push({
          x: bx + (Math.random() - 0.5) * 85,
          y: this.groundY - 75 - Math.random() * 50,
          vx: (Math.random() - 0.5) * 90,
          vy: -70 - Math.random() * 60,
          color: ratio < 0.15 ? '#ef4444' : '#f97316',
          size: ratio < 0.15 ? 3.2 : 2.0,
          life: 0.42,
          maxLife: 0.42,
          gravity: ratio < 0.15 ? -20 : 200,
        });
      }
    }
  }

  private updateParticlesAndEffects(dt: number): void {
    if (this.game.screenShake > 0) {
      this.game.screenShake = Math.max(0, this.game.screenShake - dt);
    }
    this.emitBaseDamageEffects(dt);

    for (let i = this.game.deathTumbles.length - 1; i >= 0; i--) {
      const t = this.game.deathTumbles[i];
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.vy += 640 * dt;
      t.rotZ += t.vRot * dt;
      if (t.y > this.groundY - 6) {
        t.y = this.groundY - 6;
        t.vy = -t.vy * 0.32;
        t.vx *= 0.65;
      }
      t.life -= dt;
      if (t.life <= 0) this.game.deathTumbles.splice(i, 1);
    }

    for (const wp of this.game.weatherParticles) {
      wp.x += wp.vx * dt;
      wp.y += wp.vy * dt;
      if (wp.y > this.groundY + 20) {
        wp.y = -10;
        wp.x = Math.random() * 1600;
      }
    }
    for (let i = this.game.skyHazards.length - 1; i >= 0; i--) {
      const h = this.game.skyHazards[i];
      h.elapsed += dt;
      const activeTime = h.elapsed - h.delay;
      const impactMoment =
        h.ultType === 'lightning'
          ? h.duration * 0.22
          : h.ultType === 'alien_invasion'
            ? h.duration * 0.26
            : h.ultType === 'drone_lasers'
              ? h.duration * 0.28
              : h.ultType === 'orbital_railgun'
                ? h.duration * 0.52
                : h.duration * 0.6;

      if (!h.impacted && activeTime >= impactMoment) {
        h.impacted = true;
        const enemySide: Side = h.side === 'left' ? 'right' : 'left';
        this.applySplashDamage(
          enemySide,
          h.targetX,
          h.dmg,
          h.radius,
          h.color,
          AGES[h.age].ultName,
          h.side === 'left'
        );
        this.game.screenShake = Math.max(this.game.screenShake, h.ultType === 'lightning' ? 0.45 : 0.34);
        if (h.ultType === 'lightning') {
          this.audio.lightningThunder();
          this.addShockwave(h.targetX, this.groundY - 4, '#38bdf8', h.radius * 0.95);
          this.spawnBurst(h.targetX, this.groundY - 10, '#e0f2fe', 16);
        } else {
          this.audio.explosion();
        }
      }
      if (activeTime >= h.duration + 0.12) {
        this.game.skyHazards.splice(i, 1);
      }
    }
    for (let i = this.game.scorchMarks.length - 1; i >= 0; i--) {
      const sm = this.game.scorchMarks[i];
      sm.life -= dt;
      if (sm.life <= 0) this.game.scorchMarks.splice(i, 1);
    }
    for (let i = this.game.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.game.shockwaves[i];
      sw.life -= dt;
      sw.radius = sw.maxRadius * (1 - sw.life / sw.maxLife);
      if (sw.life <= 0) this.game.shockwaves.splice(i, 1);
    }
    for (let i = this.game.particles.length - 1; i >= 0; i--) {
      const pt = this.game.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.gravity ?? 260) * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.game.particles.splice(i, 1);
    }
    for (let i = this.game.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.game.floatTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) this.game.floatTexts.splice(i, 1);
    }
    for (let i = this.game.ultEffects.length - 1; i >= 0; i--) {
      const ue = this.game.ultEffects[i];
      ue.timer -= dt;
      if (ue.timer <= 0) this.game.ultEffects.splice(i, 1);
    }
    for (let i = this.game.speechBubbles.length - 1; i >= 0; i--) {
      const sb = this.game.speechBubbles[i];
      sb.life -= dt;
      if (sb.life <= 0) this.game.speechBubbles.splice(i, 1);
    }
  }

  private spawnBurst(x: number, y: number, color: string, count = 8): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      this.game.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        color,
        size: 2 + Math.random() * 3.5,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
      });
    }
  }

  private addScorchMark(x: number, radius: number): void {
    if (this.game.scorchMarks.length > 24) this.game.scorchMarks.shift();
    this.game.scorchMarks.push({ x, radius, life: 7, maxLife: 7 });
  }

  private addShockwave(x: number, y: number, color: string, maxRadius: number): void {
    this.game.shockwaves.push({
      x,
      y,
      radius: 6,
      maxRadius,
      color,
      life: 0.36,
      maxLife: 0.36,
    });
  }

  private addFloatText(x: number, y: number, text: string, color = '#fff', size = 13): void {
    this.game.floatTexts.push({ x, y, text, color, size, life: 1.0, maxLife: 1.0 });
  }

  private updateCamera(dt: number): void {
    if (this.isDraggingCanvas) return;
    const speed = 680;
    const maxCam = Math.max(0, WORLD_WIDTH - this.viewW);
    let moved = false;
    if (this.keys['ArrowLeft'] || this.keys['KeyA']) {
      this.game.cameraX -= speed * dt;
      moved = true;
    }
    if (this.keys['ArrowRight'] || this.keys['KeyD']) {
      this.game.cameraX += speed * dt;
      moved = true;
    }
    if (this.lastPointerType === 'mouse' && this.mouseY > 155) {
      if (this.mouseX < 48) {
        this.game.cameraX -= speed * 0.85 * dt;
        moved = true;
      } else if (this.mouseX > this.viewW - 48) {
        this.game.cameraX += speed * 0.85 * dt;
        moved = true;
      }
    }
    if (moved && this.game.cameraPreset !== 'manual') {
      this.game.cameraPreset = 'manual';
    }
    if (this.game.cameraPreset === 'frontline') {
      const frontLeft = this.game.units
        .filter((u) => u.side === 'left')
        .reduce((mx, u) => Math.max(mx, u.x), LEFT_BASE_X + 240);
      this.game.cameraX = Math.max(0, Math.min(maxCam, frontLeft - this.viewW * 0.45));
    } else if (this.game.cameraPreset === 'my_base') {
      this.game.cameraX = 0;
    } else if (this.game.cameraPreset === 'enemy_base') {
      this.game.cameraX = maxCam;
    }
    this.game.cameraX = Math.max(0, Math.min(maxCam, this.game.cameraX));
  }

  public getHudSnapshot(): HudSnapshot {
    const L = this.game.left;
    const R = this.game.right;
    const ageData = AGES[L.age];
    const totalT = L.queue.length > 0 ? L.queue[0].def.trainTime : 1;
    const queueProgressPct =
      L.queue.length > 0
        ? Math.max(0, Math.min(100, ((totalT - L.queueTimer) / totalT) * 100))
        : 0;

    let phase: HudSnapshot['phase'] = 'TITLE_MENU';
    if (this.game.over) phase = 'GAME_OVER';
    else if (this.game.collapsing) phase = 'COLLAPSING';
    else if (this.game.running && this.game.paused) phase = 'PAUSED';
    else if (this.game.running) phase = 'PLAYING';

    const activeLeftHero = this.game.units.find((u) => u.side === 'left' && u.isHero && u.hp > 0);
    const activeBossUnit = this.game.units.find((u) => u.isBoss && u.hp > 0);
    const activeBoss: ActiveBossHud | null = activeBossUnit && activeBossUnit.bossType
      ? {
          name: activeBossUnit.def.name,
          bossType: activeBossUnit.bossType,
          hp: Math.ceil(activeBossUnit.hp),
          maxHp: activeBossUnit.maxHp,
        }
      : null;

    return {
      phase,
      winner: this.game.winner,
      difficulty: this.game.difficulty,
      gameMode: this.game.gameMode,
      waveNumber: this.game.waveNumber,
      gameSpeed: this.game.gameSpeed,
      cameraPreset: this.game.cameraPreset,
      elapsed: this.game.elapsed,
      gold: Math.floor(L.gold),
      xp: Math.floor(L.xp),
      age: L.age,
      ageName: ageData.name,
      nextXpCost: ageData.xpCost,
      uiTheme: ageData.uiTheme,
      ultName: ageData.ultName,
      leftHp: Math.ceil(L.hp),
      leftMaxHp: L.maxHp,
      rightHp: Math.ceil(R.hp),
      rightMaxHp: R.maxHp,
      roster: ageData.leftUnits,
      unitStars: [...L.unitStars] as [number, number, number, number],
      queueIcons: L.queue.map((q) => q.def.icon),
      queueProgressPct,
      selectedSlot: this.game.selectedSlot,
      slotsUnlocked: [...L.slotsUnlocked] as [boolean, boolean, boolean, boolean],
      turretSlots: L.turrets.map((t) => (t ? { age: t.age, cost: t.cost, name: t.name } : null)),
      currentAgeTurret: ageData.turret,
      ultCooldown: L.ultCooldown,
      ultMaxCooldown: L.ultMaxCooldown,
      heroCooldown: L.heroCooldown,
      heroMaxCooldown: L.heroMaxCooldown,
      heroActiveTime: activeLeftHero?.heroTimer ?? 0,
      heroActiveMax: activeLeftHero?.heroMaxTimer ?? HERO_ACTIVE_DURATION,
      heroStar: L.heroStar,
      heroMode: L.heroMode,
      heroUpgradeCost: getHeroUpgradeCost(L.heroStar, L.age),
      boothOwner: this.game.booth.owner,
      boothProgress: this.game.booth.progress,
      boothContested: this.game.booth.contested,
      activeBoss,
      activeEvent: this.game.activeEvent ? { ...this.game.activeEvent } : null,
      repairCost: getRepairCost(L.age),
      repairCooldown: L.repairCooldown,
      repairMaxCooldown: L.repairMaxCooldown,
      stats: {
        ...this.game.stats,
        newlyUnlockedAchievements: [...this.game.stats.newlyUnlockedAchievements],
      },
      winsCount: getTotalWins(this.campaign),
      campaign: {
        ...this.campaign,
        winsByDiff: { ...this.campaign.winsByDiff },
        bestTimes: { ...this.campaign.bestTimes },
        unlockedBanners: [...this.campaign.unlockedBanners],
        unlockedPalettes: [...this.campaign.unlockedPalettes],
        unlockedAchievements: [...this.campaign.unlockedAchievements],
      },
      musicMuted: this.audio.musicMuted,
      voiceMuted: this.audio.voiceMuted,
      sfxMuted: this.audio.sfxMuted,
    };
  }

  private emitHud(): void {
    this.onHudUpdate(this.getHudSnapshot());
  }

  private drawOverlayLabels(labels: ProjectedLabel[]): void {
    const ctx = this.overlayCtx;
    ctx.clearRect(0, 0, this.viewW, this.viewH);
    if (labels.length === 0) return;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const isShortLandscape = this.viewH <= 540;
    const minBubbleY = isShortLandscape ? 48 : 82;
    const maxBubbleY = this.viewH - (isShortLandscape ? 82 : 125);

    for (const lbl of labels) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, lbl.opacity));
      if (lbl.isBubble) {
        ctx.font = isShortLandscape
          ? 'bold 10px "Plus Jakarta Sans", sans-serif'
          : 'bold 12px "Plus Jakarta Sans", sans-serif';
        const w = Math.max(isShortLandscape ? 72 : 90, ctx.measureText(lbl.text).width + (isShortLandscape ? 14 : 20));
        const h = isShortLandscape ? 22 : 28;
        const bx = Math.max(w / 2 + 8, Math.min(this.viewW - w / 2 - 8, lbl.x));
        const by = Math.max(minBubbleY, Math.min(maxBubbleY, lbl.y));

        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.strokeStyle = lbl.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx - w / 2, by - h / 2, w, h, 9);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.fillText(lbl.text, bx, by);
      } else {
        ctx.font = `900 ${lbl.size}px "Bricolage Grotesque", sans-serif`;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.9)';
        ctx.lineWidth = 4;
        ctx.strokeText(lbl.text, lbl.x, lbl.y);
        ctx.fillStyle = lbl.color;
        ctx.fillText(lbl.text, lbl.x, lbl.y);
      }
      ctx.restore();
    }
  }

  private loop(timestamp: number): void {
    if (!this.lastTime) this.lastTime = timestamp;
    const rawDt = Math.min(0.05, (timestamp - this.lastTime) / 1000);
    this.lastTime = timestamp;

    let combatLevel = 0;
    if (this.game.collapsing) {
      this.game.collapseTimer -= rawDt;
      this.collapseDebrisTick += rawDt;
      if (this.collapseDebrisTick >= 0.12) {
        this.collapseDebrisTick = 0;
        const bx =
          this.game.collapseSide === 'left'
            ? LEFT_BASE_X + BASE_WIDTH * 0.5
            : RIGHT_BASE_X + BASE_WIDTH * 0.5;
        this.spawnBurst(bx + (Math.random() - 0.5) * 110, this.groundY - 70, '#f97316', 10);
        this.spawnBurst(bx + (Math.random() - 0.5) * 120, this.groundY - 25, '#a8a29e', 8);
      }
      this.updateParticlesAndEffects(rawDt);
      if (this.game.collapseTimer <= 0) {
        this.endGame(this.game.collapseSide === 'right' ? 'left' : 'right');
      }
    } else if (this.game.running && !this.game.paused && !this.game.over) {
      const simDt = rawDt * this.game.gameSpeed;
      this.game.elapsed += simDt;
      this.updateCamera(rawDt);
      this.updateFactionEconomyAndQueue(this.game.left, simDt);
      this.updateFactionEconomyAndQueue(this.game.right, simDt);
      this.updateElectionEvents(simDt);
      if (this.game.gameMode === 'endless') {
        this.updateEndlessWaves(simDt);
      } else {
        this.updateAI(simDt);
      }
      this.updatePollingBooth(simDt);
      combatLevel = this.updateUnits(simDt);
      this.updateProjectiles(simDt);
      this.updateParticlesAndEffects(simDt);

      this.hudTick += rawDt;
      if (this.hudTick >= 0.08) {
        this.hudTick = 0;
        this.emitHud();
      }
    } else if (!this.game.over) {
      this.updateCamera(rawDt);
      for (const wp of this.game.weatherParticles) {
        wp.x += wp.vx * rawDt * 0.6;
        wp.y += wp.vy * rawDt * 0.6;
        if (wp.y > this.groundY + 20) {
          wp.y = -10;
          wp.x = Math.random() * 1600;
        }
      }
    }

    this.audio.updateMusicState(
      this.game.paused || !this.game.running || this.game.over || this.game.collapsing,
      combatLevel,
      rawDt
    );

    const labels = this.battlefield3D.render(this.game, this.groundY, timestamp / 1000, rawDt);
    this.drawOverlayLabels(labels);

    if (this.miniCtx && this.miniCanvas) {
      renderMinimap(
        this.miniCtx,
        this.miniCanvas.width,
        this.miniCanvas.height,
        this.game,
        this.viewW
      );
    }
  }
}
