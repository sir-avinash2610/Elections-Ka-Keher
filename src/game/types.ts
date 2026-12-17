export type Side = 'left' | 'right';
export type CharacterId = 'modi' | 'rahul' | 'kejriwal';
export type UnitClass = 'melee' | 'ranged' | 'heavy' | 'siege' | 'special';
export type ProjectileType =
  | 'paper'
  | 'tea'
  | 'flyer'
  | 'sonic'
  | 'flash'
  | 'laser'
  | 'scroll'
  | 'boulder'
  | 'firework'
  | 'shell'
  | 'plasma'
  | 'antimatter';

export type Difficulty = 'normal' | 'hard' | 'impossible';
export type GameSpeed = 1 | 2 | 3;
export type WeatherType = 'dust' | 'embers' | 'breeze' | 'rain' | 'neon' | 'starlight';

export interface EraUiTheme {
  materialLabel: string;
  panelBg: string;
  panelBorder: string;
  trimAccent: string;
  ultGrad: string;
}

export interface TurretDef {
  name: string;
  cost: number;
  dmg: number;
  range: number;
  rate: number;
  projType: ProjectileType;
  color: string;
  arc?: boolean;
  splash?: number;
}

export interface TurretState extends TurretDef {
  age: number;
  cooldown: number;
  angle: number;
  recoil: number;
}

export interface UnitDef {
  name: string;
  class: UnitClass;
  icon: string;
  cost: number;
  hp: number;
  dmg: number;
  speed: number;
  range: number;
  rate: number;
  trainTime: number;
  size: number;
  style: string;
  proj?: ProjectileType;
  arc?: boolean;
  splash?: number;
  baseBonus?: number;
}

export interface AgeConfig {
  name: string;
  xpCost: number | null;
  baseMaxHp: number;
  goldDrip: number;
  skyTop: string;
  skyMid: string;
  skyBot: string;
  groundColor: string;
  weather: WeatherType;
  ultName: string;
  ultColor: string;
  uiTheme: EraUiTheme;
  turret: TurretDef;
  leftUnits: [UnitDef, UnitDef, UnitDef, UnitDef];
  rightUnits: [UnitDef, UnitDef, UnitDef, UnitDef];
}

export interface QueueItem {
  slotIdx: number;
  def: UnitDef;
  age: number;
  starLevel: number;
}

export interface FactionState {
  side: Side;
  gold: number;
  xp: number;
  age: number;
  hp: number;
  maxHp: number;
  unitStars: [number, number, number, number];
  slotsUnlocked: [boolean, boolean, boolean, boolean];
  turrets: [TurretState | null, TurretState | null, TurretState | null, TurretState | null];
  queue: QueueItem[];
  queueTimer: number;
  ultCooldown: number;
  ultMaxCooldown: number;
  repairCooldown: number;
  repairMaxCooldown: number;
  leaderCheer: number;
  goldDripAccum: number;
  aiDecisionTimer?: number;
  kejriwalTimer?: number;
}

export interface UnitEntity {
  id: number;
  side: Side;
  dir: 1 | -1;
  x: number;
  y: number;
  def: UnitDef;
  age: number;
  starLevel: number;
  isSpecial: boolean;
  hp: number;
  maxHp: number;
  dmg: number;
  speed: number;
  atkCooldown: number;
  walkPhase: number;
  isWalking: boolean;
  attackAnim: number;
  hitFlash: number;
  blinkTimer: number;
  _deadProcessed?: boolean;
}

export interface Projectile {
  side: Side;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  dmg: number;
  splash: number;
  baseBonus: number;
  type: ProjectileType;
  color: string;
  life: number;
  trail: Array<{ x: number; y: number }>;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  gravity?: number;
}

export interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

export interface ScorchMark {
  x: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface UltEffect {
  side: Side;
  color: string;
  timer: number;
  duration: number;
}

export interface SpeechBubble {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface MatchStats {
  unitsSpawned: number;
  enemiesDefeated: number;
  goldEarned: number;
  highestAge: number;
}

export interface GameWorldState {
  running: boolean;
  paused: boolean;
  over: boolean;
  winner: Side | null;
  difficulty: Difficulty;
  gameSpeed: GameSpeed;
  elapsed: number;
  cameraX: number;
  screenShake: number;
  selectedSlot: number;
  left: FactionState;
  right: FactionState;
  units: UnitEntity[];
  projectiles: Projectile[];
  particles: Particle[];
  weatherParticles: WeatherParticle[];
  scorchMarks: ScorchMark[];
  shockwaves: Shockwave[];
  floatTexts: FloatText[];
  ultEffects: UltEffect[];
  speechBubbles: SpeechBubble[];
  stats: MatchStats;
}

export interface MemeToast {
  id: number;
  character: CharacterId;
  text: string;
}

export interface HudSnapshot {
  phase: 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
  winner: Side | null;
  difficulty: Difficulty;
  gameSpeed: GameSpeed;
  elapsed: number;
  gold: number;
  xp: number;
  age: number;
  ageName: string;
  nextXpCost: number | null;
  uiTheme: EraUiTheme;
  ultName: string;
  leftHp: number;
  leftMaxHp: number;
  rightHp: number;
  rightMaxHp: number;
  roster: [UnitDef, UnitDef, UnitDef, UnitDef];
  unitStars: [number, number, number, number];
  queueIcons: string[];
  queueProgressPct: number;
  selectedSlot: number;
  slotsUnlocked: [boolean, boolean, boolean, boolean];
  turretSlots: Array<{ age: number; cost: number; name: string } | null>;
  currentAgeTurret: TurretDef;
  ultCooldown: number;
  ultMaxCooldown: number;
  repairCost: number;
  repairCooldown: number;
  repairMaxCooldown: number;
  stats: MatchStats;
  winsCount: number;
  musicMuted: boolean;
  voiceMuted: boolean;
  sfxMuted: boolean;
}
