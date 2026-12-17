import { AudioEngine } from './audio';
import {
  AGES,
  BASE_WIDTH,
  DIFFICULTY_SETTINGS,
  getRepairCost,
  getStarStatMultiplier,
  getUnitUpgradeCost,
  KEJRIWAL_BASE_STATS,
  LEFT_BASE_X,
  MEME_LINES,
  pickLine,
  RIGHT_BASE_X,
  SLOT_UNLOCK_COSTS,
  WORLD_WIDTH,
} from './config';
import {
  CloudProp,
  createSceneryProps,
  getTurretCoords,
  renderBattlefield,
  renderMinimap,
  TreeProp,
} from './renderer';
import {
  CharacterId,
  Difficulty,
  FactionState,
  GameSpeed,
  GameWorldState,
  HudSnapshot,
  MemeToast,
  ProjectileType,
  Side,
  UnitDef,
  UnitEntity,
} from './types';

const WINS_STORAGE_KEY = 'age_of_elections_wins_v1';

function readStoredWins(): number {
  try {
    const raw = window.localStorage.getItem(WINS_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveStoredWins(count: number): void {
  try {
    window.localStorage.setItem(WINS_STORAGE_KEY, String(count));
  } catch {
    // Ignore storage failures
  }
}

export class GameEngine {
  private mainCanvas: HTMLCanvasElement;
  private mainCtx: CanvasRenderingContext2D;
  private miniCanvas: HTMLCanvasElement | null = null;
  private miniCtx: CanvasRenderingContext2D | null = null;

  private audio: AudioEngine;
  private game: GameWorldState;
  private clouds: CloudProp[];
  private trees: TreeProp[];

  private viewW = 1280;
  private viewH = 720;
  private groundY = 620;

  private rafId: number | null = null;
  private lastTime = 0;
  private hudTick = 0;
  private nextUnitId = 1;
  private toastId = 1;
  private winsCount = readStoredWins();

  private keys: Record<string, boolean> = {};
  private mouseX = 640;
  private mouseY = 360;
  private isDraggingCanvas = false;
  private dragStartX = 0;
  private dragStartCamX = 0;

  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onMemeToast: (toast: MemeToast) => void;

  constructor(
    mainCanvas: HTMLCanvasElement,
    miniCanvas: HTMLCanvasElement | null,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onMemeToast: (toast: MemeToast) => void
  ) {
    this.mainCanvas = mainCanvas;
    const ctx = mainCanvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D canvas context');
    this.mainCtx = ctx;

    this.setMinimapCanvas(miniCanvas);
    this.onHudUpdate = onHudUpdate;
    this.onMemeToast = onMemeToast;

    const scenery = createSceneryProps();
    this.clouds = scenery.clouds;
    this.trees = scenery.trees;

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
    this.mainCanvas.width = Math.floor(this.viewW * dpr);
    this.mainCanvas.height = Math.floor(this.viewH * dpr);
    this.mainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    this.audio.dispose();
  }

  public setKey(code: string, pressed: boolean): void {
    this.keys[code] = pressed;
  }

  public setPointerPosition(x: number, y: number): void {
    this.mouseX = x;
    this.mouseY = y;
    if (this.isDraggingCanvas) {
      const dx = this.dragStartX - x;
      const maxCam = Math.max(0, WORLD_WIDTH - this.viewW);
      this.game.cameraX = Math.max(0, Math.min(maxCam, this.dragStartCamX + dx));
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
  }

  private createInitialState(difficulty: Difficulty): GameWorldState {
    const existingWeather = this.game?.weatherParticles || createSceneryProps().weather;
    return {
      running: false,
      paused: false,
      over: false,
      winner: null,
      difficulty,
      gameSpeed: 1,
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
        slotsUnlocked: [true, false, false, false],
        turrets: [null, null, null, null],
        queue: [],
        queueTimer: 0,
        ultCooldown: 0,
        ultMaxCooldown: 40,
        repairCooldown: 0,
        repairMaxCooldown: 15,
        leaderCheer: 0,
        goldDripAccum: 0,
      },
      right: {
        side: 'right',
        gold: 185,
        xp: 0,
        age: 0,
        hp: AGES[0].baseMaxHp,
        maxHp: AGES[0].baseMaxHp,
        unitStars: [1, 1, 1, 1],
        slotsUnlocked: [true, false, false, false],
        turrets: [null, null, null, null],
        queue: [],
        queueTimer: 0,
        ultCooldown: 18,
        ultMaxCooldown: 46,
        repairCooldown: 0,
        repairMaxCooldown: 18,
        leaderCheer: 0,
        goldDripAccum: 0,
        aiDecisionTimer: 1.3,
        kejriwalTimer: 15,
      },
      units: [],
      projectiles: [],
      particles: [],
      weatherParticles: existingWeather,
      scorchMarks: [],
      shockwaves: [],
      floatTexts: [],
      ultEffects: [],
      speechBubbles: [],
      stats: {
        unitsSpawned: 0,
        enemiesDefeated: 0,
        goldEarned: 0,
        highestAge: 1,
      },
    };
  }

  /* --- PUBLIC USER ACTIONS --- */

  public setDifficulty(diff: Difficulty): void {
    this.game.difficulty = diff;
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

  public startNewGame(difficulty?: Difficulty): void {
    const chosenDiff = difficulty ?? this.game.difficulty;
    this.audio.stopActiveVoice();
    this.audio.startMusic();
    this.audio.prewarmVoices();
    this.game = this.createInitialState(chosenDiff);
    this.game.running = true;
    this.emitHud();
    setTimeout(() => {
      if (this.game.running && !this.game.over) {
        this.audio.speakMeme('modi', pickLine(MEME_LINES.modi.start), true);
      }
    }, 350);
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
    this.audio.speakMeme('modi', pickLine(MEME_LINES.modi.evolve), true);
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

  public triggerLeftUltimate(): void {
    if (!this.game.running || this.game.paused || this.game.over) return;
    this.audio.init();
    const f = this.game.left;
    if (f.ultCooldown > 0) return;

    const ageData = AGES[f.age];
    f.ultCooldown = f.ultMaxCooldown;
    f.leaderCheer = 2.6;
    this.game.screenShake = 0.55;
    this.audio.ultimate();
    this.audio.speakMeme('modi', pickLine(MEME_LINES.modi.ult), true);

    const baseDmg = 135 + f.age * 115;
    this.game.ultEffects.push({
      side: 'left',
      color: ageData.ultColor,
      timer: 1.8,
      duration: 1.8,
    });

    for (const u of this.game.units) {
      if (u.side === 'right') {
        this.damageUnit(u, baseDmg, ageData.ultColor);
        this.spawnBurst(u.x, this.groundY - 35, ageData.ultColor, 12);
        this.addShockwave(u.x, this.groundY - 12, ageData.ultColor, 55);
      }
    }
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
    this.game.screenShake = 0.5;
    this.audio.ultimate();
    this.audio.speakMeme('rahul', pickLine(MEME_LINES.rahul.ult), true);

    const baseDmg = 115 + f.age * 95;
    this.game.ultEffects.push({ side: 'right', color: '#2dd4bf', timer: 1.7, duration: 1.7 });

    for (const u of this.game.units) {
      if (u.side === 'left') {
        this.damageUnit(u, baseDmg, '#2dd4bf');
        this.spawnBurst(u.x, this.groundY - 35, '#2dd4bf', 10);
      }
    }
    this.addFloatText(
      this.game.cameraX + this.viewW / 2,
      175,
      '🌊 BHARAT YATRA SURGE! 🌊',
      '#2dd4bf',
      24
    );
  }

  private spawnUnitOnField(
    side: Side,
    def: UnitDef,
    ageIdx: number,
    starLevel = 1,
    isSpecial = false
  ): void {
    const startX = side === 'left' ? LEFT_BASE_X + BASE_WIDTH + 10 : RIGHT_BASE_X - 10;
    const dir: 1 | -1 = side === 'left' ? 1 : -1;
    const mult = getStarStatMultiplier(starLevel);
    const maxHp = Math.round(def.hp * mult.hp);
    const dmg = Math.round(def.dmg * mult.dmg);
    const speed = Math.round(def.speed * mult.speed);

    this.game.units.push({
      id: this.nextUnitId++,
      side,
      dir,
      x: startX,
      y: this.groundY,
      def,
      age: ageIdx,
      starLevel,
      isSpecial,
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
    const diffMult = DIFFICULTY_SETTINGS[this.game.difficulty].aiResourceMult;
    const scale = (1 + rAge * 0.68) * diffMult;
    const scaledDef: UnitDef = {
      ...KEJRIWAL_BASE_STATS,
      hp: Math.round(KEJRIWAL_BASE_STATS.hp * scale),
      dmg: Math.round(KEJRIWAL_BASE_STATS.dmg * scale),
    };
    this.spawnUnitOnField('right', scaledDef, rAge, 1, true);
    this.audio.speakMeme('kejriwal', pickLine(MEME_LINES.kejriwal), false);
  }

  private updateAI(dt: number): void {
    const ai = this.game.right;
    const diffCfg = DIFFICULTY_SETTINGS[this.game.difficulty];

    ai.kejriwalTimer = (ai.kejriwalTimer ?? 15) - dt;
    if (ai.kejriwalTimer <= 0) {
      this.spawnKejriwal();
      ai.kejriwalTimer = Math.max(14, 26 - ai.age * 1.6 + diffCfg.kejriwalIntervalBonus);
    }

    if (ai.ultCooldown <= 0) {
      const leftCount = this.game.units.filter((u) => u.side === 'left').length;
      if (leftCount >= 3) this.triggerRightUltimate();
    }

    ai.aiDecisionTimer = (ai.aiDecisionTimer ?? 1.3) - dt;
    if (ai.aiDecisionTimer > 0) return;
    ai.aiDecisionTimer = (0.9 + Math.random() * 0.7) * diffCfg.aiThinkRate;

    // AI Evolve
    if (ai.age < AGES.length - 1) {
      const curAge = AGES[ai.age];
      if (curAge.xpCost !== null && ai.xp >= curAge.xpCost) {
        ai.xp -= curAge.xpCost;
        ai.age += 1;
        const newAge = AGES[ai.age];
        const hpGain = newAge.baseMaxHp - ai.maxHp;
        ai.maxHp = newAge.baseMaxHp;
        ai.hp = Math.min(ai.maxHp, ai.hp + hpGain + 150);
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
    if (ai.repairCooldown <= 0 && ai.hp < ai.maxHp * 0.55) {
      const repCost = getRepairCost(ai.age);
      if (ai.gold >= repCost + 100) {
        ai.gold -= repCost;
        ai.hp = Math.min(ai.maxHp, ai.hp + Math.round(ai.maxHp * 0.2));
        ai.repairCooldown = ai.repairMaxCooldown;
        this.spawnBurst(RIGHT_BASE_X + BASE_WIDTH / 2, this.groundY - 70, '#2dd4bf', 12);
      }
    }

    // AI Turrets (4 slots)
    const curTurret = AGES[ai.age].turret;
    for (let s = 0; s < 4; s++) {
      if (!ai.slotsUnlocked[s] && ai.gold >= SLOT_UNLOCK_COSTS[s] + 180 && ai.age >= s) {
        ai.gold -= SLOT_UNLOCK_COSTS[s];
        ai.slotsUnlocked[s] = true;
        return;
      }
      if (ai.slotsUnlocked[s] && !ai.turrets[s] && ai.gold >= curTurret.cost + 80) {
        ai.gold -= curTurret.cost;
        ai.turrets[s] = { ...curTurret, age: ai.age, cooldown: 0, angle: Math.PI, recoil: 0 };
        return;
      }
      if (
        ai.slotsUnlocked[s] &&
        ai.turrets[s] &&
        ai.turrets[s]!.age < ai.age - 1 &&
        ai.gold >= curTurret.cost + 300
      ) {
        ai.gold += Math.round(ai.turrets[s]!.cost * 0.7);
        ai.gold -= curTurret.cost;
        ai.turrets[s] = { ...curTurret, age: ai.age, cooldown: 0, angle: Math.PI, recoil: 0 };
        return;
      }
    }

    // AI Star Upgrades
    for (let slot = 0; slot < 4; slot++) {
      const star = ai.unitStars[slot];
      const uDef = AGES[ai.age].rightUnits[slot];
      const upCost = getUnitUpgradeCost(uDef, star);
      if (upCost !== null && ai.gold >= upCost + 220 && Math.random() < 0.25) {
        ai.gold -= upCost;
        ai.unitStars[slot] = star + 1;
        return;
      }
    }

    // AI Troop Recruitment (4 classes)
    if (ai.queue.length < 3) {
      const roster = AGES[ai.age].rightUnits;
      const leftNearBase = this.game.units.some((u) => u.side === 'left' && u.x > RIGHT_BASE_X - 420);
      const roll = Math.random();
      let pickIdx = 0;
      if (leftNearBase && ai.gold >= roster[0].cost) pickIdx = roll < 0.5 ? 0 : 1;
      else if (ai.gold >= roster[3].cost && roll > 0.78) pickIdx = 3;
      else if (ai.gold >= roster[2].cost && roll > 0.52) pickIdx = 2;
      else if (ai.gold >= roster[1].cost && roll > 0.28) pickIdx = 1;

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
    const diffMult =
      faction.side === 'right' ? DIFFICULTY_SETTINGS[this.game.difficulty].aiResourceMult : 1.0;
    const drip = AGES[faction.age].goldDrip * diffMult;
    faction.goldDripAccum += drip * dt;
    if (faction.goldDripAccum >= 1) {
      const whole = Math.floor(faction.goldDripAccum);
      faction.gold += whole;
      faction.goldDripAccum -= whole;
      if (faction.side === 'left') this.game.stats.goldEarned += whole;
    }

    if (faction.ultCooldown > 0) faction.ultCooldown = Math.max(0, faction.ultCooldown - dt);
    if (faction.repairCooldown > 0) faction.repairCooldown = Math.max(0, faction.repairCooldown - dt);
    if (faction.leaderCheer > 0) faction.leaderCheer = Math.max(0, faction.leaderCheer - dt);

    if (faction.queue.length > 0) {
      faction.queueTimer -= dt;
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

    const enemySide: Side = faction.side === 'left' ? 'right' : 'left';
    for (let s = 0; s < 4; s++) {
      const t = faction.turrets[s];
      if (!t) continue;
      if (t.cooldown > 0) t.cooldown -= dt;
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
      side,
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

  private damageUnit(u: UnitEntity, dmg: number, color = '#ffffff'): void {
    u.hp -= dmg;
    u.hitFlash = 0.16;
    this.addFloatText(u.x, this.groundY - 62 * u.def.size, `-${Math.round(dmg)}`, color, 12);
    if (u.hp <= 0) this.handleUnitDeath(u);
  }

  private handleUnitDeath(u: UnitEntity): void {
    if (u._deadProcessed) return;
    u._deadProcessed = true;
    const killerFaction = u.side === 'left' ? this.game.right : this.game.left;
    const diffMult =
      killerFaction.side === 'right'
        ? DIFFICULTY_SETTINGS[this.game.difficulty].aiResourceMult
        : 1.0;
    const starBonus = 1 + (u.starLevel - 1) * 0.25;
    const goldReward = Math.round(
      (u.isSpecial ? 140 + u.age * 70 : u.def.cost * 1.25) * starBonus * diffMult
    );
    const xpReward = Math.round(
      (u.isSpecial ? 160 + u.age * 90 : u.def.cost * 1.65) * starBonus * diffMult
    );

    killerFaction.gold += goldReward;
    killerFaction.xp += xpReward;

    if (u.side === 'right') {
      this.game.stats.enemiesDefeated++;
      this.game.stats.goldEarned += goldReward;
      this.audio.coin();
      this.addFloatText(u.x, this.groundY - 76, `+${goldReward}g +${xpReward}xp`, '#fbbf24', 12);
    }
    this.spawnBurst(u.x, this.groundY - 26, u.side === 'left' ? '#fbbf24' : '#2dd4bf', 12);
  }

  private damageBase(side: Side, dmg: number): void {
    const f = side === 'left' ? this.game.left : this.game.right;
    f.hp = Math.max(0, f.hp - dmg);
    this.game.screenShake = Math.max(this.game.screenShake, 0.14);
    const bx = side === 'left' ? LEFT_BASE_X + BASE_WIDTH : RIGHT_BASE_X;
    this.addFloatText(bx, this.groundY - 110, `-${Math.round(dmg)}`, '#ef4444', 14);
    if (f.hp <= 0 && !this.game.over) {
      this.endGame(side === 'right' ? 'left' : 'right');
    }
  }

  private endGame(winnerSide: Side): void {
    this.game.over = true;
    this.game.winner = winnerSide;
    this.game.screenShake = 0.65;
    this.audio.explosion();
    if (winnerSide === 'left') {
      this.winsCount += 1;
      saveStoredWins(this.winsCount);
      this.audio.levelUp();
      this.audio.speakMeme('modi', pickLine(MEME_LINES.modi.victory), true);
    } else {
      this.audio.speakMeme('rahul', pickLine(MEME_LINES.rahul.victory), true);
    }
    this.emitHud();
  }

  private updateUnits(dt: number): number {
    const leftUnits = this.game.units
      .filter((u) => u.side === 'left' && u.hp > 0)
      .sort((a, b) => b.x - a.x);
    const rightUnits = this.game.units
      .filter((u) => u.side === 'right' && u.hp > 0)
      .sort((a, b) => a.x - b.x);
    let activeCombatCount = 0;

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

        if (inUnitRange || inBaseRange) {
          u.isWalking = false;
          activeCombatCount++;
          if (u.atkCooldown <= 0) {
            u.atkCooldown = 1 / u.def.rate;
            u.attackAnim = 1;
            const targetX = inUnitRange && targetUnit ? targetUnit.x : enemyBaseEdge;
            if (u.def.class === 'ranged' || u.isSpecial || u.def.proj) {
              const pColor = u.isSpecial
                ? '#38bdf8'
                : u.side === 'left'
                  ? '#fbbf24'
                  : '#2dd4bf';
              this.fireProjectile(
                u.side,
                u.x + u.dir * 14,
                this.groundY - 38 * u.def.size,
                targetX,
                this.groundY - 28,
                u.dmg,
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
                this.damageUnit(targetUnit, u.dmg);
                this.spawnBurst(targetUnit.x, this.groundY - 26, '#fff', 5);
              } else {
                const dmgToBase = Math.round(u.dmg * (u.def.baseBonus ?? 1.0));
                this.damageBase(u.side === 'left' ? 'right' : 'left', dmgToBase);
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
            u.isWalking = true;
            u.x += u.dir * u.speed * dt;
            u.walkPhase += dt * (u.speed * 0.13);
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
      if (p.trail.length > 6) p.trail.shift();
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      let hit = false;
      const enemySide: Side = p.side === 'left' ? 'right' : 'left';

      for (const u of this.game.units) {
        if (u.side === enemySide && u.hp > 0) {
          if (
            Math.abs(p.x - u.x) < 24 &&
            p.y >= this.groundY - 72 * u.def.size &&
            p.y <= this.groundY + 12
          ) {
            if (p.splash > 0) {
              this.applySplashDamage(enemySide, p.x, p.dmg, p.splash, p.color);
            } else {
              this.damageUnit(u, p.dmg, p.color);
              this.spawnBurst(p.x, p.y, p.color, 5);
            }
            hit = true;
            break;
          }
        }
      }

      if (!hit) {
        if (p.side === 'left' && p.x >= RIGHT_BASE_X && p.x <= RIGHT_BASE_X + BASE_WIDTH) {
          this.damageBase('right', Math.round(p.dmg * p.baseBonus));
          this.spawnBurst(p.x, p.y, p.color, 7);
          if (p.splash > 0) this.addShockwave(p.x, p.y, p.color, p.splash);
          hit = true;
        } else if (p.side === 'right' && p.x <= LEFT_BASE_X + BASE_WIDTH && p.x >= LEFT_BASE_X) {
          this.damageBase('left', Math.round(p.dmg * p.baseBonus));
          this.spawnBurst(p.x, p.y, p.color, 7);
          if (p.splash > 0) this.addShockwave(p.x, p.y, p.color, p.splash);
          hit = true;
        }
      }

      if (!hit && p.y >= this.groundY + 4) {
        if (p.splash > 0) {
          this.applySplashDamage(enemySide, p.x, p.dmg, p.splash, p.color);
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
    color: string
  ): void {
    for (const u of this.game.units) {
      if (u.side === enemySide && u.hp > 0 && Math.abs(u.x - impactX) <= radius) {
        this.damageUnit(u, dmg, color);
      }
    }
    this.spawnBurst(impactX, this.groundY - 14, color, 12);
    this.addShockwave(impactX, this.groundY - 8, color, radius);
    this.addScorchMark(impactX, Math.min(28, radius * 0.45));
  }

  private updateParticlesAndEffects(dt: number): void {
    if (this.game.screenShake > 0) {
      this.game.screenShake = Math.max(0, this.game.screenShake - dt);
    }
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > WORLD_WIDTH + 120) c.x = -140;
    }
    for (const wp of this.game.weatherParticles) {
      wp.x += wp.vx * dt;
      wp.y += wp.vy * dt;
      if (wp.y > this.groundY + 20) {
        wp.y = -10;
        wp.x = Math.random() * 1600;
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
    if (this.keys['ArrowLeft'] || this.keys['KeyA']) this.game.cameraX -= speed * dt;
    if (this.keys['ArrowRight'] || this.keys['KeyD']) this.game.cameraX += speed * dt;
    if (this.mouseY > 155) {
      if (this.mouseX < 48) this.game.cameraX -= speed * 0.85 * dt;
      else if (this.mouseX > this.viewW - 48) this.game.cameraX += speed * 0.85 * dt;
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
    else if (this.game.running && this.game.paused) phase = 'PAUSED';
    else if (this.game.running) phase = 'PLAYING';

    return {
      phase,
      winner: this.game.winner,
      difficulty: this.game.difficulty,
      gameSpeed: this.game.gameSpeed,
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
      repairCost: getRepairCost(L.age),
      repairCooldown: L.repairCooldown,
      repairMaxCooldown: L.repairMaxCooldown,
      stats: { ...this.game.stats },
      winsCount: this.winsCount,
      musicMuted: this.audio.musicMuted,
      voiceMuted: this.audio.voiceMuted,
      sfxMuted: this.audio.sfxMuted,
    };
  }

  private emitHud(): void {
    this.onHudUpdate(this.getHudSnapshot());
  }

  private loop(timestamp: number): void {
    if (!this.lastTime) this.lastTime = timestamp;
    const rawDt = Math.min(0.05, (timestamp - this.lastTime) / 1000);
    this.lastTime = timestamp;

    let combatLevel = 0;
    if (this.game.running && !this.game.paused && !this.game.over) {
      const simDt = rawDt * this.game.gameSpeed;
      this.game.elapsed += simDt;
      this.updateCamera(rawDt);
      this.updateFactionEconomyAndQueue(this.game.left, simDt);
      this.updateFactionEconomyAndQueue(this.game.right, simDt);
      this.updateAI(simDt);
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
      for (const c of this.clouds) {
        c.x += c.speed * rawDt * 0.6;
        if (c.x > WORLD_WIDTH + 120) c.x = -140;
      }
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
      this.game.paused || !this.game.running || this.game.over,
      combatLevel,
      rawDt
    );

    renderBattlefield(
      this.mainCtx,
      this.game,
      this.viewW,
      this.viewH,
      this.groundY,
      this.clouds,
      this.trees,
      timestamp
    );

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
