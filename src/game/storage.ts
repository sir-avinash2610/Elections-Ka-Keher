import {
  AchievementDef,
  AchievementId,
  BannerId,
  BannerSkinDef,
  CampaignProgress,
  Difficulty,
  ElectionEventDef,
  MatchStats,
  PaletteId,
  TroopPaletteDef,
  UnitClass,
  UnitRole,
} from './types';

export const CAMPAIGN_STORAGE_KEY = 'age_of_elections_campaign_v2';
const LEGACY_WINS_KEY = 'age_of_elections_wins_v1';

export const ELECTION_EVENTS: ElectionEventDef[] = [
  {
    id: 'freebie',
    title: 'Freebie Storm',
    badge: '💰',
    effectText: '+12g/s Bonus Rain',
    duration: 10,
    accentColor: '#fbbf24',
  },
  {
    id: 'power_cut',
    title: 'Power Cut',
    badge: '⚡',
    effectText: 'Turrets -25% Speed',
    duration: 10,
    accentColor: '#94a3b8',
  },
  {
    id: 'viral',
    title: 'Viral Meme Wave',
    badge: '🔥',
    effectText: '2× XP Everywhere',
    duration: 12,
    accentColor: '#f472b6',
  },
  {
    id: 'exit_poll',
    title: 'Exit Poll Surge',
    badge: '📊',
    effectText: '+30% Train & Move',
    duration: 12,
    accentColor: '#2dd4bf',
  },
  {
    id: 'rally',
    title: 'Mega Rally Rush',
    badge: '📢',
    effectText: '+35% Hero & Ult Charge',
    duration: 10,
    accentColor: '#a78bfa',
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_win', title: 'First Mandate', description: 'Win your first match', icon: '🏆' },
  { id: 'streak_3', title: 'Hat-Trick Wave', description: 'Win 3 matches in a row', icon: '🔥' },
  { id: 'hard_win', title: 'Strong Majority', description: 'Win on Hard or Impossible', icon: '🛡️' },
  { id: 'impossible_win', title: 'Absolute Sweep', description: 'Win on Impossible mode', icon: '👑' },
  { id: 'boss_slayer', title: 'Rath Breaker', description: 'Defeat 2+ Bosses in 1 match', icon: '💥' },
  { id: 'booth_master', title: 'Booth King', description: 'Hold Booth 60s+ in 1 match', icon: '🚩' },
  { id: 'speed_runner', title: 'Blitz Campaign', description: 'Win in under 3:00', icon: '⏱️' },
  { id: 'ult_master', title: 'Sky Sweeper', description: 'Score 10+ Ult kills in 1 match', icon: '⚡' },
];

export const BANNER_SKINS: BannerSkinDef[] = [
  {
    id: 'default',
    name: 'Classic Saffron',
    unlockDiff: null,
    primary: 0xf59e0b,
    secondary: 0xb45309,
    emblem: '🚩',
    swatch: 'from-amber-400 to-orange-700',
  },
  {
    id: 'lotus',
    name: 'Victory Lotus',
    unlockDiff: 'normal',
    primary: 0x10b981,
    secondary: 0xfbbf24,
    emblem: '🪷',
    swatch: 'from-emerald-400 via-teal-500 to-amber-400',
  },
  {
    id: 'imperial',
    name: 'Imperial Crimson',
    unlockDiff: 'hard',
    primary: 0xe11d48,
    secondary: 0xfde047,
    emblem: '🛡️',
    swatch: 'from-rose-500 via-red-600 to-yellow-400',
  },
  {
    id: 'champion',
    name: 'Golden Champion',
    unlockDiff: 'impossible',
    primary: 0xfbbf24,
    secondary: 0xf8fafc,
    emblem: '👑',
    swatch: 'from-yellow-200 via-amber-400 to-zinc-800',
  },
];

export const TROOP_PALETTES: TroopPaletteDef[] = [
  {
    id: 'default',
    name: 'Standard Guard',
    unlockDiff: null,
    primary: 0xf97316,
    secondary: 0xfef3c7,
    accent: 0xfbbf24,
    dark: 0x7c2d12,
    swatch: 'from-orange-500 to-amber-200',
  },
  {
    id: 'emerald_gold',
    name: 'Emerald & Gold',
    unlockDiff: 'normal',
    primary: 0x059669,
    secondary: 0xecfdf5,
    accent: 0xfbbf24,
    dark: 0x064e3b,
    swatch: 'from-emerald-600 to-amber-300',
  },
  {
    id: 'royal_amethyst',
    name: 'Royal Amethyst',
    unlockDiff: 'hard',
    primary: 0x9333ea,
    secondary: 0xf5d0fe,
    accent: 0xf472b6,
    dark: 0x3b0764,
    swatch: 'from-purple-600 to-pink-400',
  },
  {
    id: 'obsidian_elite',
    name: 'Obsidian Elite',
    unlockDiff: 'impossible',
    primary: 0x18181b,
    secondary: 0xe4e4e7,
    accent: 0xfbbf24,
    dark: 0x09090b,
    swatch: 'from-zinc-900 via-zinc-600 to-amber-400',
  },
];

export function getUnitRole(cls: UnitClass): UnitRole {
  if (cls === 'heavy') return 'TANK';
  if (cls === 'siege') return 'SIEGE';
  if (cls === 'ranged' || cls === 'special') return 'RANGED';
  return 'MELEE';
}

export function getRoleCounterLabel(role: UnitRole): string {
  switch (role) {
    case 'MELEE':
      return '1.5× vs Ranged';
    case 'RANGED':
      return '0.5× vs Tank';
    case 'TANK':
      return 'Resists Ranged (0.5×)';
    case 'SIEGE':
      return '1.75× vs Base/Turret';
  }
}

export function getBannerDef(id: BannerId): BannerSkinDef {
  return BANNER_SKINS.find((b) => b.id === id) ?? BANNER_SKINS[0];
}

export function getPaletteDef(id: PaletteId): TroopPaletteDef {
  return TROOP_PALETTES.find((p) => p.id === id) ?? TROOP_PALETTES[0];
}

export function getDefaultCampaignProgress(): CampaignProgress {
  let legacyWins = 0;
  try {
    const raw = window.localStorage.getItem(LEGACY_WINS_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    if (Number.isFinite(parsed) && parsed > 0) legacyWins = parsed;
  } catch {
    // Ignore storage read errors
  }
  return {
    winsByDiff: { normal: legacyWins, hard: 0, impossible: 0 },
    bestTimes: { normal: null, hard: null, impossible: null },
    unlockedBanners: legacyWins > 0 ? ['default', 'lotus'] : ['default'],
    unlockedPalettes: legacyWins > 0 ? ['default', 'emerald_gold'] : ['default'],
    equippedBanner: 'default',
    equippedPalette: 'default',
    currentStreak: 0,
    bestStreak: 0,
    unlockedAchievements: legacyWins > 0 ? ['first_win'] : [],
    endlessBestWave: 0,
    endlessBestKills: 0,
    endlessBestTime: 0,
  };
}

export function loadCampaignProgress(): CampaignProgress {
  try {
    const raw = window.localStorage.getItem(CAMPAIGN_STORAGE_KEY);
    if (!raw) return getDefaultCampaignProgress();
    const parsed = JSON.parse(raw) as Partial<CampaignProgress>;
    const def = getDefaultCampaignProgress();
    return {
      winsByDiff: {
        normal: Number(parsed.winsByDiff?.normal ?? def.winsByDiff.normal) || 0,
        hard: Number(parsed.winsByDiff?.hard ?? 0) || 0,
        impossible: Number(parsed.winsByDiff?.impossible ?? 0) || 0,
      },
      bestTimes: {
        normal: typeof parsed.bestTimes?.normal === 'number' ? parsed.bestTimes.normal : null,
        hard: typeof parsed.bestTimes?.hard === 'number' ? parsed.bestTimes.hard : null,
        impossible:
          typeof parsed.bestTimes?.impossible === 'number' ? parsed.bestTimes.impossible : null,
      },
      unlockedBanners: Array.isArray(parsed.unlockedBanners) && parsed.unlockedBanners.length > 0
        ? Array.from(new Set<BannerId>(['default', ...parsed.unlockedBanners]))
        : def.unlockedBanners,
      unlockedPalettes: Array.isArray(parsed.unlockedPalettes) && parsed.unlockedPalettes.length > 0
        ? Array.from(new Set<PaletteId>(['default', ...parsed.unlockedPalettes]))
        : def.unlockedPalettes,
      equippedBanner: parsed.equippedBanner ?? 'default',
      equippedPalette: parsed.equippedPalette ?? 'default',
      currentStreak: Number(parsed.currentStreak ?? 0) || 0,
      bestStreak: Number(parsed.bestStreak ?? 0) || 0,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? Array.from(new Set<AchievementId>(parsed.unlockedAchievements))
        : def.unlockedAchievements,
      endlessBestWave: Number(parsed.endlessBestWave ?? 0) || 0,
      endlessBestKills: Number(parsed.endlessBestKills ?? 0) || 0,
      endlessBestTime: Number(parsed.endlessBestTime ?? 0) || 0,
    };
  } catch {
    return getDefaultCampaignProgress();
  }
}

export function saveCampaignProgress(progress: CampaignProgress): void {
  try {
    window.localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota failures
  }
}

export function getTotalWins(progress: CampaignProgress): number {
  return progress.winsByDiff.normal + progress.winsByDiff.hard + progress.winsByDiff.impossible;
}

export function recordCampaignVictory(
  current: CampaignProgress,
  diff: Difficulty,
  durationSec: number,
  matchStats?: MatchStats
): {
  next: CampaignProgress;
  isNewBestTime: boolean;
  newlyUnlockedLabel: string | null;
  newlyUnlockedAchievements: string[];
} {
  const prevBest = current.bestTimes[diff];
  const isNewBestTime = prevBest === null || durationSec < prevBest;
  const nextBanners = new Set<BannerId>(current.unlockedBanners);
  const nextPalettes = new Set<PaletteId>(current.unlockedPalettes);
  const nextAchievements = new Set<AchievementId>(current.unlockedAchievements);
  const unlockedNames: string[] = [];
  const newAchNames: string[] = [];

  const grantAch = (id: AchievementId) => {
    if (!nextAchievements.has(id)) {
      nextAchievements.add(id);
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) newAchNames.push(def.title);
    }
  };

  if (diff === 'normal' || diff === 'hard' || diff === 'impossible') {
    if (!nextBanners.has('lotus')) {
      nextBanners.add('lotus');
      unlockedNames.push('Victory Lotus Banner');
    }
    if (!nextPalettes.has('emerald_gold')) {
      nextPalettes.add('emerald_gold');
      unlockedNames.push('Emerald & Gold Palette');
    }
  }
  if (diff === 'hard' || diff === 'impossible') {
    if (!nextBanners.has('imperial')) {
      nextBanners.add('imperial');
      unlockedNames.push('Imperial Crimson Banner');
    }
    if (!nextPalettes.has('royal_amethyst')) {
      nextPalettes.add('royal_amethyst');
      unlockedNames.push('Royal Amethyst Palette');
    }
    grantAch('hard_win');
  }
  if (diff === 'impossible') {
    if (!nextBanners.has('champion')) {
      nextBanners.add('champion');
      unlockedNames.push('Golden Champion Banner');
    }
    if (!nextPalettes.has('obsidian_elite')) {
      nextPalettes.add('obsidian_elite');
      unlockedNames.push('Obsidian Elite Palette');
    }
    grantAch('impossible_win');
  }

  const nextStreak = (current.currentStreak || 0) + 1;
  const nextBestStreak = Math.max(current.bestStreak || 0, nextStreak);
  grantAch('first_win');
  if (nextStreak >= 3) grantAch('streak_3');
  if (durationSec < 180) grantAch('speed_runner');
  if (matchStats) {
    if (matchStats.bossesDefeated >= 2) grantAch('boss_slayer');
    if (matchStats.boothControlSec >= 60) grantAch('booth_master');
    if (matchStats.ultKills >= 10) grantAch('ult_master');
  }

  const next: CampaignProgress = {
    winsByDiff: {
      ...current.winsByDiff,
      [diff]: (current.winsByDiff[diff] || 0) + 1,
    },
    bestTimes: {
      ...current.bestTimes,
      [diff]: isNewBestTime ? durationSec : prevBest,
    },
    unlockedBanners: Array.from(nextBanners),
    unlockedPalettes: Array.from(nextPalettes),
    equippedBanner: current.equippedBanner,
    equippedPalette: current.equippedPalette,
    currentStreak: nextStreak,
    bestStreak: nextBestStreak,
    unlockedAchievements: Array.from(nextAchievements),
    endlessBestWave: current.endlessBestWave || 0,
    endlessBestKills: current.endlessBestKills || 0,
    endlessBestTime: current.endlessBestTime || 0,
  };
  saveCampaignProgress(next);

  return {
    next,
    isNewBestTime,
    newlyUnlockedLabel: unlockedNames.length > 0 ? unlockedNames.join(' + ') : null,
    newlyUnlockedAchievements: newAchNames,
  };
}

export function recordCampaignDefeat(
  current: CampaignProgress,
  matchStats?: MatchStats
): { next: CampaignProgress; newlyUnlockedAchievements: string[] } {
  const nextAchievements = new Set<AchievementId>(current.unlockedAchievements);
  const newAchNames: string[] = [];
  const grantAch = (id: AchievementId) => {
    if (!nextAchievements.has(id)) {
      nextAchievements.add(id);
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) newAchNames.push(def.title);
    }
  };
  if (matchStats) {
    if (matchStats.bossesDefeated >= 2) grantAch('boss_slayer');
    if (matchStats.boothControlSec >= 60) grantAch('booth_master');
    if (matchStats.ultKills >= 10) grantAch('ult_master');
  }

  const next: CampaignProgress = {
    ...current,
    currentStreak: 0,
    unlockedAchievements: Array.from(nextAchievements),
  };
  saveCampaignProgress(next);
  return { next, newlyUnlockedAchievements: newAchNames };
}

