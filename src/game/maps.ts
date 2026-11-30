import {
  BASE_TILE_X,
  BASE_TILE_Y,
  ENEMY_SPAWN_TILES,
  GRID_SIZE,
  PLAYER_SPAWN_TILES,
} from './constants';
import { CustomLevelData, EnemyKind, LevelConfig, TileType } from './types';

// Deterministic Mulberry32 PRNG
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LEVEL_CONFIGS: LevelConfig[] = [
  {
    id: 1,
    name: 'Квартал Рассвет',
    theme: 'city',
    pattern: 'classic_city',
    seed: 101,
    enemyCount: 12,
    maxConcurrent: 4,
    spawnInterval: 3.1,
    composition: { basic: 8, scout: 3, striker: 1, heavy: 0 },
    description: 'Классическая городская застройка с кирпичными баррикадами.',
  },
  {
    id: 2,
    name: 'Переправа на Реке',
    theme: 'city',
    pattern: 'river_crossing',
    seed: 202,
    enemyCount: 13,
    maxConcurrent: 4,
    spawnInterval: 3.0,
    composition: { basic: 7, scout: 4, striker: 2, heavy: 0 },
    description: 'Два моста через широкий канал. Контролируйте фланги.',
  },
  {
    id: 3,
    name: 'Зеленая Засада',
    theme: 'city',
    pattern: 'forest_ambush',
    seed: 303,
    enemyCount: 14,
    maxConcurrent: 4,
    spawnInterval: 2.9,
    composition: { basic: 6, scout: 5, striker: 2, heavy: 1 },
    description: 'Густые лесные массивы скрывают передвижение техники.',
  },
  {
    id: 4,
    name: 'Цех №4',
    theme: 'industrial',
    pattern: 'steel_corridors',
    seed: 404,
    enemyCount: 14,
    maxConcurrent: 4,
    spawnInterval: 2.9,
    composition: { basic: 5, scout: 4, striker: 3, heavy: 2 },
    description: 'Узкие стальные пролеты промышленного комплекса.',
  },
  {
    id: 5,
    name: 'Двойная Крепость',
    theme: 'industrial',
    pattern: 'twin_fortress',
    seed: 505,
    enemyCount: 15,
    maxConcurrent: 4,
    spawnInterval: 2.8,
    composition: { basic: 5, scout: 4, striker: 4, heavy: 2 },
    description: 'Два укрепленных бастиона прикрывают центральный проход.',
  },
  {
    id: 6,
    name: 'Барханы Заката',
    theme: 'desert',
    pattern: 'highway_assault',
    seed: 606,
    enemyCount: 15,
    maxConcurrent: 4,
    spawnInterval: 2.8,
    composition: { basic: 4, scout: 6, striker: 3, heavy: 2 },
    description: 'Открытые песчаные трассы идеальны для быстрых разведчиков.',
  },
  {
    id: 7,
    name: 'Ледяной Полигон',
    theme: 'arctic',
    pattern: 'ice_polygon',
    seed: 707,
    enemyCount: 16,
    maxConcurrent: 4,
    spawnInterval: 2.75,
    composition: { basic: 5, scout: 5, striker: 4, heavy: 2 },
    description: 'Скользкий лед требует точного расчета тормозного пути.',
  },
  {
    id: 8,
    name: 'Ночной Дозор',
    theme: 'night',
    pattern: 'labyrinth',
    seed: 808,
    enemyCount: 16,
    maxConcurrent: 5,
    spawnInterval: 2.7,
    composition: { basic: 4, scout: 5, striker: 4, heavy: 3 },
    description: 'Запутанная сеть ночных переулков и снайперских позиций.',
  },
  {
    id: 9,
    name: 'Кольцо Обороны',
    theme: 'industrial',
    pattern: 'bunker_ring',
    seed: 909,
    enemyCount: 16,
    maxConcurrent: 5,
    spawnInterval: 2.7,
    composition: { basic: 4, scout: 4, striker: 5, heavy: 3 },
    description: 'Центральный стальной бункер с круговыми секторами обстрела.',
  },
  {
    id: 10,
    name: 'Цитадель Альфа',
    theme: 'night',
    pattern: 'citadel',
    seed: 1010,
    enemyCount: 18,
    maxConcurrent: 5,
    spawnInterval: 2.6,
    composition: { basic: 3, scout: 4, striker: 5, heavy: 6 },
    description: 'Первый крупный штурм с поддержкой тяжелых Джаггернаутов.',
  },
  {
    id: 11,
    name: 'Старый Проспект',
    theme: 'city',
    pattern: 'classic_city',
    seed: 1111,
    enemyCount: 17,
    maxConcurrent: 5,
    spawnInterval: 2.65,
    composition: { basic: 4, scout: 5, striker: 5, heavy: 3 },
    description: 'Плотная городская застройка с перекрестным огнем.',
  },
  {
    id: 12,
    name: 'Каньон Оазис',
    theme: 'desert',
    pattern: 'river_crossing',
    seed: 1212,
    enemyCount: 17,
    maxConcurrent: 5,
    spawnInterval: 2.6,
    composition: { basic: 3, scout: 6, striker: 5, heavy: 3 },
    description: 'Водные преграды посреди пустыни и быстрые фланговые атаки.',
  },
  {
    id: 13,
    name: 'Литейный Завод',
    theme: 'industrial',
    pattern: 'steel_corridors',
    seed: 1313,
    enemyCount: 18,
    maxConcurrent: 5,
    spawnInterval: 2.55,
    composition: { basic: 3, scout: 4, striker: 6, heavy: 5 },
    description: 'Бронированные перегородки выдерживают обычные снаряды.',
  },
  {
    id: 14,
    name: 'Хвойный Рубеж',
    theme: 'arctic',
    pattern: 'forest_ambush',
    seed: 1414,
    enemyCount: 18,
    maxConcurrent: 5,
    spawnInterval: 2.55,
    composition: { basic: 3, scout: 6, striker: 5, heavy: 4 },
    description: 'Снежная тайга: следите за прострелами из-за деревьев.',
  },
  {
    id: 15,
    name: 'Северный Шельф',
    theme: 'arctic',
    pattern: 'ice_polygon',
    seed: 1515,
    enemyCount: 19,
    maxConcurrent: 5,
    spawnInterval: 2.5,
    composition: { basic: 3, scout: 5, striker: 6, heavy: 5 },
    description: 'Огромное ледяное поле с минимальными укрытиями.',
  },
  {
    id: 16,
    name: 'Затмение',
    theme: 'night',
    pattern: 'twin_fortress',
    seed: 1616,
    enemyCount: 19,
    maxConcurrent: 5,
    spawnInterval: 2.45,
    composition: { basic: 3, scout: 4, striker: 7, heavy: 5 },
    description: 'Ночная осада парных фортов под прицелом снайперов.',
  },
  {
    id: 17,
    name: 'Пыльная Магистраль',
    theme: 'desert',
    pattern: 'highway_assault',
    seed: 1717,
    enemyCount: 19,
    maxConcurrent: 5,
    spawnInterval: 2.45,
    composition: { basic: 2, scout: 7, striker: 5, heavy: 5 },
    description: 'Танковые колонны прорываются по трем прямым шоссе.',
  },
  {
    id: 18,
    name: 'Катакомбы',
    theme: 'industrial',
    pattern: 'labyrinth',
    seed: 1818,
    enemyCount: 20,
    maxConcurrent: 5,
    spawnInterval: 2.4,
    composition: { basic: 3, scout: 4, striker: 7, heavy: 6 },
    description: 'Сложный лабиринт из кирпича и титановых колонн.',
  },
  {
    id: 19,
    name: 'Кольцо Стали',
    theme: 'city',
    pattern: 'bunker_ring',
    seed: 1919,
    enemyCount: 20,
    maxConcurrent: 5,
    spawnInterval: 2.35,
    composition: { basic: 2, scout: 5, striker: 7, heavy: 6 },
    description: 'Оборонительный периметр в центре мегаполиса.',
  },
  {
    id: 20,
    name: 'Бастион Омега',
    theme: 'industrial',
    pattern: 'citadel',
    seed: 2020,
    enemyCount: 21,
    maxConcurrent: 6,
    spawnInterval: 2.3,
    composition: { basic: 2, scout: 4, striker: 6, heavy: 9 },
    description: 'Элитная бронетанковая дивизия идет на прорыв.',
  },
  {
    id: 21,
    name: 'Песчаная Буря',
    theme: 'desert',
    pattern: 'classic_city',
    seed: 2121,
    enemyCount: 21,
    maxConcurrent: 6,
    spawnInterval: 2.3,
    composition: { basic: 2, scout: 6, striker: 7, heavy: 6 },
    description: 'Разрушенные руины в пустынном секторе.',
  },
  {
    id: 22,
    name: 'Ледяной Канал',
    theme: 'arctic',
    pattern: 'river_crossing',
    seed: 2222,
    enemyCount: 21,
    maxConcurrent: 6,
    spawnInterval: 2.25,
    composition: { basic: 2, scout: 5, striker: 7, heavy: 7 },
    description: 'Обледеневшие переправы через ледяную протоку.',
  },
  {
    id: 23,
    name: 'Тени Полуночи',
    theme: 'night',
    pattern: 'forest_ambush',
    seed: 2323,
    enemyCount: 22,
    maxConcurrent: 6,
    spawnInterval: 2.25,
    composition: { basic: 2, scout: 6, striker: 8, heavy: 6 },
    description: 'Ночной парк — идеальное укрытие для быстрых засад.',
  },
  {
    id: 24,
    name: 'Реакторный Зал',
    theme: 'industrial',
    pattern: 'steel_corridors',
    seed: 2424,
    enemyCount: 22,
    maxConcurrent: 6,
    spawnInterval: 2.2,
    composition: { basic: 2, scout: 4, striker: 8, heavy: 8 },
    description: 'Узкие титановые тоннели. Прокачайте бронебойность.',
  },
  {
    id: 25,
    name: 'Полярный Шторм',
    theme: 'arctic',
    pattern: 'ice_polygon',
    seed: 2525,
    enemyCount: 22,
    maxConcurrent: 6,
    spawnInterval: 2.15,
    composition: { basic: 1, scout: 6, striker: 8, heavy: 7 },
    description: 'Максимальная инерция и скоростные волны врагов.',
  },
  {
    id: 26,
    name: 'Врата Скорпиона',
    theme: 'desert',
    pattern: 'twin_fortress',
    seed: 2626,
    enemyCount: 23,
    maxConcurrent: 6,
    spawnInterval: 2.15,
    composition: { basic: 1, scout: 5, striker: 9, heavy: 8 },
    description: 'Две пустынные твердыни с перекрестными коридорами.',
  },
  {
    id: 27,
    name: 'Неоновый Лабиринт',
    theme: 'night',
    pattern: 'labyrinth',
    seed: 2727,
    enemyCount: 23,
    maxConcurrent: 6,
    spawnInterval: 2.1,
    composition: { basic: 1, scout: 5, striker: 9, heavy: 8 },
    description: 'Запутанная арена ночного штурма с минимумом места.',
  },
  {
    id: 28,
    name: 'Железный Периметр',
    theme: 'city',
    pattern: 'bunker_ring',
    seed: 2828,
    enemyCount: 23,
    maxConcurrent: 6,
    spawnInterval: 2.05,
    composition: { basic: 1, scout: 5, striker: 8, heavy: 9 },
    description: 'Тройное кольцо укреплений под натиском Джаггернаутов.',
  },
  {
    id: 29,
    name: 'Огненная Линия',
    theme: 'desert',
    pattern: 'highway_assault',
    seed: 2929,
    enemyCount: 24,
    maxConcurrent: 6,
    spawnInterval: 2.0,
    composition: { basic: 1, scout: 6, striker: 8, heavy: 9 },
    description: 'Стремительный прорыв по всем трем направлениям одновременно.',
  },
  {
    id: 30,
    name: 'Последний Рубеж',
    theme: 'night',
    pattern: 'citadel',
    seed: 3030,
    enemyCount: 24,
    maxConcurrent: 6,
    spawnInterval: 1.95,
    composition: { basic: 0, scout: 5, striker: 9, heavy: 10 },
    description: 'Финальное сражение за Штаб против элитной гвардии.',
  },
];

