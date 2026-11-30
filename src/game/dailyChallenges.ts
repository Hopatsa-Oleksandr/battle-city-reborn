import {
  DailyBonusLoadout,
  MatchEndPayload,
  MatchStatDelta,
  TankSkinId,
} from './types';

export type DailyMetric =
  | 'kills'
  | 'heavyKills'
  | 'missileKills'
  | 'bonuses'
  | 'victories'
  | 'noDamageVictories'
  | 'score';

export type DailyRewardKind = 'missiles' | 'shield' | 'star_boost';

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  metric: DailyMetric;
  target: number;
  progress: number;
  claimed: boolean;
  rewardKind: DailyRewardKind;
  rewardLabel: string;
}

export interface TankSkinConfig {
  id: TankSkinId;
  name: string;
  requirementText: string;
  requiredDailyCompleted: number;
  hullMain: string;
  hullLight: string;
  hullDark: string;
  turretColor: string;
  accent: string;
}

export const TANK_SKINS: TankSkinConfig[] = [
  {
    id: 'default_cyan',
    name: 'Тактический Циан',
    requirementText: 'Доступен изначально',
    requiredDailyCompleted: 0,
    hullMain: '#0284C7',
    hullLight: '#38BDF8',
    hullDark: '#0C4A6E',
    turretColor: '#06B6D4',
    accent: '#CFFAFE',
  },
  {
    id: 'emerald_viper',
    name: 'Изумрудный Штурм',
    requirementText: 'Выполнить 1 ежедневное испытание',
    requiredDailyCompleted: 1,
    hullMain: '#059669',
    hullLight: '#34D399',
    hullDark: '#064E3B',
    turretColor: '#10B981',
    accent: '#D1FAE5',
  },
  {
    id: 'arctic_titan',
    name: 'Арктический Титан',
    requirementText: 'Выполнить 3 ежедневных испытания',
    requiredDailyCompleted: 3,
    hullMain: '#64748B',
    hullLight: '#E2E8F0',
    hullDark: '#1E293B',
    turretColor: '#94A3B8',
    accent: '#F8FAFC',
  },
  {
    id: 'crimson_guard',
    name: 'Багровая Гвардия',
    requirementText: 'Выполнить 6 ежедневных испытаний',
    requiredDailyCompleted: 6,
    hullMain: '#BE123C',
    hullLight: '#FB7185',
    hullDark: '#4C0519',
    turretColor: '#E11D48',
    accent: '#FFE4E6',
  },
  {
    id: 'royal_gold',
    name: 'Золотой Командир',
    requirementText: 'Выполнить 10 ежедневных испытаний',
    requiredDailyCompleted: 10,
    hullMain: '#B45309',
    hullLight: '#FCD34D',
    hullDark: '#451A03',
    turretColor: '#D97706',
    accent: '#FEF3C7',
  },
];

export function getTankSkinConfig(skinId: TankSkinId): TankSkinConfig {
  return TANK_SKINS.find((s) => s.id === skinId) ?? TANK_SKINS[0];
}

export interface DailyChallengesStore {
  dateKey: string; // YYYY-MM-DD local date
  challenges: DailyChallenge[];
  totalCompleted: number;
  streakDays: number;
  lastCompletedDate: string | null;
  // Consumable tactical reserves earned from daily rewards
  reserves: {
    missiles: number; // +2 missiles per charge
    shield: number; // +8s starting shield per charge
    starBoost: number; // start at Star Lvl 2 per charge
  };
  useReservesInBattle: boolean;
  selectedSkin: TankSkinId;
}

const DAILY_STORAGE_KEY = 'bcr_daily_challenges_v1';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

interface ChallengeTemplate {
  key: string;
  title: string;
  description: string;
  metric: DailyMetric;
  target: number;
  rewardKind: DailyRewardKind;
  rewardLabel: string;
}

