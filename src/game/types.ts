export type Direction = 'up' | 'down' | 'left' | 'right';

export enum TileType {
  Empty = 0,
  Brick = 1,
  Steel = 2,
  Water = 3,
  Forest = 4,
  Ice = 5,
  Base = 6,
  BaseDestroyed = 7,
}

export type MapTheme = 'city' | 'industrial' | 'night' | 'desert' | 'arctic';

export type EnemyKind = 'scout' | 'basic' | 'striker' | 'heavy';

export type BonusType =
  | 'star'
  | 'missile'
  | 'bomb'
  | 'shovel'
  | 'shield'
  | 'freeze'
  | 'medkit';

export type GameMode = 'solo' | 'coop_host' | 'coop_client';

export type ScreenState =
  | 'menu'
  | 'levels'
  | 'lobby'
  | 'achievements'
  | 'editor'
  | 'daily'
  | 'playing';

export type MatchStatus = 'playing' | 'paused' | 'victory' | 'defeat' | 'reconnecting';

export type ControlLayout = 'left-move' | 'right-move';

export type GraphicsQuality = 'ultra' | 'optimal';

export type TouchMode = 'auto' | 'always' | 'off';

export type TankSkinId = 'default_cyan' | 'emerald_viper' | 'arctic_titan' | 'crimson_guard' | 'royal_gold';

export interface DailyBonusLoadout {
  extraMissiles: number;
  extraShieldSec: number;
  startStarLevel: number;
}

export interface CustomLevelData {
  id: string;
  name: string;
  theme: MapTheme;
  enemyCount: number;
  tiles: TileType[]; // length 225 (15x15)
  updatedAt: string;
}

export interface GameSettings {
  controlLayout: ControlLayout;
  soundEnabled: boolean;
  volume: number; // 0..1
  quality: GraphicsQuality;
  touchMode: TouchMode;
  dynamicCamera: boolean;
  vibrationEnabled: boolean;
}

export interface PlayerProgress {
  completedLevels: number[];
  bestScore: number;
  lastLevel: number;
}

export interface LevelRecord {
  id: string;
  levelId: number;
  score: number;
  kills: number;
  mode: 'solo' | 'coop';
  victory: boolean;
  noDamage: boolean;
  date: string; // ISO string
}

export type LevelLeaderboards = Record<number, LevelRecord[]>;

export interface MatchStatDelta {
  kills?: number;
  heavyKills?: number;
  missileKills?: number;
  bonusesCollected?: number;
  reachedMaxStar?: boolean;
  empUsed?: boolean;
}

export interface MatchEndPayload {
  levelId: number;
  score: number;
  kills: number;
  victory: boolean;
  noDamage: boolean;
  mode: GameMode;
  isCustom?: boolean;
}

export interface InputState {
  dir: Direction | null;
  fire: boolean;
  missile: boolean;
}

export interface TankEntity {
  id: string;
  isPlayer: boolean;
  playerSlot: 1 | 2 | 0; // 0 for enemy
  enemyKind: EnemyKind | null;
  x: number; // center x in logical world coords (0..WORLD_SIZE)
  y: number; // center y
  dir: Direction;
  turretAngle: number; // radians
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  lives: number; // players only
  starLevel: number; // 1..4 players
  missiles: number; // players only
  shieldTimer: number; // seconds
  invulnTimer: number; // seconds
  fireCooldown: number;
  missileCooldown: number;
  recoil: number; // 0..1 visual turret recoil
  treadPhase: number;
  isElite: boolean; // red flashing enemy that drops bonus
  alive: boolean;
  respawnTimer: number;
  spawnEffectTimer: number;
  aiTimer: number;
  aiStuckTimer: number;
  aiTargetDir: Direction;
  score: number;
  kills: number;
}

export interface ProjectileEntity {
  id: string;
  ownerId: string;
  isPlayer: boolean;
  playerSlot: 1 | 2 | 0;
  isMissile: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  speed: number;
  damage: number;
  canBreakSteel: boolean;
  life: number;
  targetId: string | null;
}