export interface GeneratedMap {
  tiles: TileType[];
  tileHp: number[];
  config: LevelConfig;
  enemyQueue: Array<{ kind: EnemyKind; isElite: boolean }>;
}

export function getLevelConfig(levelId: number): LevelConfig {
  const clamped = Math.max(1, Math.min(LEVEL_CONFIGS.length, Math.floor(levelId)));
  return LEVEL_CONFIGS[clamped - 1];
}

export function tileIndex(tx: number, ty: number): number {
  return ty * GRID_SIZE + tx;
}

export function isValidTile(tx: number, ty: number): boolean {
  return tx >= 0 && tx < GRID_SIZE && ty >= 0 && ty < GRID_SIZE;
}

export const BASE_WALL_COORDS: Array<{ tx: number; ty: number }> = [
  { tx: BASE_TILE_X - 1, ty: BASE_TILE_Y },
  { tx: BASE_TILE_X + 1, ty: BASE_TILE_Y },
  { tx: BASE_TILE_X - 1, ty: BASE_TILE_Y - 1 },
  { tx: BASE_TILE_X, ty: BASE_TILE_Y - 1 },
  { tx: BASE_TILE_X + 1, ty: BASE_TILE_Y - 1 },
];

export class MapSystem {
  public static generate(levelId: number): GeneratedMap {
    const config = getLevelConfig(levelId);
    const rng = createRng(config.seed * 7919 + levelId * 131);
    const tiles: TileType[] = new Array(GRID_SIZE * GRID_SIZE).fill(TileType.Empty);

    const setTile = (tx: number, ty: number, type: TileType) => {
      if (isValidTile(tx, ty)) {
        tiles[tileIndex(tx, ty)] = type;
      }
    };

    const setMirrorX = (tx: number, ty: number, type: TileType) => {
      setTile(tx, ty, type);
      setTile(GRID_SIZE - 1 - tx, ty, type);
    };

    // Build architectural pattern
    switch (config.pattern) {
      case 'classic_city': {
        for (let ty = 1; ty <= 11; ty++) {
          for (let tx = 1; tx <= 7; tx++) {
            if (tx % 2 === 1 && ty % 4 !== 0 && ty !== 6) {
              setMirrorX(tx, ty, TileType.Brick);
            }
          }
        }
        // Central steel pillars
        setMirrorX(3, 6, TileType.Steel);
        setTile(7, 5, TileType.Steel);
        setTile(7, 6, TileType.Steel);
        // Decorative forest patches
        if (rng() > 0.35) {
          setMirrorX(1, 6, TileType.Forest);
          setMirrorX(2, 6, TileType.Forest);
        }
        // Variation breaks
        for (let i = 0; i < 10; i++) {
          const rx = 1 + Math.floor(rng() * 6);
          const ry = 2 + Math.floor(rng() * 9);
          setMirrorX(rx, ry, rng() > 0.7 ? TileType.Forest : TileType.Empty);
        }
        break;
      }

      case 'river_crossing': {
        const riverY = 6 + (config.id % 2);
        for (let tx = 0; tx < GRID_SIZE; tx++) {
          setTile(tx, riverY, TileType.Water);
          if (tx !== 3 && tx !== 11 && tx !== 7) {
            setTile(tx, riverY - 1, rng() > 0.65 ? TileType.Water : TileType.Empty);
          }
        }
        // Two or three reliable bridges
        setMirrorX(3, riverY, TileType.Ice);
        setMirrorX(3, riverY - 1, TileType.Empty);
        setTile(7, riverY, TileType.Empty);
        setTile(7, riverY - 1, TileType.Empty);

        // Bridgehead defenses
        for (let ty = 2; ty <= 4; ty++) {
          setMirrorX(2, ty, TileType.Brick);
          setMirrorX(4, ty, TileType.Brick);
          setMirrorX(6, ty, ty === 3 ? TileType.Steel : TileType.Brick);
        }
        for (let ty = riverY + 2; ty <= 11; ty++) {
          setMirrorX(1, ty, TileType.Brick);
          setMirrorX(5, ty, TileType.Brick);
          if (ty === riverY + 2) setMirrorX(3, ty, TileType.Forest);
        }
        break;
      }

      case 'steel_corridors': {
        for (let ty = 2; ty <= 11; ty += 3) {
          for (let tx = 1; tx <= 6; tx++) {
            if (tx !== 3 && tx !== 6) {
              setMirrorX(tx, ty, tx % 2 === 1 ? TileType.Steel : TileType.Brick);
            }
          }
        }
        // Vertical steel dividers with brick doorways
        for (let ty = 1; ty <= 11; ty++) {
          if (ty % 3 !== 1) {
            setMirrorX(4, ty, ty % 2 === 0 ? TileType.Steel : TileType.Brick);
          }
        }
        setTile(7, 4, TileType.Steel);
        setTile(7, 8, TileType.Brick);
        setMirrorX(2, 6, TileType.Ice);
        break;
      }

      case 'forest_ambush': {
        for (let ty = 2; ty <= 11; ty++) {
          for (let tx = 1; tx <= 7; tx++) {
            const roll = rng();
            if (roll < 0.34) {
              setMirrorX(tx, ty, TileType.Forest);
            } else if (roll < 0.56) {
              setMirrorX(tx, ty, TileType.Brick);
            } else if (roll < 0.63 && ty >= 3 && ty <= 9) {
              setMirrorX(tx, ty, TileType.Steel);
            }
          }
        }
        // Clear tactical lanes
        for (let ty = 1; ty <= 12; ty++) {
          setTile(7, ty, ty % 4 === 0 ? TileType.Forest : TileType.Empty);
        }
        break;
      }

      case 'ice_polygon': {
        for (let ty = 2; ty <= 11; ty++) {
          for (let tx = 1; tx <= 13; tx++) {
            if ((tx + ty) % 3 !== 0) {
              setTile(tx, ty, TileType.Ice);
            }
          }
        }
        // Islands of cover
        for (let ty = 3; ty <= 10; ty += 3) {
          setMirrorX(2, ty, TileType.Steel);
          setMirrorX(3, ty, TileType.Brick);
          setMirrorX(5, ty + 1, TileType.Brick);
          setTile(7, ty, TileType.Brick);
        }
        // Water hazard pockets
        setMirrorX(1, 6, TileType.Water);
        setMirrorX(1, 7, TileType.Water);
        break;
      }

      case 'twin_fortress': {
        // Left and right fortified squares
        const buildFort = (cx: number, cy: number) => {
          for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
              const isEdge = Math.abs(dx) === 2 || Math.abs(dy) === 2;
              if (isEdge) {
                if (dx === 0 || dy === 0) {
                  setTile(cx + dx, cy + dy, TileType.Brick);
                } else {
                  setTile(cx + dx, cy + dy, TileType.Steel);
                }
              } else {
                setTile(cx + dx, cy + dy, TileType.Empty);
              }
            }
          }
          setTile(cx, cy, TileType.Forest);
        };
        buildFort(3, 5);
        buildFort(11, 5);

        // Lower mid trenches
        for (let tx = 1; tx <= 6; tx++) {
          if (tx !== 3) setMirrorX(tx, 9, TileType.Brick);
          if (tx === 2 || tx === 5) setMirrorX(tx, 10, TileType.Brick);
        }
        setTile(7, 3, TileType.Steel);
        setTile(7, 7, TileType.Water);
        break;
      }

