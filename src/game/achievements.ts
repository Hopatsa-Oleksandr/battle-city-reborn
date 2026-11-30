import { MatchEndPayload, MatchStatDelta } from './types';

export interface AchievementStats {
  totalKills: number;
  heavyKills: number;
  missileKills: number;
  bonusesCollected: number;
  completedLevelIds: number[];
  perfectLevelIds: number[];
  maxStarReached: boolean;
  empUsed: number;
  coopVictories: number;
  totalScore: number;
}

export interface AchievementUnlockRecord {
  id: string;
  unlockedAt: string; // ISO date
}

export interface AchievementsStore {
  stats: AchievementStats;
  unlocked: Record<string, string>; // achievementId -> ISO timestamp
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: 'combat' | 'mastery' | 'tactics';
  target: number;
  getProgress: (stats: AchievementStats) => number;
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first_blood',
    title: 'Боевое крещение',
    description: 'Уничтожить первый вражеский танк.',
    category: 'combat',
    target: 1,
    getProgress: (s) => Math.min(1, s.totalKills),
  },
  {
    id: 'hunter_100',
    title: 'Охотник за броней',
    description: 'Уничтожить 100 вражеских танков.',
    category: 'combat',
    target: 100,
    getProgress: (s) => Math.min(100, s.totalKills),
  },
  {
    id: 'destroyer_500',
    title: 'Стальной ураган',
    description: 'Уничтожить 500 вражеских танков за все бои.',
    category: 'combat',
    target: 500,
    getProgress: (s) => Math.min(500, s.totalKills),
  },
  {
    id: 'juggernaut_slayer',
    title: 'Гроза Джаггернаутов',
    description: 'Уничтожить 25 тяжелых танков «Джаггернаут».',
    category: 'combat',
    target: 25,
    getProgress: (s) => Math.min(25, s.heavyKills),
  },
  {
    id: 'missile_ace',
    title: 'Ракетный ас',
    description: 'Уничтожить 20 врагов самонаводящимися ракетами.',
    category: 'tactics',
    target: 20,
    getProgress: (s) => Math.min(20, s.missileKills),
  },
  {
    id: 'perfect_1',
    title: 'Безупречная броня',
    description: 'Пройти любой уровень без потери HP.',
    category: 'mastery',
    target: 1,
    getProgress: (s) => Math.min(1, s.perfectLevelIds.length),
  },
  {
    id: 'perfect_10',
    title: 'Неприступный экипаж',
    description: 'Пройти 10 уровней без потери HP.',
    category: 'mastery',
    target: 10,
    getProgress: (s) => Math.min(10, s.perfectLevelIds.length),
  },
  {
    id: 'max_upgrade',
    title: 'Максимальный калибр',
    description: 'Прокачать танк до 4-го уровня Звезды (бронебойные снаряды).',
    category: 'tactics',
    target: 1,
    getProgress: (s) => (s.maxStarReached ? 1 : 0),
  },
  {
    id: 'bonus_collector',
    title: 'Тактический трофей',
    description: 'Подобрать 30 боевых бонусов на поле боя.',
    category: 'tactics',
    target: 30,
    getProgress: (s) => Math.min(30, s.bonusesCollected),
  },
  {
    id: 'campaign_master',
    title: 'Герой Штаба',
    description: 'Пройти все 30 уровней кампании.',
    category: 'mastery',
    target: 30,
    getProgress: (s) => Math.min(30, s.completedLevelIds.length),
  },
];

export const DEFAULT_ACHIEVEMENTS_STORE: AchievementsStore = {
  stats: {
    totalKills: 0,
    heavyKills: 0,
    missileKills: 0,
    bonusesCollected: 0,
    completedLevelIds: [],
    perfectLevelIds: [],
    maxStarReached: false,
    empUsed: 0,
    coopVictories: 0,
    totalScore: 0,
  },
  unlocked: {},
};

const ACHIEVEMENTS_KEY = 'bcr_achievements_v1';