const DAILY_POOL: ChallengeTemplate[] = [
  {
    key: 'kills_50',
    title: 'Огневой рубеж',
    description: 'Уничтожить 50 вражеских танков сегодня.',
    metric: 'kills',
    target: 50,
    rewardKind: 'missiles',
    rewardLabel: '+1 заряд: +2 ракеты на старте боя',
  },
  {
    key: 'kills_25',
    title: 'Зачистка сектора',
    description: 'Уничтожить 25 вражеских танков за сегодня.',
    metric: 'kills',
    target: 25,
    rewardKind: 'missiles',
    rewardLabel: '+1 заряд: +2 ракеты на старте боя',
  },
  {
    key: 'no_damage_3',
    title: 'Броня без царапин',
    description: 'Пройти 3 уровня без потери HP сегодня.',
    metric: 'noDamageVictories',
    target: 3,
    rewardKind: 'star_boost',
    rewardLabel: '+1 заряд: старт со Звездой Ур.2',
  },
  {
    key: 'no_damage_1',
    title: 'Чистая операция',
    description: 'Пройти 1 уровень без потери HP сегодня.',
    metric: 'noDamageVictories',
    target: 1,
    rewardKind: 'shield',
    rewardLabel: '+1 заряд: Энергощит +8с на старте',
  },
  {
    key: 'heavy_6',
    title: 'Охота на гигантов',
    description: 'Уничтожить 6 тяжелых Джаггернаутов сегодня.',
    metric: 'heavyKills',
    target: 6,
    rewardKind: 'star_boost',
    rewardLabel: '+1 заряд: старт со Звездой Ур.2',
  },
  {
    key: 'missile_8',
    title: 'Точное наведение',
    description: 'Уничтожить 8 врагов самонаводящимися ракетами.',
    metric: 'missileKills',
    target: 8,
    rewardKind: 'missiles',
    rewardLabel: '+1 заряд: +2 ракеты на старте боя',
  },
  {
    key: 'bonuses_10',
    title: 'Сбор трофеев',
    description: 'Подобрать 10 боевых бонусов за сегодня.',
    metric: 'bonuses',
    target: 10,
    rewardKind: 'shield',
    rewardLabel: '+1 заряд: Энергощит +8с на старте',
  },
  {
    key: 'victories_3',
    title: 'Победная серия',
    description: 'Успешно пройти 3 уровня за сегодня.',
    metric: 'victories',
    target: 3,
    rewardKind: 'star_boost',
    rewardLabel: '+1 заряд: старт со Звездой Ур.2',
  },
  {
    key: 'score_5000',
    title: 'Высокий счет',
    description: 'Набрать 5 000 очков суммарно за сегодня.',
    metric: 'score',
    target: 5000,
    rewardKind: 'shield',
    rewardLabel: '+1 заряд: Энергощит +8с на старте',
  },
];

export function generateChallengesForDate(dateKey: string): DailyChallenge[] {
  let seed = hashString(`bcr-daily-${dateKey}`);
  const nextRand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Pick 3 challenges with distinct metrics so today's list is always varied
  const shuffled = [...DAILY_POOL].sort(() => nextRand() - 0.5);
  const picked: ChallengeTemplate[] = [];
  const usedMetrics = new Set<DailyMetric>();

  for (const tpl of shuffled) {
    if (usedMetrics.has(tpl.metric)) continue;
    usedMetrics.add(tpl.metric);
    picked.push(tpl);
    if (picked.length === 3) break;
  }

  return picked.map((tpl) => ({
    id: `${dateKey}_${tpl.key}`,
    title: tpl.title,
    description: tpl.description,
    metric: tpl.metric,
    target: tpl.target,
    progress: 0,
    claimed: false,
    rewardKind: tpl.rewardKind,
    rewardLabel: tpl.rewardLabel,
  }));
}