      case 'labyrinth': {
        for (let ty = 2; ty <= 11; ty++) {
          for (let tx = 1; tx <= 7; tx++) {
            const onWallRow = ty % 2 === 0;
            const onWallCol = tx % 2 === 0;
            if (onWallRow && onWallCol) {
              setMirrorX(tx, ty, rng() > 0.55 ? TileType.Steel : TileType.Brick);
            } else if (onWallRow || onWallCol) {
              if (rng() < 0.58) {
                setMirrorX(tx, ty, TileType.Brick);
              }
            } else if (rng() < 0.14) {
              setMirrorX(tx, ty, TileType.Forest);
            }
          }
        }
        break;
      }

      case 'bunker_ring': {
        const cx = 7;
        const cy = 6;
        for (let ty = 1; ty <= 11; ty++) {
          for (let tx = 1; tx <= 13; tx++) {
            const dist = Math.max(Math.abs(tx - cx), Math.abs(ty - cy));
            if (dist === 2) {
              setTile(tx, ty, (tx === cx || ty === cy) ? TileType.Brick : TileType.Steel);
            } else if (dist === 4) {
              if ((tx + ty) % 3 !== 0) {
                setTile(tx, ty, TileType.Brick);
              }
            } else if (dist === 1) {
              setTile(tx, ty, TileType.Ice);
            }
          }
        }
        setMirrorX(1, 3, TileType.Forest);
        setMirrorX(1, 9, TileType.Forest);
        setTile(cx, cy, TileType.Empty);
        break;
      }

