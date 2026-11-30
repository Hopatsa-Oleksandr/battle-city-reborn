import {
  BASE_TILE_X,
  BASE_TILE_Y,
  ENEMY_SPAWN_TILES,
  GRID_SIZE,
  PLAYER_SPAWN_TILES,
} from './constants';
import { BASE_WALL_COORDS, tileIndex } from './maps';
import { CustomLevelData, MapTheme, TileType } from './types';

const CUSTOM_LEVELS_KEY = 'bcr_custom_levels_v1';

export function isProtectedEditorTile(tx: number, ty: number): boolean {
  if (tx === BASE_TILE_X && ty === BASE_TILE_Y) return true;
  if (tx === PLAYER_SPAWN_TILES[1].tx && ty === PLAYER_SPAWN_TILES[1].ty) return true;
  if (tx === PLAYER_SPAWN_TILES[2].tx && ty === PLAYER_SPAWN_TILES[2].ty) return true;
  return ENEMY_SPAWN_TILES.some((s) => s.tx === tx && s.ty === ty);
}

export function createBlankCustomTiles(): TileType[] {
  const tiles = new Array<TileType>(GRID_SIZE * GRID_SIZE).fill(TileType.Empty);
  tiles[tileIndex(BASE_TILE_X, BASE_TILE_Y)] = TileType.Base;
  for (const c of BASE_WALL_COORDS) {
    tiles[tileIndex(c.tx, c.ty)] = TileType.Brick;
  }
  return tiles;
}

export function createNewCustomLevel(index = 1): CustomLevelData {
  return {
    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: `Моя карта #${index}`,
    theme: 'city',
    enemyCount: 16,
    tiles: createBlankCustomTiles(),
    updatedAt: new Date().toISOString(),
  };
}

export function sanitizeCustomTiles(tiles: TileType[]): TileType[] {
  const next = new Array<TileType>(GRID_SIZE * GRID_SIZE).fill(TileType.Empty);
  for (let i = 0; i < next.length; i++) {
    const val = tiles[i];
    if (
      val === TileType.Brick ||
      val === TileType.Steel ||
      val === TileType.Water ||
      val === TileType.Forest ||
      val === TileType.Ice
    ) {
      next[i] = val;
    }
  }
  // Enforce protected tiles
  next[tileIndex(BASE_TILE_X, BASE_TILE_Y)] = TileType.Base;
  next[tileIndex(PLAYER_SPAWN_TILES[1].tx, PLAYER_SPAWN_TILES[1].ty)] = TileType.Empty;
  next[tileIndex(PLAYER_SPAWN_TILES[2].tx, PLAYER_SPAWN_TILES[2].ty)] = TileType.Empty;
  for (const sp of ENEMY_SPAWN_TILES) {
    next[tileIndex(sp.tx, sp.ty)] = TileType.Empty;
  }
  return next;
}

export function loadCustomLevels(): CustomLevelData[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_LEVELS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validThemes: MapTheme[] = ['city', 'industrial', 'night', 'desert', 'arctic'];
    return parsed
      .filter((item): item is CustomLevelData => {
        return (
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          Array.isArray(item.tiles) &&
          item.tiles.length === GRID_SIZE * GRID_SIZE
        );
      })
      .map((item) => ({
        id: item.id,
        name: item.name.trim().slice(0, 32) || 'Без названия',
        theme: validThemes.includes(item.theme) ? item.theme : 'city',
        enemyCount: Math.max(8, Math.min(30, Number(item.enemyCount) || 16)),
        tiles: sanitizeCustomTiles(item.tiles),
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
      }));
  } catch {
    return [];
  }
}

export function saveCustomLevels(levels: CustomLevelData[]): void {
  try {
    window.localStorage.setItem(CUSTOM_LEVELS_KEY, JSON.stringify(levels));
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertCustomLevel(
  levels: CustomLevelData[],
  level: CustomLevelData
): CustomLevelData[] {
  const clean: CustomLevelData = {
    ...level,
    name: level.name.trim().slice(0, 32) || 'Пользовательская карта',
    enemyCount: Math.max(8, Math.min(30, Math.round(level.enemyCount))),
    tiles: sanitizeCustomTiles(level.tiles),
    updatedAt: new Date().toISOString(),
  };
  const idx = levels.findIndex((l) => l.id === clean.id);
  const next =
    idx >= 0
      ? levels.map((l, i) => (i === idx ? clean : l))
      : [clean, ...levels];
  saveCustomLevels(next);
  return next;
}

export function removeCustomLevel(
  levels: CustomLevelData[],
  id: string
): CustomLevelData[] {
  const next = levels.filter((l) => l.id !== id);
  saveCustomLevels(next);
  return next;
}