export interface BonusEntity {
  id: string;
  type: BonusType;
  x: number;
  y: number;
  ttl: number;
  pulse: number;
}

export interface LevelConfig {
  id: number;
  name: string;
  theme: MapTheme;
  pattern:
    | 'classic_city'
    | 'river_crossing'
    | 'steel_corridors'
    | 'forest_ambush'
    | 'ice_polygon'
    | 'twin_fortress'
    | 'labyrinth'
    | 'bunker_ring'
    | 'highway_assault'
    | 'citadel';
  seed: number;
  enemyCount: number;
  maxConcurrent: number;
  spawnInterval: number;
  composition: Record<EnemyKind, number>; // relative weights
  description: string;
}

export type SoundEventName =
  | 'shoot'
  | 'missile'
  | 'ricochet'
  | 'brick'
  | 'explosion_small'
  | 'explosion_big'
  | 'bonus'
  | 'hit_player'
  | 'siren'
  | 'emp'
  | 'freeze'
  | 'victory'
  | 'defeat';

export interface VfxEvent {
  type:
    | 'muzzle'
    | 'hit_brick'
    | 'hit_steel'
    | 'explosion'
    | 'big_explosion'
    | 'emp_wave'
    | 'bonus_pickup'
    | 'spawn'
    | 'scorch';
  x: number;
  y: number;
  angle?: number;
  color?: string;
}

export interface HUDState {
  levelId: number;
  levelName: string;
  theme: MapTheme;
  status: MatchStatus;
  enemiesRemaining: number; // queued + active
  enemiesTotal: number;
  score: number;
  baseAlive: boolean;
  baseArmorTimer: number;
  freezeTimer: number;
  p1: {
    alive: boolean;
    hp: number;
    maxHp: number;
    lives: number;
    starLevel: number;
    missiles: number;
    shieldTimer: number;
    kills: number;
  };
  p2: {
    active: boolean;
    alive: boolean;
    hp: number;
    maxHp: number;
    lives: number;
    starLevel: number;
    missiles: number;
    shieldTimer: number;
    kills: number;
  };
  defeatReason: 'base' | 'lives' | null;
}

export interface CompactTankSnapshot {
  i: string;
  p: 0 | 1 | 2;
  k: EnemyKind | null;
  x: number;
  y: number;
  d: Direction;
  ta: number;
  hp: number;
  mhp: number;
  l: number;
  sl: number;
  ms: number;
  sh: number;
  iv: number;
  rc: number;
  tp: number;
  el: boolean;
  al: boolean;
  sp: number;
  sc: number;
  kl: number;
}

export interface CompactProjectileSnapshot {
  i: string;
  p: 0 | 1 | 2;
  m: boolean;
  x: number;
  y: number;
  a: number;
}

export interface CompactBonusSnapshot {
  i: string;
  t: BonusType;
  x: number;
  y: number;
  ttl: number;
}

export interface GameStateSnapshot {
  seq: number;
  levelId: number;
  status: MatchStatus;
  tiles: number[]; // length 225 (15x15)
  tileHp: number[]; // length 225
  tanks: CompactTankSnapshot[];
  projectiles: CompactProjectileSnapshot[];
  bonuses: CompactBonusSnapshot[];
  enemiesQueued: number;
  enemiesTotal: number;
  baseArmorTimer: number;
  freezeTimer: number;
  score: number;
  baseAlive: boolean;
  defeatReason: 'base' | 'lives' | null;
  sounds: SoundEventName[];
  vfx: VfxEvent[];
}

export type NetworkPacket =
  | { type: 'hello'; role: 'host' | 'client'; levelId?: number }
  | { type: 'start_match'; levelId: number }
  | { type: 'input'; input: InputState; seq: number }
  | { type: 'snapshot'; data: GameStateSnapshot }
  | { type: 'control'; action: 'pause' | 'resume' | 'restart' | 'menu' | 'next_level'; levelId?: number }
  | { type: 'ping'; ts: number }
  | { type: 'pong'; ts: number };
