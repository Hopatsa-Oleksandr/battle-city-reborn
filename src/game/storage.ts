import {
  GameSettings,
  LevelLeaderboards,
  LevelRecord,
  PlayerProgress,
} from './types';

const SETTINGS_KEY = 'bcr_settings_v2';
const LEGACY_SETTINGS_KEY = 'bcr_settings_v1';
const PROGRESS_KEY = 'bcr_progress_v1';
const LEADERBOARDS_KEY = 'bcr_leaderboards_v1';
const MAX_RECORDS_PER_LEVEL = 5;

export const DEFAULT_SETTINGS: GameSettings = {
  controlLayout: 'left-move',
  soundEnabled: true,
  volume: 0.75,
  quality: 'ultra',
  touchMode: 'always',
  dynamicCamera: false,
  vibrationEnabled: true,
};

export const DEFAULT_PROGRESS: PlayerProgress = {
  completedLevels: [],
  bestScore: 0,
  lastLevel: 1,
};

export function loadSettings(): GameSettings {
  try {
    const rawV2 = window.localStorage.getItem(SETTINGS_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<GameSettings>;
      return {
        controlLayout: parsed.controlLayout === 'right-move' ? 'right-move' : 'left-move',
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
        volume:
          typeof parsed.volume === 'number' && !Number.isNaN(parsed.volume)
            ? Math.max(0, Math.min(1, parsed.volume))
            : 0.75,
        quality: parsed.quality === 'optimal' ? 'optimal' : 'ultra',
        touchMode:
          parsed.touchMode === 'auto' || parsed.touchMode === 'off'
            ? parsed.touchMode
            : 'always',
        dynamicCamera:
          typeof parsed.dynamicCamera === 'boolean' ? parsed.dynamicCamera : false,
        vibrationEnabled:
          typeof parsed.vibrationEnabled === 'boolean'
            ? parsed.vibrationEnabled
            : true,
      };
    }

    // Migrate user audio/layout preferences from v1 while keeping full-screen static arena default
    const rawV1 = window.localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (rawV1) {
      const parsed = JSON.parse(rawV1) as Partial<GameSettings>;
      const migrated: GameSettings = {
        controlLayout: parsed.controlLayout === 'right-move' ? 'right-move' : 'left-move',
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
        volume:
          typeof parsed.volume === 'number' && !Number.isNaN(parsed.volume)
            ? Math.max(0, Math.min(1, parsed.volume))
            : 0.75,
        quality: parsed.quality === 'optimal' ? 'optimal' : 'ultra',
        touchMode: parsed.touchMode === 'off' ? 'off' : 'always',
        dynamicCamera: false,
        vibrationEnabled:
          typeof parsed.vibrationEnabled === 'boolean'
            ? parsed.vibrationEnabled
            : true,
      };
      saveSettings(migrated);
      return migrated;
    }

    return { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota or iframe privacy mode errors
  }
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const completedLevels = Array.isArray(parsed.completedLevels)
      ? Array.from(
          new Set(
            parsed.completedLevels.filter(
              (n): n is number => typeof n === 'number' && n >= 1 && n <= 30
            )
          )
        ).sort((a, b) => a - b)
      : [];
    return {
      completedLevels,
      bestScore: typeof parsed.bestScore === 'number' ? Math.max(0, parsed.bestScore) : 0,
      lastLevel:
        typeof parsed.lastLevel === 'number' && parsed.lastLevel >= 1 && parsed.lastLevel <= 30
          ? parsed.lastLevel
          : 1,
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or iframe privacy mode errors
  }
}

export function loadLeaderboards(): LevelLeaderboards {
  try {
    const raw = window.localStorage.getItem(LEADERBOARDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const result: LevelLeaderboards = {};
    for (const [k, v] of Object.entries(parsed)) {
      const levelId = Number(k);
      if (!Number.isInteger(levelId) || levelId < 1 || levelId > 30) continue;
      if (!Array.isArray(v)) continue;
      const valid = v
        .filter((item): item is LevelRecord => {
          return (
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as LevelRecord).id === 'string' &&
            typeof (item as LevelRecord).score === 'number'
          );
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_RECORDS_PER_LEVEL);
      if (valid.length > 0) {
        result[levelId] = valid;
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveLeaderboards(boards: LevelLeaderboards): void {
  try {
    window.localStorage.setItem(LEADERBOARDS_KEY, JSON.stringify(boards));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordLevelScore(
  boards: LevelLeaderboards,
  entry: Omit<LevelRecord, 'id' | 'date'>
): {
  nextBoards: LevelLeaderboards;
  insertedId: string | null;
  levelTop: LevelRecord[];
} {
  const existing = boards[entry.levelId] ? [...boards[entry.levelId]] : [];
  if (entry.score <= 0) {
    return { nextBoards: boards, insertedId: null, levelTop: existing };
  }

  const record: LevelRecord = {
    ...entry,
    id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    date: new Date().toISOString(),
  };

  const merged = [...existing, record]
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (Number(b.victory) !== Number(a.victory)) return Number(b.victory) - Number(a.victory);
      return b.kills - a.kills;
    })
    .slice(0, MAX_RECORDS_PER_LEVEL);

  const inserted = merged.some((r) => r.id === record.id) ? record.id : null;
  const nextBoards: LevelLeaderboards = {
    ...boards,
    [entry.levelId]: merged,
  };
  saveLeaderboards(nextBoards);
  return { nextBoards, insertedId: inserted, levelTop: merged };
}