      case 'highway_assault': {
        // Three vertical lanes separated by thick walls
        for (let ty = 1; ty <= 11; ty++) {
          if (ty !== 5 && ty !== 9) {
            setMirrorX(4, ty, ty % 3 === 0 ? TileType.Steel : TileType.Brick);
          }
          if (ty % 3 === 1) {
            setMirrorX(2, ty, TileType.Brick);
            setTile(7, ty, TileType.Brick);
          }
        }
        // Speed strips
        for (let ty = 2; ty <= 10; ty++) {
          setMirrorX(1, ty, ty % 2 === 0 ? TileType.Ice : TileType.Empty);
          setTile(7, ty, ty % 3 === 0 ? TileType.Brick : TileType.Ice);
        }
        setMirrorX(5, 6, TileType.Water);
        break;
      }

      case 'citadel': {
        // Grand symmetrical fortress
        for (let ty = 2; ty <= 10; ty++) {
          setMirrorX(2, ty, ty % 2 === 0 ? TileType.Brick : TileType.Steel);
          if (ty >= 3 && ty <= 8) {
            setMirrorX(5, ty, ty === 5 ? TileType.Steel : TileType.Brick);
          }
        }
        for (let tx = 3; tx <= 7; tx++) {
          setMirrorX(tx, 3, tx === 5 ? TileType.Empty : TileType.Steel);
          setMirrorX(tx, 7, tx === 4 ? TileType.Empty : TileType.Brick);
        }
        setMirrorX(3, 5, TileType.Water);
        setMirrorX(4, 5, TileType.Forest);
        setMirrorX(1, 5, TileType.Forest);
        setMirrorX(1, 6, TileType.Forest);
        setTile(7, 5, TileType.Ice);
        setTile(7, 6, TileType.Ice);
        break;
      }
    }

    // Apply subtle deterministic per-level variation so same patterns across themes feel distinct
    for (let i = 0; i < 6; i++) {
      const rx = 1 + Math.floor(rng() * 6);
      const ry = 2 + Math.floor(rng() * 9);
      const existing = tiles[tileIndex(rx, ry)];
      if (existing === TileType.Empty && rng() < 0.4) {
        const extra =
          config.theme === 'arctic'
            ? TileType.Ice
            : config.theme === 'city'
            ? TileType.Brick
            : TileType.Forest;
        setMirrorX(rx, ry, extra);
      }
    }

    // Clear guaranteed spawn zones (enemy top spawns & player bottom spawns)
    const clearZone = (cx: number, cy: number, radius = 1) => {
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          if (isValidTile(tx, ty)) {
            if (tx === BASE_TILE_X && ty === BASE_TILE_Y) continue;
            tiles[tileIndex(tx, ty)] = TileType.Empty;
          }
        }
      }
    };

    for (const sp of ENEMY_SPAWN_TILES) {
      setTile(sp.tx, sp.ty, TileType.Empty);
      setTile(sp.tx, sp.ty + 1, TileType.Empty);
      if (sp.tx > 0) setTile(sp.tx - 1, sp.ty, TileType.Empty);
      if (sp.tx < GRID_SIZE - 1) setTile(sp.tx + 1, sp.ty, TileType.Empty);
    }

    // Player spawn zones and bottom corridor
    clearZone(PLAYER_SPAWN_TILES[1].tx, PLAYER_SPAWN_TILES[1].ty, 0);
    clearZone(PLAYER_SPAWN_TILES[2].tx, PLAYER_SPAWN_TILES[2].ty, 0);
    setTile(PLAYER_SPAWN_TILES[1].tx, PLAYER_SPAWN_TILES[1].ty - 1, TileType.Empty);
    setTile(PLAYER_SPAWN_TILES[2].tx, PLAYER_SPAWN_TILES[2].ty - 1, TileType.Empty);
    setTile(PLAYER_SPAWN_TILES[1].tx - 1, PLAYER_SPAWN_TILES[1].ty, TileType.Empty);
    setTile(PLAYER_SPAWN_TILES[2].tx + 1, PLAYER_SPAWN_TILES[2].ty, TileType.Empty);

    // Clear approach row above base fortress so players can cross left-right
    for (let tx = 4; tx <= 10; tx++) {
      setTile(tx, BASE_TILE_Y - 2, TileType.Empty);
    }

    // Place Base and its protective brick wall
    setTile(BASE_TILE_X, BASE_TILE_Y, TileType.Base);
    for (const c of BASE_WALL_COORDS) {
      setTile(c.tx, c.ty, TileType.Brick);
    }

    // Validate connectivity from all 3 enemy spawns and both player spawns to the Base approach
    MapSystem.ensureConnectivity(tiles);

    // Initialize tile HP (Bricks have 4 stages of destruction, Steel has 2 for L4 armor-piercing)
    const tileHp = tiles.map((t) => {
      if (t === TileType.Brick) return 4;
      if (t === TileType.Steel) return 2;
      return 0;
    });

    // Build deterministic enemy wave queue
    const enemyQueue = MapSystem.buildEnemyQueue(config);

    return { tiles, tileHp, config, enemyQueue };
  }

  private static isTraversableOrBreakable(tile: TileType): boolean {
    return (
      tile === TileType.Empty ||
      tile === TileType.Brick ||
      tile === TileType.Forest ||
      tile === TileType.Ice
    );
  }

  private static ensureConnectivity(tiles: TileType[]): void {
    const targetX = BASE_TILE_X;
    const targetY = BASE_TILE_Y - 2;

    const origins = [
      ...ENEMY_SPAWN_TILES,
      PLAYER_SPAWN_TILES[1],
      PLAYER_SPAWN_TILES[2],
    ];

    for (const origin of origins) {
      if (this.hasPath(tiles, origin.tx, origin.ty, targetX, targetY)) {
        continue;
      }
      // Carve a guaranteed passable corridor from origin down/across to target
      let cx = origin.tx;
      let cy = origin.ty;
      while (cy !== targetY) {
        cy += cy < targetY ? 1 : -1;
        const idx = tileIndex(cx, cy);
        if (tiles[idx] === TileType.Steel || tiles[idx] === TileType.Water) {
          tiles[idx] = TileType.Brick;
        }
      }
      while (cx !== targetX) {
        cx += cx < targetX ? 1 : -1;
        const idx = tileIndex(cx, cy);
        if (tiles[idx] === TileType.Steel || tiles[idx] === TileType.Water) {
          tiles[idx] = TileType.Empty;
        }
      }
    }
  }

  private static hasPath(
    tiles: TileType[],
    sx: number,
    sy: number,
    tx: number,
    ty: number
  ): boolean {
    const visited = new Uint8Array(GRID_SIZE * GRID_SIZE);
    const queue: Array<[number, number]> = [[sx, sy]];
    visited[tileIndex(sx, sy)] = 1;

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    while (queue.length > 0) {
      const [x, y] = queue.shift()!;
      if (x === tx && y === ty) return true;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (!isValidTile(nx, ny)) continue;
        const idx = tileIndex(nx, ny);
        if (visited[idx]) continue;
        if (this.isTraversableOrBreakable(tiles[idx])) {
          visited[idx] = 1;
          queue.push([nx, ny]);
        }
      }
    }
    return false;
  }

  private static buildEnemyQueue(
    config: LevelConfig
  ): Array<{ kind: EnemyKind; isElite: boolean }> {
    const rng = createRng(config.seed * 313 + 17);
    const weights = config.composition;
    const totalWeight =
      weights.basic + weights.scout + weights.striker + weights.heavy;

    const kinds: EnemyKind[] = [];
    const order: EnemyKind[] = ['basic', 'scout', 'striker', 'heavy'];

    for (let i = 0; i < config.enemyCount; i++) {
      let r = rng() * totalWeight;
      let chosen: EnemyKind = 'basic';
      for (const k of order) {
        r -= weights[k];
        if (r <= 0) {
          chosen = k;
          break;
        }
      }
      kinds.push(chosen);
    }

    // Ensure tougher enemies lean slightly later in the wave while keeping variety
    const early = kinds.slice(0, Math.floor(kinds.length * 0.4));
    const late = kinds.slice(Math.floor(kinds.length * 0.4));
    const merged = [...early, ...late];

    // Mark every 4th tank (and 2nd tank on level 1) as elite red-flashing bonus carrier
    return merged.map((kind, idx) => ({
      kind,
      isElite: idx === 2 || (idx > 2 && (idx + 1) % 4 === 0),
    }));
  }

  public static fromCustomLevel(custom: CustomLevelData): GeneratedMap {
    const tiles = [...custom.tiles];
    tiles[tileIndex(BASE_TILE_X, BASE_TILE_Y)] = TileType.Base;
    tiles[tileIndex(PLAYER_SPAWN_TILES[1].tx, PLAYER_SPAWN_TILES[1].ty)] = TileType.Empty;
    tiles[tileIndex(PLAYER_SPAWN_TILES[2].tx, PLAYER_SPAWN_TILES[2].ty)] = TileType.Empty;
    for (const sp of ENEMY_SPAWN_TILES) {
      tiles[tileIndex(sp.tx, sp.ty)] = TileType.Empty;
    }

    const tileHp = tiles.map((t) => {
      if (t === TileType.Brick) return 4;
      if (t === TileType.Steel) return 2;
      return 0;
    });

    let seed = 0;
    for (let i = 0; i < custom.id.length; i++) {
      seed = (seed * 31 + custom.id.charCodeAt(i)) | 0;
    }

    const config: LevelConfig = {
      id: 0,
      name: custom.name,
      theme: custom.theme,
      pattern: 'classic_city',
      seed: Math.abs(seed) || 777,
      enemyCount: custom.enemyCount,
      maxConcurrent: custom.enemyCount >= 20 ? 5 : 4,
      spawnInterval: 2.6,
      composition: { basic: 4, scout: 4, striker: 4, heavy: 3 },
      description: 'Пользовательская карта из редактора уровней.',
    };

    const enemyQueue = MapSystem.buildEnemyQueue(config);
    return { tiles, tileHp, config, enemyQueue };
  }

  public static validateCustomMap(tiles: TileType[]): {
    ok: boolean;
    message: string;
  } {
    const baseReachableByP1 =
      this.hasPath(
        tiles,
        PLAYER_SPAWN_TILES[1].tx,
        PLAYER_SPAWN_TILES[1].ty,
        BASE_TILE_X,
        BASE_TILE_Y - 1
      ) ||
      this.hasPath(
        tiles,
        PLAYER_SPAWN_TILES[1].tx,
        PLAYER_SPAWN_TILES[1].ty,
        BASE_TILE_X - 1,
        BASE_TILE_Y
      );

    const anyEnemyCanReach = ENEMY_SPAWN_TILES.some(
      (sp) =>
        this.hasPath(tiles, sp.tx, sp.ty, BASE_TILE_X, BASE_TILE_Y - 1) ||
        this.hasPath(tiles, sp.tx, sp.ty, PLAYER_SPAWN_TILES[1].tx, PLAYER_SPAWN_TILES[1].ty)
    );

    if (!baseReachableByP1) {
      return {
        ok: false,
        message: 'Игрок заблокирован сталью или водой вокруг точки спавна.',
      };
    }
    if (!anyEnemyCanReach) {
      return {
        ok: false,
        message: 'Враги не могут добраться до нижней части карты (мешает сплошная сталь или вода).',
      };
    }
    return {
      ok: true,
      message: 'Карта прошла проверку проходимости.',
    };
  }
}