export function loadDailyChallengesStore(): DailyChallengesStore {
  const today = getLocalDateKey();
  try {
    const raw = window.localStorage.getItem(DAILY_STORAGE_KEY);
    if (!raw) {
      const fresh: DailyChallengesStore = {
        dateKey: today,
        challenges: generateChallengesForDate(today),
        totalCompleted: 0,
        streakDays: 0,
        lastCompletedDate: null,
        reserves: { missiles: 0, shield: 0, starBoost: 0 },
        useReservesInBattle: true,
        selectedSkin: 'default_cyan',
      };
      saveDailyChallengesStore(fresh);
      return fresh;
    }

    const parsed = JSON.parse(raw) as Partial<DailyChallengesStore>;
    const sameDay = parsed.dateKey === today && Array.isArray(parsed.challenges) && parsed.challenges.length === 3;

    const totalCompleted =
      typeof parsed.totalCompleted === 'number' ? Math.max(0, parsed.totalCompleted) : 0;
    const unlockedSkins = TANK_SKINS.filter((s) => totalCompleted >= s.requiredDailyCompleted).map(
      (s) => s.id
    );
    const selectedSkin: TankSkinId =
      parsed.selectedSkin && unlockedSkins.includes(parsed.selectedSkin)
        ? parsed.selectedSkin
        : 'default_cyan';

    const store: DailyChallengesStore = {
      dateKey: today,
      challenges: sameDay
        ? (parsed.challenges as DailyChallenge[])
        : generateChallengesForDate(today),
      totalCompleted,
      streakDays: typeof parsed.streakDays === 'number' ? Math.max(0, parsed.streakDays) : 0,
      lastCompletedDate:
        typeof parsed.lastCompletedDate === 'string' ? parsed.lastCompletedDate : null,
      reserves: {
        missiles: Math.max(0, Number(parsed.reserves?.missiles) || 0),
        shield: Math.max(0, Number(parsed.reserves?.shield) || 0),
        starBoost: Math.max(0, Number(parsed.reserves?.starBoost) || 0),
      },
      useReservesInBattle:
        typeof parsed.useReservesInBattle === 'boolean' ? parsed.useReservesInBattle : true,
      selectedSkin,
    };

    if (!sameDay) {
      saveDailyChallengesStore(store);
    }
    return store;
  } catch {
    return {
      dateKey: today,
      challenges: generateChallengesForDate(today),
      totalCompleted: 0,
      streakDays: 0,
      lastCompletedDate: null,
      reserves: { missiles: 0, shield: 0, starBoost: 0 },
      useReservesInBattle: true,
      selectedSkin: 'default_cyan',
    };
  }
}

