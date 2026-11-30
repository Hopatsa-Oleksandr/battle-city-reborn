import { Direction, EnemyKind, MapTheme } from './types';

export const GRID_SIZE = 15;
export const TILE_SIZE = 48;
export const WORLD_SIZE = GRID_SIZE * TILE_SIZE; // 720x720 logical units

export const TANK_RADIUS = 17.5; // 35px diameter inside 48px tile -> clean clearance
export const TANK_HALF = TANK_RADIUS;
export const CORNER_ASSIST_RATIO = 0.35; // 35% of tile width
export const CORNER_ASSIST_MAX_PX = TILE_SIZE * CORNER_ASSIST_RATIO; // 16.8px

export const BASE_TILE_X = 7;
export const BASE_TILE_Y = 14;

export const PLAYER_SPAWN_TILES: Record<1 | 2, { tx: number; ty: number }> = {
  1: { tx: 5, ty: 14 },
  2: { tx: 9, ty: 14 },
};

export const ENEMY_SPAWN_TILES: Array<{ tx: number; ty: number }> = [
  { tx: 0, ty: 0 },
  { tx: 7, ty: 0 },
  { tx: 14, ty: 0 },
];

export const PLAYER_MAX_HP = 3;
export const PLAYER_STARTING_LIVES = 3;
export const PLAYER_HIT_INVULN = 1.5; // seconds
export const PLAYER_RESPAWN_DELAY = 1.8; // seconds
export const PLAYER_RESPAWN_SHIELD = 3.0; // brief spawn shield

export const SHIELD_BONUS_DURATION = 12.0;
export const FREEZE_BONUS_DURATION = 10.0;
export const BASE_ARMOR_DURATION = 20.0;
export const BASE_ARMOR_WARNING = 4.0;
export const BONUS_LIFETIME = 16.0;
export const MISSILE_BONUS_CHARGES = 3;
export const PLAYER_STARTING_MISSILES = 2;

export const PLAYER_STAR_STATS: Record<
  number,
  {
    speed: number;
    bulletSpeed: number;
    cooldown: number;
    maxBullets: number;
    canBreakSteel: boolean;
    damage: number;
  }
> = {
  1: {
    speed: 148,
    bulletSpeed: 360,
    cooldown: 0.42,
    maxBullets: 1,
    canBreakSteel: false,
    damage: 1,
  },
  2: {
    speed: 172,
    bulletSpeed: 455,
    cooldown: 0.36,
    maxBullets: 1,
    canBreakSteel: false,
    damage: 1,
  },
  3: {
    speed: 180,
    bulletSpeed: 480,
    cooldown: 0.22,
    maxBullets: 2,
    canBreakSteel: false,
    damage: 1,
  },
  4: {
    speed: 186,
    bulletSpeed: 520,
    cooldown: 0.20,
    maxBullets: 2,
    canBreakSteel: true,
    damage: 1,
  },
};

export const ENEMY_STATS: Record<
  EnemyKind,
  {
    name: string;
    hp: number;
    speed: number;
    bulletSpeed: number;
    cooldown: number;
    score: number;
    radius: number;
    canBreakSteel: boolean;
  }
> = {
  scout: {
    name: 'Разведчик',
    hp: 1,
    speed: 178,
    bulletSpeed: 370,
    cooldown: 0.95,
    score: 200,
    radius: 16,
    canBreakSteel: false,
  },
  basic: {
    name: 'Штурмовик',
    hp: 1,
    speed: 118,
    bulletSpeed: 330,
    cooldown: 1.35,
    score: 100,
    radius: 17,
    canBreakSteel: false,
  },
  striker: {
    name: 'Снайпер',
    hp: 2,
    speed: 132,
    bulletSpeed: 485,
    cooldown: 1.15,
    score: 300,
    radius: 17.5,
    canBreakSteel: false,
  },
  heavy: {
    name: 'Джаггернаут',
    hp: 3,
    speed: 88,
    bulletSpeed: 350,
    cooldown: 1.45,
    score: 500,
    radius: 19,
    canBreakSteel: false,
  },
};

export const MISSILE_SPEED = 295;
export const MISSILE_TURN_RATE = 5.4; // rad/s
export const MISSILE_DAMAGE = 2;
export const MISSILE_COOLDOWN = 0.65;

export const DIR_VECTORS: Record<Direction, { x: number; y: number; angle: number }> = {
  up: { x: 0, y: -1, angle: -Math.PI / 2 },
  down: { x: 0, y: 1, angle: Math.PI / 2 },
  left: { x: -1, y: 0, angle: Math.PI },
  right: { x: 1, y: 0, angle: 0 },
};

export const ALL_DIRECTIONS: Direction[] = ['up', 'down', 'left', 'right'];