export function loadAchievementsStore(): AchievementsStore {
  try {
    const raw = window.localStorage.getItem(ACHIEVEMENTS_KEY);
    if (!raw) {
      return {
        stats: { ...DEFAULT_ACHIEVEMENTS_STORE.stats },
        unlocked: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<AchievementsStore>;
    const st = parsed.stats ?? ({} as Partial<AchievementStats>);
    const cleanIds = (arr: unknown): number[] =>
      Array.isArray(arr)
        ? Array.from(
            new Set(
              arr.filter(
                (n): n is number => typeof n === 'number' && n >= 1 && n <= 30
              )
            )
          ).sort((a, b) => a - b)
        : [];

    const store: AchievementsStore = {
      stats: {
        totalKills: typeof st.totalKills === 'number' ? Math.max(0, st.totalKills) : 0,
        heavyKills: typeof st.heavyKills === 'number' ? Math.max(0, st.heavyKills) : 0,
        missileKills: typeof st.missileKills === 'number' ? Math.max(0, st.missileKills) : 0,
        bonusesCollected:
          typeof st.bonusesCollected === 'number' ? Math.max(0, st.bonusesCollected) : 0,
        completedLevelIds: cleanIds(st.completedLevelIds),
        perfectLevelIds: cleanIds(st.perfectLevelIds),
        maxStarReached: Boolean(st.maxStarReached),
        empUsed: typeof st.empUsed === 'number' ? Math.max(0, st.empUsed) : 0,
        coopVictories:
          typeof st.coopVictories === 'number' ? Math.max(0, st.coopVictories) : 0,
        totalScore: typeof st.totalScore === 'number' ? Math.max(0, st.totalScore) : 0,
      },
      unlocked:
        parsed.unlocked && typeof parsed.unlocked === 'object'
          ? { ...parsed.unlocked }
          : {},
    };
    return store;
  } catch {
    return {
      stats: { ...DEFAULT_ACHIEVEMENTS_STORE.stats },
      unlocked: {},
    };
  }
}

export function saveAchievementsStore(store: AchievementsStore): void {
  try {
    window.localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

function evaluateUnlocks(store: AchievementsStore): {
  nextStore: AchievementsStore;
  newlyUnlocked: AchievementDefinition[];
} {
  const newlyUnlocked: AchievementDefinition[] = [];
  const nextUnlocked = { ...store.unlocked };
  const nowIso = new Date().toISOString();

  for (const def of ACHIEVEMENTS) {
    if (nextUnlocked[def.id]) continue;
    if (def.getProgress(store.stats) >= def.target) {
      nextUnlocked[def.id] = nowIso;
      newlyUnlocked.push(def);
    }
  }

  return {
    nextStore: {
      stats: store.stats,
      unlocked: nextUnlocked,
    },
    newlyUnlocked,
  };
}

export function applyStatDelta(
  current: AchievementsStore,
  delta: MatchStatDelta
): { nextStore: AchievementsStore; newlyUnlocked: AchievementDefinition[] } {
  const nextStats: AchievementStats = {
    ...current.stats,
    totalKills: current.stats.totalKills + (delta.kills ?? 0),
    heavyKills: current.stats.heavyKills + (delta.heavyKills ?? 0),
    missileKills: current.stats.missileKills + (delta.missileKills ?? 0),
    bonusesCollected: current.stats.bonusesCollected + (delta.bonusesCollected ?? 0),
    maxStarReached: current.stats.maxStarReached || Boolean(delta.reachedMaxStar),
    empUsed: current.stats.empUsed + (delta.empUsed ? 1 : 0),
  };

  const result = evaluateUnlocks({
    stats: nextStats,
    unlocked: current.unlocked,
  });
  saveAchievementsStore(result.nextStore);
  return result;
}

export function applyMatchEndToAchievements(
  current: AchievementsStore,
  payload: MatchEndPayload
): { nextStore: AchievementsStore; newlyUnlocked: AchievementDefinition[] } {
  const completedSet = new Set(current.stats.completedLevelIds);
  const perfectSet = new Set(current.stats.perfectLevelIds);

  if (payload.victory && !payload.isCustom && payload.levelId >= 1 && payload.levelId <= 30) {
    completedSet.add(payload.levelId);
    if (payload.noDamage) {
      perfectSet.add(payload.levelId);
    }
  }

  const nextStats: AchievementStats = {
    ...current.stats,
    completedLevelIds: Array.from(completedSet).sort((a, b) => a - b),
    perfectLevelIds: Array.from(perfectSet).sort((a, b) => a - b),
    coopVictories:
      current.stats.coopVictories +
      (payload.victory && payload.mode !== 'solo' ? 1 : 0),
    totalScore: current.stats.totalScore + Math.max(0, payload.score),
  };

  const result = evaluateUnlocks({
    stats: nextStats,
    unlocked: current.unlocked,
  });
  saveAchievementsStore(result.nextStore);
  return result;
}