export function saveDailyChallengesStore(store: DailyChallengesStore): void {
  try {
    window.localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

function ensureCurrentDay(store: DailyChallengesStore): DailyChallengesStore {
  const today = getLocalDateKey();
  if (store.dateKey === today) return store;
  return {
    ...store,
    dateKey: today,
    challenges: generateChallengesForDate(today),
  };
}

export function applyStatDeltaToDaily(
  current: DailyChallengesStore,
  delta: MatchStatDelta
): { nextStore: DailyChallengesStore; newlyCompleted: DailyChallenge[] } {
  const base = ensureCurrentDay(current);
  const newlyCompleted: DailyChallenge[] = [];

  const nextChallenges = base.challenges.map((ch) => {
    let inc = 0;
    if (ch.metric === 'kills') inc = delta.kills ?? 0;
    else if (ch.metric === 'heavyKills') inc = delta.heavyKills ?? 0;
    else if (ch.metric === 'missileKills') inc = delta.missileKills ?? 0;
    else if (ch.metric === 'bonuses') inc = delta.bonusesCollected ?? 0;
    if (inc <= 0) return ch;

    const wasDone = ch.progress >= ch.target;
    const nextProgress = Math.min(ch.target, ch.progress + inc);
    const updated = { ...ch, progress: nextProgress };
    if (!wasDone && nextProgress >= ch.target) {
      newlyCompleted.push(updated);
    }
    return updated;
  });

  const nextStore: DailyChallengesStore = {
    ...base,
    challenges: nextChallenges,
  };
  saveDailyChallengesStore(nextStore);
  return { nextStore, newlyCompleted };
}

export function applyMatchEndToDaily(
  current: DailyChallengesStore,
  payload: MatchEndPayload
): { nextStore: DailyChallengesStore; newlyCompleted: DailyChallenge[] } {
  const base = ensureCurrentDay(current);
  const newlyCompleted: DailyChallenge[] = [];

  const nextChallenges = base.challenges.map((ch) => {
    let inc = 0;
    if (ch.metric === 'victories' && payload.victory) inc = 1;
    else if (ch.metric === 'noDamageVictories' && payload.victory && payload.noDamage) inc = 1;
    else if (ch.metric === 'score' && payload.score > 0) inc = payload.score;
    if (inc <= 0) return ch;

    const wasDone = ch.progress >= ch.target;
    const nextProgress = Math.min(ch.target, ch.progress + inc);
    const updated = { ...ch, progress: nextProgress };
    if (!wasDone && nextProgress >= ch.target) {
      newlyCompleted.push(updated);
    }
    return updated;
  });

  const nextStore: DailyChallengesStore = {
    ...base,
    challenges: nextChallenges,
  };
  saveDailyChallengesStore(nextStore);
  return { nextStore, newlyCompleted };
}

export function claimDailyChallengeReward(
  current: DailyChallengesStore,
  challengeId: string
): DailyChallengesStore {
  const base = ensureCurrentDay(current);
  const target = base.challenges.find((c) => c.id === challengeId);
  if (!target || target.claimed || target.progress < target.target) {
    return base;
  }

  const nextReserves = { ...base.reserves };
  if (target.rewardKind === 'missiles') nextReserves.missiles += 1;
  if (target.rewardKind === 'shield') nextReserves.shield += 1;
  if (target.rewardKind === 'star_boost') nextReserves.starBoost += 1;

  // Update daily streak if first claim today
  let nextStreak = base.streakDays;
  const today = base.dateKey;
  if (base.lastCompletedDate !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yKey = getLocalDateKey(yesterday);
    nextStreak = base.lastCompletedDate === yKey ? base.streakDays + 1 : 1;
  }

  const nextStore: DailyChallengesStore = {
    ...base,
    challenges: base.challenges.map((c) =>
      c.id === challengeId ? { ...c, claimed: true } : c
    ),
    totalCompleted: base.totalCompleted + 1,
    streakDays: nextStreak,
    lastCompletedDate: today,
    reserves: nextReserves,
  };
  saveDailyChallengesStore(nextStore);
  return nextStore;
}

export function consumeBattleLoadout(
  current: DailyChallengesStore
): { nextStore: DailyChallengesStore; loadout: DailyBonusLoadout } {
  if (!current.useReservesInBattle) {
    return {
      nextStore: current,
      loadout: { extraMissiles: 0, extraShieldSec: 0, startStarLevel: 1 },
    };
  }

  const nextReserves = { ...current.reserves };
  let extraMissiles = 0;
  let extraShieldSec = 0;
  let startStarLevel = 1;

  if (nextReserves.missiles > 0) {
    nextReserves.missiles -= 1;
    extraMissiles = 2;
  }
  if (nextReserves.shield > 0) {
    nextReserves.shield -= 1;
    extraShieldSec = 8;
  }
  if (nextReserves.starBoost > 0) {
    nextReserves.starBoost -= 1;
    startStarLevel = 2;
  }

  const nextStore: DailyChallengesStore = {
    ...current,
    reserves: nextReserves,
  };
  saveDailyChallengesStore(nextStore);
  return {
    nextStore,
    loadout: { extraMissiles, extraShieldSec, startStarLevel },
  };
}

export function getTimeUntilMidnightLabel(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  return `${String(h).padStart(2, '0')}ч ${String(m).padStart(2, '0')}м`;
}