export const THEME_PALETTES: Record<
  MapTheme,
  {
    label: string;
    groundA: string;
    groundB: string;
    gridLine: string;
    brickBase: string;
    brickLight: string;
    brickDark: string;
    mortar: string;
    steelBase: string;
    steelHighlight: string;
    waterDeep: string;
    waterLight: string;
    forestDark: string;
    forestMid: string;
    forestLight: string;
    ambientTint: string;
    accentHex: string;
  }
> = {
  city: {
    label: 'Город',
    groundA: '#171D27',
    groundB: '#1C2430',
    gridLine: 'rgba(148, 163, 184, 0.06)',
    brickBase: '#A64632',
    brickLight: '#C96149',
    brickDark: '#6B291B',
    mortar: '#2A2220',
    steelBase: '#64748B',
    steelHighlight: '#CBD5E1',
    waterDeep: '#0D3B5E',
    waterLight: '#1E6FA8',
    forestDark: '#16422C',
    forestMid: '#21633E',
    forestLight: '#368F57',
    ambientTint: 'rgba(15, 23, 42, 0)',
    accentHex: '#38BDF8',
  },
  industrial: {
    label: 'Промзона',
    groundA: '#1B1D1F',
    groundB: '#22262A',
    gridLine: 'rgba(245, 158, 11, 0.06)',
    brickBase: '#9C4D2B',
    brickLight: '#BD683F',
    brickDark: '#612D16',
    mortar: '#25211E',
    steelBase: '#5C6670',
    steelHighlight: '#B8C4CF',
    waterDeep: '#1B3A42',
    waterLight: '#2E6673',
    forestDark: '#263D22',
    forestMid: '#37592F',
    forestLight: '#4E7D42',
    ambientTint: 'rgba(245, 158, 11, 0.03)',
    accentHex: '#F59E0B',
  },
  night: {
    label: 'Ночной штурм',
    groundA: '#0E1420',
    groundB: '#121B2B',
    gridLine: 'rgba(56, 189, 248, 0.07)',
    brickBase: '#7D3532',
    brickLight: '#9E4B47',
    brickDark: '#4D1D1B',
    mortar: '#181A24',
    steelBase: '#475569',
    steelHighlight: '#94A3B8',
    waterDeep: '#082442',
    waterLight: '#134982',
    forestDark: '#0D2E25',
    forestMid: '#15473A',
    forestLight: '#216B57',
    ambientTint: 'rgba(7, 13, 28, 0.22)',
    accentHex: '#818CF8',
  },
  desert: {
    label: 'Пустыня',
    groundA: '#2B241B',
    groundB: '#332B20',
    gridLine: 'rgba(251, 191, 36, 0.07)',
    brickBase: '#B86437',
    brickLight: '#D9824E',
    brickDark: '#753B1D',
    mortar: '#3D2E21',
    steelBase: '#78716C',
    steelHighlight: '#D6D3D1',
    waterDeep: '#0F4C5C',
    waterLight: '#1D7A8C',
    forestDark: '#364A21',
    forestMid: '#4C662E',
    forestLight: '#6A8C40',
    ambientTint: 'rgba(217, 119, 6, 0.04)',
    accentHex: '#FB923C',
  },
  arctic: {
    label: 'Арктика',
    groundA: '#1B2836',
    groundB: '#213142',
    gridLine: 'rgba(186, 230, 253, 0.09)',
    brickBase: '#8F4D46',
    brickLight: '#B0675F',
    brickDark: '#592C27',
    mortar: '#34414F',
    steelBase: '#6C8499',
    steelHighlight: '#E2F1FC',
    waterDeep: '#0C3B59',
    waterLight: '#287FB8',
    forestDark: '#1A3E42',
    forestMid: '#26595E',
    forestLight: '#3B8085',
    ambientTint: 'rgba(186, 230, 253, 0.05)',
    accentHex: '#22D3EE',
  },
};

export const BONUS_LABELS: Record<
  string,
  { title: string; short: string; color: string }
> = {
  star: { title: 'Звезда', short: 'АПГРЕЙД', color: '#FACC15' },
  missile: { title: 'Ракеты +3', short: 'РАКЕТЫ', color: '#FB923C' },
  bomb: { title: 'EMP-Бомба', short: 'EMP', color: '#F87171' },
  shovel: { title: 'Броня Штаба', short: 'ШТАБ', color: '#94A3B8' },
  shield: { title: 'Энергощит', short: 'ЩИТ', color: '#38BDF8' },
  freeze: { title: 'Заморозка', short: 'ЛЕД', color: '#67E8F9' },
  medkit: { title: 'Ремкомплект', short: '+1 HP', color: '#4ADE80' },
};
