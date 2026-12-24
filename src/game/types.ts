export type Side = 'left' | 'right';
export type CharacterId = 'modi' | 'rahul' | 'kejriwal';
export type UnitClass = 'melee' | 'ranged' | 'heavy' | 'siege' | 'special';
export type UnitRole = 'MELEE' | 'RANGED' | 'TANK' | 'SIEGE';
export type BossType = 'rath' | 'media_mech';
export type CameraPreset = 'manual' | 'my_base' | 'frontline' | 'enemy_base' | 'zoom_out';
export type CustomAudioSlot = 'evolve' | 'ultimate' | 'kejriwal' | 'victory';
export type BannerId = 'default' | 'lotus' | 'imperial' | 'champion';
export type PaletteId = 'default' | 'emerald_gold' | 'royal_amethyst' | 'obsidian_elite';
export type ElectionEventId = 'freebie' | 'power_cut' | 'viral' | 'exit_poll' | 'rally';
export type AchievementId =
  | 'first_win'
  | 'streak_3'
  | 'hard_win'
  | 'impossible_win'
  | 'boss_slayer'
  | 'booth_master'
  | 'speed_runner'
  | 'ult_master';
export type HeroMode = 'melee' | 'archery';
export type ProjectileType =
  | 'paper'
  | 'arrow'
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
export type GameMode = 'campaign' | 'endless';
export type GameSpeed = 1 | 2 | 3;
export type WeatherType = 'dust' | 'embers' | 'breeze' | 'rain' | 'neon' | 'starlight';

export type BaseArchStyle =
  | 'fort'
  | 'castle'
  | 'mansion'
  | 'citadel'
  | 'studio'
  | 'smart_fort'
  | 'orbital_base'
  | 'star_castle';

export type SkyUltType =
  | 'volcano'
  | 'firestorm'
  | 'lightning'
  | 'air_missiles'
  | 'drone_lasers'
  | 'orbital_railgun'
  | 'drop_pods'
  | 'alien_invasion';

export type RunStyle = 'sprint' | 'march' | 'stomp' | 'wheel' | 'hover' | 'glide';
export type AttackStyle = 'smash' | 'cleave' | 'jab' | 'flurry' | 'bow' | 'sling' | 'rifle' | 'cannon' | 'beam';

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
  baseArch: BaseArchStyle;
  ultType: SkyUltType;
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
  heroStar: number;
  heroMode: HeroMode;
  slotsUnlocked: [boolean, boolean, boolean, boolean];
  turrets: [TurretState | null, TurretState | null, TurretState | null, TurretState | null];
  queue: QueueItem[];
  queueTimer: number;
  ultCooldown: number;
  ultMaxCooldown: number;
  heroCooldown: number;
  heroMaxCooldown: number;
  repairCooldown: number;
  repairMaxCooldown: number;
  leaderCheer: number;
  goldDripAccum: number;
  aiDecisionTimer?: number;
  kejriwalTimer?: number;
  bossTimer?: number;
  bossCount?: number;
}

export interface UnitEntity {
  id: number;
  side: Side;
  dir: 1 | -1;
  x: number;
  y: number;
  def: UnitDef;
  role: UnitRole;
  age: number;
  starLevel: number;
  isSpecial: boolean;
  isHero?: boolean;
  heroId?: CharacterId;
  heroMode?: HeroMode;
  heroTimer?: number;
  heroMaxTimer?: number;
  auraRadius?: number;
  isBoss?: boolean;
  bossType?: BossType;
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
  buffed?: boolean;
  _deadProcessed?: boolean;
}

export interface PollingBoothState {
  x: number;
  radius: number;
  owner: Side | null;
  progress: number; // -1 = right, 0 = neutral, +1 = left
  contested: boolean;
  dripTimer: number;
  leftControlSec: number;
}