export function recordEndlessRun(
  current: CampaignProgress,
  wavesCleared: number,
  enemiesDefeated: number,
  durationSec: number,
  matchStats?: MatchStats
): { next: CampaignProgress; isNewBestWave: boolean; newlyUnlockedAchievements: string[] } {
  const prevBestWave = current.endlessBestWave || 0;
  const isNewBestWave = wavesCleared > prevBestWave;
  const nextAchievements = new Set<AchievementId>(current.unlockedAchievements);
  const newAchNames: string[] = [];
  const grantAch = (id: AchievementId) => {
    if (!nextAchievements.has(id)) {
      nextAchievements.add(id);
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) newAchNames.push(def.title);
    }
  };
  if (matchStats) {
    if (matchStats.bossesDefeated >= 2) grantAch('boss_slayer');
    if (matchStats.boothControlSec >= 60) grantAch('booth_master');
    if (matchStats.ultKills >= 10) grantAch('ult_master');
  }
  const next: CampaignProgress = {
    ...current,
    endlessBestWave: Math.max(prevBestWave, wavesCleared),
    endlessBestKills: Math.max(current.endlessBestKills || 0, enemiesDefeated),
    endlessBestTime: Math.max(current.endlessBestTime || 0, durationSec),
    unlockedAchievements: Array.from(nextAchievements),
  };
  saveCampaignProgress(next);
  return { next, isNewBestWave, newlyUnlockedAchievements: newAchNames };
}