export interface DeathTumble {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotZ: number;
  vRot: number;
  side: Side;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface Projectile {
  id: number;
  side: Side;
  sourceRole: UnitRole | 'TURRET';
  sourceUnitName: string;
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

export interface SkyHazardEntity {
  id: number;
  side: Side;
  ultType: SkyUltType;
  age: number;
  startX: number;
  targetX: number;
  targetZ: number;
  startY: number;
  delay: number;
  duration: number;
  elapsed: number;
  dmg: number;
  radius: number;
  color: string;
  impacted: boolean;
}

export interface UltEffect {
  side: Side;
  ultType: SkyUltType;
  age: number;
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

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  opacity: number;
  isBubble?: boolean;
}

export interface BannerSkinDef {
  id: BannerId;
  name: string;
  unlockDiff: Difficulty | null;
  primary: number;
  secondary: number;
  emblem: string;
  swatch: string;
}

export interface TroopPaletteDef {
  id: PaletteId;
  name: string;
  unlockDiff: Difficulty | null;
  primary: number;
  secondary: number;
  accent: number;
  dark: number;
  swatch: string;
}

export interface ElectionEventDef {
  id: ElectionEventId;
  title: string;
  badge: string;
  effectText: string;
  duration: number;
  accentColor: string;
}

export interface ActiveElectionEvent {
  id: ElectionEventId;
  title: string;
  badge: string;
  effectText: string;
  accentColor: string;
  remaining: number;
  duration: number;
}

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  icon: string;
}

export interface CampaignProgress {
  winsByDiff: Record<Difficulty, number>;
  bestTimes: Record<Difficulty, number | null>;
  unlockedBanners: BannerId[];
  unlockedPalettes: PaletteId[];
  equippedBanner: BannerId;
  equippedPalette: PaletteId;
  currentStreak: number;
  bestStreak: number;
  unlockedAchievements: AchievementId[];
  endlessBestWave: number;
  endlessBestKills: number;
  endlessBestTime: number;
}

export interface MatchStats {
  unitsSpawned: number;
  enemiesDefeated: number;
  goldEarned: number;
  highestAge: number;
  ultKills: number;
  bossesDefeated: number;
  boothControlSec: number;
  topUnitName: string;
  topUnitDamage: number;
  isNewBestTime: boolean;
  isNewBestWave: boolean;
  wavesCleared: number;
  newlyUnlockedLabel: string | null;
  newlyUnlockedAchievements: string[];
}

export interface ActiveBossHud {
  name: string;
  bossType: BossType;
  hp: number;
  maxHp: number;
}

export interface GameWorldState {
  running: boolean;
  paused: boolean;
  collapsing: boolean;
  collapseSide: Side | null;
  collapseTimer: number;
  collapseDuration: number;
  over: boolean;
  winner: Side | null;
  difficulty: Difficulty;
  gameMode: GameMode;
  waveNumber: number;
  waveTimer: number;
  waveSpawnRemaining: number;
  waveSpawnTick: number;
  gameSpeed: GameSpeed;
  cameraPreset: CameraPreset;
  elapsed: number;
  cameraX: number;
  screenShake: number;
  selectedSlot: number;
  left: FactionState;
  right: FactionState;
  booth: PollingBoothState;
  units: UnitEntity[];
  deathTumbles: DeathTumble[];
  projectiles: Projectile[];
  particles: Particle[];
  weatherParticles: WeatherParticle[];
  scorchMarks: ScorchMark[];
  shockwaves: Shockwave[];
  floatTexts: FloatText[];
  ultEffects: UltEffect[];
  skyHazards: SkyHazardEntity[];
  speechBubbles: SpeechBubble[];
  stats: MatchStats;
  damageByUnit: Record<string, number>;
  killsByUnit: Record<string, number>;
  equippedBanner: BannerId;
  equippedPalette: PaletteId;
  activeEvent: ActiveElectionEvent | null;
  nextEventTimer: number;
  lastEventId: ElectionEventId | null;
}

export interface MemeToast {
  id: number;
  character: CharacterId;
  text: string;
}

export interface HudSnapshot {
  phase: 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'COLLAPSING' | 'GAME_OVER';
  winner: Side | null;
  difficulty: Difficulty;
  gameMode: GameMode;
  waveNumber: number;
  gameSpeed: GameSpeed;
  cameraPreset: CameraPreset;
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
  heroCooldown: number;
  heroMaxCooldown: number;
  heroActiveTime: number;
  heroActiveMax: number;
  heroStar: number;
  heroMode: HeroMode;
  heroUpgradeCost: number | null;
  boothOwner: Side | null;
  boothProgress: number;
  boothContested: boolean;
  activeBoss: ActiveBossHud | null;
  activeEvent: ActiveElectionEvent | null;
  repairCost: number;
  repairCooldown: number;
  repairMaxCooldown: number;
  stats: MatchStats;
  winsCount: number;
  campaign: CampaignProgress;
  musicMuted: boolean;
  voiceMuted: boolean;
  sfxMuted: boolean;
}
