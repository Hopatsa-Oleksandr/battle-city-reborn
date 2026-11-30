import {
  ALL_DIRECTIONS,
  BASE_ARMOR_DURATION,
  BASE_TILE_X,
  BASE_TILE_Y,
  BONUS_LABELS,
  BONUS_LIFETIME,
  CORNER_ASSIST_MAX_PX,
  DIR_VECTORS,
  ENEMY_SPAWN_TILES,
  ENEMY_STATS,
  FREEZE_BONUS_DURATION,
  GRID_SIZE,
  MISSILE_BONUS_CHARGES,
  MISSILE_COOLDOWN,
  MISSILE_DAMAGE,
  MISSILE_SPEED,
  MISSILE_TURN_RATE,
  PLAYER_HIT_INVULN,
  PLAYER_MAX_HP,
  PLAYER_RESPAWN_DELAY,
  PLAYER_RESPAWN_SHIELD,
  PLAYER_SPAWN_TILES,
  PLAYER_STAR_STATS,
  PLAYER_STARTING_LIVES,
  PLAYER_STARTING_MISSILES,
  SHIELD_BONUS_DURATION,
  TANK_HALF,
  TILE_SIZE,
  WORLD_SIZE,
} from './constants';
import {
  BASE_WALL_COORDS,
  getLevelConfig,
  isValidTile,
  MapSystem,
  tileIndex,
} from './maps';
import { hapticsEngine } from './haptics';
import { GameRenderer } from './renderer';
import { soundEngine } from './sound';
import {
  BonusEntity,
  BonusType,
  CustomLevelData,
  DailyBonusLoadout,
  Direction,
  EnemyKind,
  GameMode,
  GameStateSnapshot,
  GraphicsQuality,
  HUDState,
  InputState,
  LevelConfig,
  MatchEndPayload,
  MatchStatDelta,
  MatchStatus,
  ProjectileEntity,
  SoundEventName,
  TankEntity,
  TankSkinId,
  TileType,
  VfxEvent,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  const diff = normalizeAngle(b - a);
  return a + diff * t;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HUDState) => void;
  onSnapshotReady?: (snapshot: GameStateSnapshot) => void;
  onVictory?: (levelId: number, score: number) => void;
  onStatEvent?: (delta: MatchStatDelta) => void;
  onMatchEnd?: (payload: MatchEndPayload) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private renderer = new GameRenderer();
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;

  private mode: GameMode = 'solo';
  private quality: GraphicsQuality = 'ultra';
  private dynamicCamera = true;
  private playerSkin: TankSkinId = 'default_cyan';
  private levelConfig: LevelConfig = getLevelConfig(1);
  private customLevelData: CustomLevelData | null = null;
  private status: MatchStatus = 'playing';
  private defeatReason: 'base' | 'lives' | null = null;

  private tiles: TileType[] = [];
  private tileHp: number[] = [];
  private tanks: TankEntity[] = [];
  private projectiles: ProjectileEntity[] = [];
  private bonuses: BonusEntity[] = [];

  private enemyQueue: Array<{ kind: EnemyKind; isElite: boolean }> = [];
  private enemiesTotal = 0;
  private spawnTimer = 0.8;
  private spawnCursor = 0;

  private baseAlive = true;
  private baseArmorTimer = 0;
  private freezeTimer = 0;
  private score = 0;
  private uidCounter = 1;
  private damageTakenThisLevel = false;
  private matchEndReported = false;
  private clientPrevHp = PLAYER_MAX_HP;

  private localInput: InputState = { dir: null, fire: false, missile: false };
  private remoteInput: InputState = { dir: null, fire: false, missile: false };

  // Snapshot & network sync
  private snapshotSeq = 0;
  private snapshotAccum = 0;
  private hudAccum = 0;
  private pendingSounds: SoundEventName[] = [];
  private pendingVfx: VfxEvent[] = [];

  // Client interpolation state
  private clientTargetSnapshot: GameStateSnapshot | null = null;
  private clientInterpolatedTanks = new Map<string, TankEntity>();
  private clientInterpolatedProj = new Map<string, ProjectileEntity>();
  private lastAppliedSeq = -1;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
  }

  public attachCanvas(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.resizeCanvas();
  }

  public resizeCanvas(): void {
    if (!this.canvas || !this.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(WORLD_SIZE * dpr);
    const targetH = Math.round(WORLD_SIZE * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
  }

  public setDynamicCamera(enabled: boolean): void {
    this.dynamicCamera = enabled;
  }

  public setPlayerSkin(skin: TankSkinId): void {
    this.playerSkin = skin;
  }

  public setLocalInput(input: InputState): void {
    this.localInput = input;
  }

  public setRemoteInput(input: InputState): void {
    this.remoteInput = input;
  }

  public getStatus(): MatchStatus {
    return this.status;
  }

  public getLevelId(): number {
    return this.levelConfig.id;
  }

  public startCustomLevel(
    custom: CustomLevelData,
    loadout?: DailyBonusLoadout
  ): void {
    this.customLevelData = custom;
    const generated = MapSystem.fromCustomLevel(custom);
    this.initializeMatch(generated, 'solo', loadout);
  }

  public startLevel(
    levelId: number,
    mode: GameMode,
    loadout?: DailyBonusLoadout
  ): void {
    this.customLevelData = null;
    const generated = MapSystem.generate(levelId);
    this.initializeMatch(generated, mode, loadout);
  }

  private initializeMatch(
    generated: ReturnType<typeof MapSystem.generate>,
    mode: GameMode,
    loadout?: DailyBonusLoadout
  ): void {
    this.mode = mode;
    this.levelConfig = generated.config;

    this.tiles = [...generated.tiles];
    this.tileHp = [...generated.tileHp];
    this.enemyQueue = [...generated.enemyQueue];
    this.enemiesTotal = generated.enemyQueue.length;
    this.tanks = [];
    this.projectiles = [];
    this.bonuses = [];
    this.baseAlive = true;
    this.baseArmorTimer = 0;
    this.freezeTimer = 0;
    this.score = 0;
    this.spawnTimer = 0.7;
    this.spawnCursor = 0;
    this.status = 'playing';
    this.defeatReason = null;
    this.damageTakenThisLevel = false;
    this.matchEndReported = false;
    this.clientPrevHp = PLAYER_MAX_HP;
    this.pendingSounds = [];
    this.pendingVfx = [];
    this.snapshotSeq = 0;
    this.lastAppliedSeq = -1;
    this.clientTargetSnapshot = null;
    this.clientInterpolatedTanks.clear();
    this.clientInterpolatedProj.clear();
    this.renderer.resetEffects();

    // Spawn Player 1 with optional Daily Challenge tactical reserves
    const p1 = this.createPlayerTank(1);
    if (loadout) {
      p1.missiles += loadout.extraMissiles;
      p1.shieldTimer += loadout.extraShieldSec;
      p1.starLevel = Math.max(p1.starLevel, loadout.startStarLevel);
    }
    this.tanks.push(p1);

    // Spawn Player 2 in co-op modes
    if (mode === 'coop_host' || mode === 'coop_client') {
      const p2 = this.createPlayerTank(2);
      if (loadout) {
        p2.missiles += loadout.extraMissiles;
        p2.shieldTimer += loadout.extraShieldSec;
        p2.starLevel = Math.max(p2.starLevel, loadout.startStarLevel);
      }
      this.tanks.push(p2);
    }

    this.emitHud();
    if (mode === 'coop_host') {
      this.broadcastSnapshot();
    }
    this.startLoop();
  }

  public setStatus(next: MatchStatus): void {
    this.status = next;
    if (next !== 'playing') {
      soundEngine.setEngineMoving(false);
    }
    this.emitHud();
    if (this.mode === 'coop_host') {
      this.broadcastSnapshot();
    }
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      this.rafId = window.requestAnimationFrame(tick);
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      this.frame(dt);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    soundEngine.setEngineMoving(false);
    hapticsEngine.cancel();
  }

  public applyNetworkSnapshot(snap: GameStateSnapshot): void {
    if (this.mode !== 'coop_client') return;
    if (snap.seq <= this.lastAppliedSeq && snap.levelId === this.levelConfig.id) {
      return;
    }
    this.lastAppliedSeq = snap.seq;

    if (snap.levelId !== this.levelConfig.id || (snap.status === 'playing' && this.matchEndReported)) {
      this.levelConfig = getLevelConfig(snap.levelId);
      this.damageTakenThisLevel = false;
      this.matchEndReported = false;
      this.clientPrevHp = PLAYER_MAX_HP;
      this.renderer.resetEffects();
      this.clientInterpolatedTanks.clear();
      this.clientInterpolatedProj.clear();
    }

    this.clientTargetSnapshot = snap;
    this.tiles = snap.tiles as TileType[];
    this.tileHp = snap.tileHp;
    this.status = snap.status;
    this.baseAlive = snap.baseAlive;
    this.baseArmorTimer = snap.baseArmorTimer;
    this.freezeTimer = snap.freezeTimer;
    this.score = snap.score;
    this.enemiesTotal = snap.enemiesTotal;
    this.defeatReason = snap.defeatReason;

    // Track local P2 damage on client for no-damage achievement tracking
    const p2Snap = snap.tanks.find((t) => t.p === 2);
    if (p2Snap) {
      if (p2Snap.hp < this.clientPrevHp || p2Snap.l < PLAYER_STARTING_LIVES) {
        this.damageTakenThisLevel = true;
      }
      this.clientPrevHp = p2Snap.hp;
    }

    if ((snap.status === 'victory' || snap.status === 'defeat') && !this.matchEndReported) {
      this.matchEndReported = true;
      const totalKills = snap.tanks
        .filter((t) => t.p > 0)
        .reduce((acc, t) => acc + t.kl, 0);
      this.callbacks.onMatchEnd?.({
        levelId: snap.levelId,
        score: snap.score,
        kills: totalKills,
        victory: snap.status === 'victory',
        noDamage: !this.damageTakenThisLevel,
        mode: this.mode,
      });
    }

    // Trigger synced sounds, haptics & VFX immediately on client
    for (const s of snap.sounds) {
      soundEngine.play(s);
      hapticsEngine.triggerFromSound(s);
    }
    for (const v of snap.vfx) {
      this.renderer.triggerVfx(v, this.quality);
    }

    // Update bonuses directly
    this.bonuses = snap.bonuses.map((b) => ({
      id: b.i,
      type: b.t,
      x: b.x,
      y: b.y,
      ttl: b.ttl,
      pulse: 0,
    }));

    // Seed any newly appeared tanks/projectiles into interpolation maps
    const seenTanks = new Set<string>();
    for (const ct of snap.tanks) {
      seenTanks.add(ct.i);
      const existing = this.clientInterpolatedTanks.get(ct.i);
      if (!existing) {
        this.clientInterpolatedTanks.set(ct.i, {
          id: ct.i,
          isPlayer: ct.p > 0,
          playerSlot: ct.p,
          enemyKind: ct.k,
          x: ct.x,
          y: ct.y,
          dir: ct.d,
          turretAngle: ct.ta,
          vx: 0,
          vy: 0,
          hp: ct.hp,
          maxHp: ct.mhp,
          lives: ct.l,
          starLevel: ct.sl,
          missiles: ct.ms,
          shieldTimer: ct.sh,
          invulnTimer: ct.iv,
          fireCooldown: 0,
          missileCooldown: 0,
          recoil: ct.rc,
          treadPhase: ct.tp,
          isElite: ct.el,
          alive: ct.al,
          respawnTimer: 0,
          spawnEffectTimer: ct.sp,
          aiTimer: 0,
          aiStuckTimer: 0,
          aiTargetDir: ct.d,
          score: ct.sc,
          kills: ct.kl,
        });
      } else {
        // Snap if respawned or large teleport
        const dist = Math.hypot(ct.x - existing.x, ct.y - existing.y);
        if (dist > TILE_SIZE * 2 || (!existing.alive && ct.al)) {
          existing.x = ct.x;
          existing.y = ct.y;
          existing.turretAngle = ct.ta;
        }
        existing.dir = ct.d;
        existing.hp = ct.hp;
        existing.maxHp = ct.mhp;
        existing.lives = ct.l;
        existing.starLevel = ct.sl;
        existing.missiles = ct.ms;
        existing.shieldTimer = ct.sh;
        existing.invulnTimer = ct.iv;
        existing.recoil = ct.rc;
        existing.treadPhase = ct.tp;
        existing.isElite = ct.el;
        existing.alive = ct.al;
        existing.spawnEffectTimer = ct.sp;
        existing.score = ct.sc;
        existing.kills = ct.kl;
      }
    }
    for (const id of Array.from(this.clientInterpolatedTanks.keys())) {
      if (!seenTanks.has(id)) {
        this.clientInterpolatedTanks.delete(id);
      }
    }

    const seenProj = new Set<string>();
    for (const cp of snap.projectiles) {
      seenProj.add(cp.i);
      const existing = this.clientInterpolatedProj.get(cp.i);
      if (!existing) {
        this.clientInterpolatedProj.set(cp.i, {
          id: cp.i,
          ownerId: '',
          isPlayer: cp.p > 0,
          playerSlot: cp.p,
          isMissile: cp.m,
          x: cp.x,
          y: cp.y,
          vx: 0,
          vy: 0,
          angle: cp.a,
          speed: 0,
          damage: 1,
          canBreakSteel: false,
          life: 1,
          targetId: null,
        });
      }
    }
    for (const id of Array.from(this.clientInterpolatedProj.keys())) {
      if (!seenProj.has(id)) {
        this.clientInterpolatedProj.delete(id);
      }
    }

    this.emitHud();
  }

  private frame(dt: number): void {
    if (this.mode === 'coop_client') {
      this.stepClientInterpolation(dt);
    } else if (this.status === 'playing') {
      this.stepSimulation(dt);
    }

    // Smoothly step dynamic camera every frame (including live toggle transitions)
    const focusSlot: 1 | 2 = this.mode === 'coop_client' ? 2 : 1;
    this.renderer.stepCamera(dt, this.dynamicCamera, this.tanks, focusSlot);

    // Update renderer particles & tread trails
    this.renderer.step(this.status === 'playing' ? dt : 0, {
      theme: this.levelConfig.theme,
      tiles: this.tiles,
      tileHp: this.tileHp,
      tanks: this.tanks,
      projectiles: this.projectiles,
      bonuses: this.bonuses,
      baseAlive: this.baseAlive,
      baseArmorTimer: this.baseArmorTimer,
      freezeTimer: this.freezeTimer,
      quality: this.quality,
      playerSkin: this.playerSkin,
    });

    if (this.ctx) {
      this.renderer.render(this.ctx, {
        theme: this.levelConfig.theme,
        tiles: this.tiles,
        tileHp: this.tileHp,
        tanks: this.tanks,
        projectiles: this.projectiles,
        bonuses: this.bonuses,
        baseAlive: this.baseAlive,
        baseArmorTimer: this.baseArmorTimer,
        freezeTimer: this.freezeTimer,
        quality: this.quality,
        playerSkin: this.playerSkin,
      });
    }

    // Broadcast host snapshots at 30 Hz
    if (this.mode === 'coop_host') {
      this.snapshotAccum += dt;
      if (this.snapshotAccum >= 1 / 30) {
        this.snapshotAccum = 0;
        this.broadcastSnapshot();
      }
    }

    // Update React HUD ~12 Hz (plus immediate updates on status/major events)
    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.emitHud();
    }
  }

  private stepClientInterpolation(dt: number): void {
    const snap = this.clientTargetSnapshot;
    if (!snap) return;

    const factor = Math.min(1, dt * 22);
    for (const ct of snap.tanks) {
      const local = this.clientInterpolatedTanks.get(ct.i);
      if (local) {
        local.x = lerp(local.x, ct.x, factor);
        local.y = lerp(local.y, ct.y, factor);
        local.turretAngle = lerpAngle(local.turretAngle, ct.ta, factor);
      }
    }
    for (const cp of snap.projectiles) {
      const local = this.clientInterpolatedProj.get(cp.i);
      if (local) {
        local.x = lerp(local.x, cp.x, Math.min(1, dt * 28));
        local.y = lerp(local.y, cp.y, Math.min(1, dt * 28));
        local.angle = lerpAngle(local.angle, cp.a, Math.min(1, dt * 28));
      }
    }

    this.tanks = Array.from(this.clientInterpolatedTanks.values());
    this.projectiles = Array.from(this.clientInterpolatedProj.values());

    // Local engine rumble feedback for Player 2
    const p2 = this.tanks.find((t) => t.playerSlot === 2 && t.alive);
    soundEngine.setEngineMoving(
      this.status === 'playing' && Boolean(p2 && this.localInput.dir !== null)
    );
  }

  private stepSimulation(dt: number): void {
    // Timers
    if (this.freezeTimer > 0) {
      this.freezeTimer = Math.max(0, this.freezeTimer - dt);
    }

    if (this.baseArmorTimer > 0) {
      this.baseArmorTimer = Math.max(0, this.baseArmorTimer - dt);
      if (this.baseArmorTimer === 0) {
        this.setBaseWallsMaterial(TileType.Brick);
      }
    }

    // Enemy spawning
    const activeEnemies = this.tanks.filter((t) => !t.isPlayer && t.alive).length;
    if (
      this.enemyQueue.length > 0 &&
      activeEnemies < this.levelConfig.maxConcurrent
    ) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const spawned = this.trySpawnEnemy();
        this.spawnTimer = spawned ? this.levelConfig.spawnInterval : 0.6;
      }
    }

    // Update tanks
    let p1Moving = false;
    for (const tank of this.tanks) {
      if (tank.recoil > 0) {
        tank.recoil = Math.max(0, tank.recoil - dt * 6.5);
      }
      if (tank.fireCooldown > 0) {
        tank.fireCooldown = Math.max(0, tank.fireCooldown - dt);
      }
      if (tank.missileCooldown > 0) {
        tank.missileCooldown = Math.max(0, tank.missileCooldown - dt);
      }
      if (tank.shieldTimer > 0) {
        tank.shieldTimer = Math.max(0, tank.shieldTimer - dt);
      }
      if (tank.invulnTimer > 0) {
        tank.invulnTimer = Math.max(0, tank.invulnTimer - dt);
      }
      if (tank.spawnEffectTimer > 0) {
        tank.spawnEffectTimer = Math.max(0, tank.spawnEffectTimer - dt);
      }

      if (!tank.alive) {
        if (tank.isPlayer && tank.lives > 0) {
          tank.respawnTimer -= dt;
          if (tank.respawnTimer <= 0) {
            this.respawnPlayer(tank);
          }
        }
        continue;
      }

      if (tank.isPlayer) {
        const inp = tank.playerSlot === 1 ? this.localInput : this.remoteInput;
        this.updatePlayerTank(tank, inp, dt);
        if (tank.playerSlot === 1 && inp.dir !== null) {
          p1Moving = true;
        }
      } else {
        if (this.freezeTimer <= 0) {
          this.updateEnemyAI(tank, dt);
        }
      }
    }

    soundEngine.setEngineMoving(p1Moving);

    // Update projectiles
    this.updateProjectiles(dt);

    // Update bonuses & player pickup checks
    this.updateBonuses(dt);

    // Check victory / defeat conditions
    this.checkMatchOutcome();
  }

  private createPlayerTank(slot: 1 | 2): TankEntity {
    const sp = PLAYER_SPAWN_TILES[slot];
    return {
      id: `p${slot}`,
      isPlayer: true,
      playerSlot: slot,
      enemyKind: null,
      x: sp.tx * TILE_SIZE + TILE_SIZE / 2,
      y: sp.ty * TILE_SIZE + TILE_SIZE / 2,
      dir: 'up',
      turretAngle: DIR_VECTORS.up.angle,
      vx: 0,
      vy: 0,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      lives: PLAYER_STARTING_LIVES,
      starLevel: 1,
      missiles: PLAYER_STARTING_MISSILES,
      shieldTimer: PLAYER_RESPAWN_SHIELD,
      invulnTimer: 0,
      fireCooldown: 0,
      missileCooldown: 0,
      recoil: 0,
      treadPhase: 0,
      isElite: false,
      alive: true,
      respawnTimer: 0,
      spawnEffectTimer: 0.9,
      aiTimer: 0,
      aiStuckTimer: 0,
      aiTargetDir: 'up',
      score: 0,
      kills: 0,
    };
  }

  private respawnPlayer(tank: TankEntity): void {
    const sp = PLAYER_SPAWN_TILES[tank.playerSlot as 1 | 2];
    tank.x = sp.tx * TILE_SIZE + TILE_SIZE / 2;
    tank.y = sp.ty * TILE_SIZE + TILE_SIZE / 2;
    tank.vx = 0;
    tank.vy = 0;
    tank.dir = 'up';
    tank.turretAngle = DIR_VECTORS.up.angle;
    tank.hp = PLAYER_MAX_HP;
    tank.alive = true;
    tank.shieldTimer = PLAYER_RESPAWN_SHIELD;
    tank.invulnTimer = 0;
    tank.spawnEffectTimer = 0.9;
    this.pushVfx({
      type: 'spawn',
      x: tank.x,
      y: tank.y,
      color: tank.playerSlot === 1 ? '#38BDF8' : '#FBBF24',
    });
  }

  private trySpawnEnemy(): boolean {
    const next = this.enemyQueue[0];
    if (!next) return false;

    for (let attempt = 0; attempt < ENEMY_SPAWN_TILES.length; attempt++) {
      const sp = ENEMY_SPAWN_TILES[(this.spawnCursor + attempt) % ENEMY_SPAWN_TILES.length];
      const sx = sp.tx * TILE_SIZE + TILE_SIZE / 2;
      const sy = sp.ty * TILE_SIZE + TILE_SIZE / 2;

      const blocked = this.tanks.some(
        (t) => t.alive && Math.hypot(t.x - sx, t.y - sy) < TILE_SIZE * 0.95
      );
      if (blocked) continue;

      this.spawnCursor = (this.spawnCursor + attempt + 1) % ENEMY_SPAWN_TILES.length;
      this.enemyQueue.shift();

      const stats = ENEMY_STATS[next.kind];
      const enemy: TankEntity = {
        id: `e_${this.uidCounter++}`,
        isPlayer: false,
        playerSlot: 0,
        enemyKind: next.kind,
        x: sx,
        y: sy,
        dir: 'down',
        turretAngle: DIR_VECTORS.down.angle,
        vx: 0,
        vy: 0,
        hp: stats.hp,
        maxHp: stats.hp,
        lives: 0,
        starLevel: 1,
        missiles: 0,
        shieldTimer: 0,
        invulnTimer: 0,
        fireCooldown: 0.7 + Math.random() * 0.5,
        missileCooldown: 0,
        recoil: 0,
        treadPhase: 0,
        isElite: next.isElite,
        alive: true,
        respawnTimer: 0,
        spawnEffectTimer: 0.9,
        aiTimer: 0.8 + Math.random() * 1.1,
        aiStuckTimer: 0,
        aiTargetDir: 'down',
        score: stats.score,
        kills: 0,
      };

      this.tanks.push(enemy);
      this.pushVfx({ type: 'spawn', x: sx, y: sy, color: '#F87171' });
      return true;
    }

    return false;
  }

  private updatePlayerTank(tank: TankEntity, inp: InputState, dt: number): void {
    const stats = PLAYER_STAR_STATS[tank.starLevel] ?? PLAYER_STAR_STATS[1];
    const onIce = this.getTileAtWorld(tank.x, tank.y) === TileType.Ice;

    let targetVx = 0;
    let targetVy = 0;

    if (inp.dir) {
      tank.dir = inp.dir;
      const dv = DIR_VECTORS[inp.dir];
      targetVx = dv.x * stats.speed;
      targetVy = dv.y * stats.speed;
      tank.turretAngle = lerpAngle(tank.turretAngle, dv.angle, Math.min(1, dt * 24));
    }

    if (onIce) {
      // Smooth inertia on glossy ice
      const accel = inp.dir ? 4.4 : 2.3;
      tank.vx = lerp(tank.vx, targetVx, Math.min(1, dt * accel));
      tank.vy = lerp(tank.vy, targetVy, Math.min(1, dt * accel));
    } else {
      tank.vx = targetVx;
      tank.vy = targetVy;
    }

    const moved = this.moveTankWithCornerAssist(tank, tank.vx * dt, tank.vy * dt, inp.dir);
    tank.treadPhase += moved * 0.65;

    if (inp.fire) {
      this.tryFireBullet(tank);
    }
    if (inp.missile) {
      this.tryFireMissile(tank);
    }
  }

  private updateEnemyAI(tank: TankEntity, dt: number): void {
    const stats = ENEMY_STATS[tank.enemyKind ?? 'basic'];
    tank.aiTimer -= dt;

    const dv = DIR_VECTORS[tank.dir];
    tank.turretAngle = lerpAngle(tank.turretAngle, dv.angle, Math.min(1, dt * 16));

    const prevX = tank.x;
    const prevY = tank.y;
    const speed = stats.speed;
    const moved = this.moveTankWithCornerAssist(
      tank,
      dv.x * speed * dt,
      dv.y * speed * dt,
      tank.dir
    );
    tank.treadPhase += moved * 0.6;

    const deltaDist = Math.hypot(tank.x - prevX, tank.y - prevY);
    const stuck = deltaDist < speed * dt * 0.22;

    if (stuck) {
      tank.aiStuckTimer += dt;
      // If blocked directly by brick wall, shoot through it!
      const aheadX = tank.x + dv.x * (TILE_SIZE * 0.72);
      const aheadY = tank.y + dv.y * (TILE_SIZE * 0.72);
      const aheadTile = this.getTileAtWorld(aheadX, aheadY);
      if (aheadTile === TileType.Brick || aheadTile === TileType.Base) {
        this.tryFireBullet(tank);
      }

      if (tank.aiStuckTimer > 0.28) {
        tank.aiStuckTimer = 0;
        tank.dir = this.chooseSmartEnemyDirection(tank, true);
        tank.aiTimer = 0.75 + Math.random() * 1.25;
      }
    } else {
      tank.aiStuckTimer = 0;
      if (tank.aiTimer <= 0) {
        tank.dir = this.chooseSmartEnemyDirection(tank, false);
        tank.aiTimer = 1.1 + Math.random() * 1.6;
      }
    }

    // Line-of-sight firing reaction toward players or Base HQ
    const losDir = this.findEnemyLineOfSight(tank);
    if (losDir) {
      if (losDir === tank.dir || Math.random() < dt * 4.5) {
        tank.dir = losDir;
        tank.turretAngle = DIR_VECTORS[losDir].angle;
        this.tryFireBullet(tank);
      }
    } else if (Math.random() < dt * 0.85) {
      this.tryFireBullet(tank);
    }
  }

  private chooseSmartEnemyDirection(tank: TankEntity, forceChange: boolean): Direction {
    const baseX = BASE_TILE_X * TILE_SIZE + TILE_SIZE / 2;
    const baseY = BASE_TILE_Y * TILE_SIZE + TILE_SIZE / 2;

    // Pick target: Base HQ 60% of the time, nearest living player 40%
    let targetX = baseX;
    let targetY = baseY;
    const livingPlayers = this.tanks.filter((t) => t.isPlayer && t.alive);
    if (livingPlayers.length > 0 && Math.random() < 0.42) {
      let best = livingPlayers[0];
      let bestD = Infinity;
      for (const p of livingPlayers) {
        const d = Math.hypot(p.x - tank.x, p.y - tank.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      targetX = best.x;
      targetY = best.y;
    }

    const candidates: Array<{ dir: Direction; weight: number }> = [];
    for (const dir of ALL_DIRECTIONS) {
      if (forceChange && dir === tank.dir) continue;
      const v = DIR_VECTORS[dir];
      const probeX = tank.x + v.x * (TILE_SIZE * 0.75);
      const probeY = tank.y + v.y * (TILE_SIZE * 0.75);
      if (probeX < TANK_HALF || probeX > WORLD_SIZE - TANK_HALF || probeY < TANK_HALF || probeY > WORLD_SIZE - TANK_HALF) {
        continue;
      }
      const tile = this.getTileAtWorld(probeX, probeY);
      if (tile === TileType.Steel || tile === TileType.Water) {
        continue;
      }

      let weight = 1.0;
      // Prefer open paths over bricks, though bricks are still valid (can blast through)
      if (tile === TileType.Brick) weight *= 0.48;
      // Bias toward target
      const dx = targetX - tank.x;
      const dy = targetY - tank.y;
      if ((dir === 'down' && dy > 24) || (dir === 'up' && dy < -24)) weight += 1.65;
      if ((dir === 'right' && dx > 24) || (dir === 'left' && dx < -24)) weight += 1.2;
      // Downward aggression toward HQ
      if (dir === 'down') weight += 0.65;
      candidates.push({ dir, weight });
    }

    if (candidates.length === 0) {
      const others = ALL_DIRECTIONS.filter((d) => d !== tank.dir);
      return others[Math.floor(Math.random() * others.length)];
    }

    const total = candidates.reduce((acc, c) => acc + c.weight, 0);
    let roll = Math.random() * total;
    for (const c of candidates) {
      roll -= c.weight;
      if (roll <= 0) return c.dir;
    }
    return candidates[0].dir;
  }

  private findEnemyLineOfSight(tank: TankEntity): Direction | null {
    const alignTol = TILE_SIZE * 0.55;
    const targets: Array<{ x: number; y: number }> = [
      {
        x: BASE_TILE_X * TILE_SIZE + TILE_SIZE / 2,
        y: BASE_TILE_Y * TILE_SIZE + TILE_SIZE / 2,
      },
    ];
    for (const p of this.tanks) {
      if (p.isPlayer && p.alive) targets.push({ x: p.x, y: p.y });
    }

    for (const tgt of targets) {
      let dir: Direction | null = null;
      if (Math.abs(tgt.x - tank.x) < alignTol) {
        dir = tgt.y > tank.y ? 'down' : 'up';
      } else if (Math.abs(tgt.y - tank.y) < alignTol) {
        dir = tgt.x > tank.x ? 'right' : 'left';
      }
      if (!dir) continue;

      // Ensure no Steel blocks line of sight
      const v = DIR_VECTORS[dir];
      const dist = Math.hypot(tgt.x - tank.x, tgt.y - tank.y);
      const steps = Math.min(10, Math.floor(dist / TILE_SIZE));
      let blockedBySteel = false;
      for (let s = 1; s < steps; s++) {
        const px = tank.x + v.x * s * TILE_SIZE;
        const py = tank.y + v.y * s * TILE_SIZE;
        if (this.getTileAtWorld(px, py) === TileType.Steel) {
          blockedBySteel = true;
          break;
        }
      }
      if (!blockedBySteel) return dir;
    }
    return null;
  }

  /**
   * Moves tank with smooth Corner Assist (up to 35% of tile width) so tanks
   * glide cleanly around corners into open corridors instead of snagging.
   */
  private moveTankWithCornerAssist(
    tank: TankEntity,
    dx: number,
    dy: number,
    desiredDir: Direction | null
  ): number {
    const startX = tank.x;
    const startY = tank.y;

    const tryMove = (nx: number, ny: number): boolean => {
      if (
        nx < TANK_HALF ||
        nx > WORLD_SIZE - TANK_HALF ||
        ny < TANK_HALF ||
        ny > WORLD_SIZE - TANK_HALF
      ) {
        return false;
      }
      return !this.collidesSolidTile(nx, ny, TANK_HALF - 1) && !this.collidesOtherTank(tank, nx, ny);
    };

    // Horizontal motion
    if (Math.abs(dx) > 0.0001) {
      const nx = clamp(tank.x + dx, TANK_HALF, WORLD_SIZE - TANK_HALF);
      if (tryMove(nx, tank.y)) {
        tank.x = nx;
      } else if (desiredDir === 'left' || desiredDir === 'right') {
        // Corner Assist vertically toward nearest tile center
        const nearestCenterY = Math.floor(tank.y / TILE_SIZE) * TILE_SIZE + TILE_SIZE / 2;
        const diffY = nearestCenterY - tank.y;
        if (Math.abs(diffY) > 0.5 && Math.abs(diffY) <= CORNER_ASSIST_MAX_PX) {
          const nudge = Math.sign(diffY) * Math.min(Math.abs(diffY), Math.abs(dx) * 1.35 + 1.2);
          if (tryMove(tank.x, tank.y + nudge)) {
            tank.y += nudge;
            if (tryMove(nx, tank.y)) {
              tank.x = nx;
            }
          }
        } else {
          // Also check adjacent row if slightly past half
          const altRow =
            tank.y % TILE_SIZE < TILE_SIZE / 2
              ? Math.floor(tank.y / TILE_SIZE) - 1
              : Math.floor(tank.y / TILE_SIZE) + 1;
          const altCenterY = altRow * TILE_SIZE + TILE_SIZE / 2;
          const altDiff = altCenterY - tank.y;
          if (Math.abs(altDiff) <= CORNER_ASSIST_MAX_PX) {
            const nudge = Math.sign(altDiff) * Math.min(Math.abs(altDiff), Math.abs(dx) * 1.35 + 1.2);
            if (tryMove(tank.x, tank.y + nudge)) {
              tank.y += nudge;
            }
          }
        }
      }
    }

    // Vertical motion
    if (Math.abs(dy) > 0.0001) {
      const ny = clamp(tank.y + dy, TANK_HALF, WORLD_SIZE - TANK_HALF);
      if (tryMove(tank.x, ny)) {
        tank.y = ny;
      } else if (desiredDir === 'up' || desiredDir === 'down') {
        // Corner Assist horizontally toward nearest tile center
        const nearestCenterX = Math.floor(tank.x / TILE_SIZE) * TILE_SIZE + TILE_SIZE / 2;
        const diffX = nearestCenterX - tank.x;
        if (Math.abs(diffX) > 0.5 && Math.abs(diffX) <= CORNER_ASSIST_MAX_PX) {
          const nudge = Math.sign(diffX) * Math.min(Math.abs(diffX), Math.abs(dy) * 1.35 + 1.2);
          if (tryMove(tank.x + nudge, tank.y)) {
            tank.x += nudge;
            if (tryMove(tank.x, ny)) {
              tank.y = ny;
            }
          }
        } else {
          const altCol =
            tank.x % TILE_SIZE < TILE_SIZE / 2
              ? Math.floor(tank.x / TILE_SIZE) - 1
              : Math.floor(tank.x / TILE_SIZE) + 1;
          const altCenterX = altCol * TILE_SIZE + TILE_SIZE / 2;
          const altDiff = altCenterX - tank.x;
          if (Math.abs(altDiff) <= CORNER_ASSIST_MAX_PX) {
            const nudge = Math.sign(altDiff) * Math.min(Math.abs(altDiff), Math.abs(dy) * 1.35 + 1.2);
            if (tryMove(tank.x + nudge, tank.y)) {
              tank.x += nudge;
            }
          }
        }
      }
    }

    return Math.hypot(tank.x - startX, tank.y - startY);
  }

  private collidesSolidTile(x: number, y: number, half: number): boolean {
    const minTx = Math.floor((x - half) / TILE_SIZE);
    const maxTx = Math.floor((x + half) / TILE_SIZE);
    const minTy = Math.floor((y - half) / TILE_SIZE);
    const maxTy = Math.floor((y + half) / TILE_SIZE);

    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (!isValidTile(tx, ty)) return true;
        const t = this.tiles[tileIndex(tx, ty)];
        if (
          t === TileType.Brick ||
          t === TileType.Steel ||
          t === TileType.Water ||
          t === TileType.Base ||
          t === TileType.BaseDestroyed
        ) {
          return true;
        }
      }
    }
    return false;
  }

  private collidesOtherTank(self: TankEntity, nx: number, ny: number): boolean {
    const minDist = TANK_HALF * 1.85;
    for (const other of this.tanks) {
      if (other === self || !other.alive) continue;
      // Allow players to pass smoothly if overlapping right at spawn
      const curDist = Math.hypot(other.x - self.x, other.y - self.y);
      const nextDist = Math.hypot(other.x - nx, other.y - ny);
      if (nextDist < minDist && nextDist < curDist) {
        return true;
      }
    }
    return false;
  }

  private tryFireBullet(tank: TankEntity): void {
    if (tank.fireCooldown > 0) return;

    const activeOwned = this.projectiles.filter(
      (p) => p.ownerId === tank.id && !p.isMissile
    ).length;

    let speed: number;
    let cooldown: number;
    let maxBullets: number;
    let canBreakSteel: boolean;
    let damage = 1;

    if (tank.isPlayer) {
      const st = PLAYER_STAR_STATS[tank.starLevel] ?? PLAYER_STAR_STATS[1];
      speed = st.bulletSpeed;
      cooldown = st.cooldown;
      maxBullets = st.maxBullets;
      canBreakSteel = st.canBreakSteel;
      damage = st.damage;
    } else {
      const st = ENEMY_STATS[tank.enemyKind ?? 'basic'];
      speed = st.bulletSpeed;
      cooldown = st.cooldown;
      maxBullets = 1;
      canBreakSteel = st.canBreakSteel;
    }

    if (activeOwned >= maxBullets) return;

    const dv = DIR_VECTORS[tank.dir];
    const muzzleX = tank.x + dv.x * (TANK_HALF + 6);
    const muzzleY = tank.y + dv.y * (TANK_HALF + 6);

    tank.fireCooldown = cooldown;
    tank.recoil = 1;

    this.projectiles.push({
      id: `b_${this.uidCounter++}`,
      ownerId: tank.id,
      isPlayer: tank.isPlayer,
      playerSlot: tank.playerSlot,
      isMissile: false,
      x: muzzleX,
      y: muzzleY,
      vx: dv.x * speed,
      vy: dv.y * speed,
      angle: dv.angle,
      speed,
      damage,
      canBreakSteel,
      life: 4.5,
      targetId: null,
    });

    this.pushVfx({ type: 'muzzle', x: muzzleX, y: muzzleY, angle: dv.angle });
    if (tank.isPlayer) {
      this.pushSound('shoot');
    }
  }

  private tryFireMissile(tank: TankEntity): void {
    if (!tank.isPlayer || tank.missiles <= 0 || tank.missileCooldown > 0) return;

    tank.missiles -= 1;
    tank.missileCooldown = MISSILE_COOLDOWN;
    tank.recoil = 1;

    const dv = DIR_VECTORS[tank.dir];
    const muzzleX = tank.x + dv.x * (TANK_HALF + 7);
    const muzzleY = tank.y + dv.y * (TANK_HALF + 7);

    this.projectiles.push({
      id: `m_${this.uidCounter++}`,
      ownerId: tank.id,
      isPlayer: true,
      playerSlot: tank.playerSlot,
      isMissile: true,
      x: muzzleX,
      y: muzzleY,
      vx: dv.x * MISSILE_SPEED,
      vy: dv.y * MISSILE_SPEED,
      angle: dv.angle,
      speed: MISSILE_SPEED,
      damage: MISSILE_DAMAGE,
      canBreakSteel: false,
      life: 6.0,
      targetId: null,
    });

    this.pushVfx({ type: 'muzzle', x: muzzleX, y: muzzleY, angle: dv.angle });
    this.pushSound('missile');
  }

  private updateProjectiles(dt: number): void {
    const toRemove = new Set<string>();

    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (toRemove.has(p.id)) continue;

      p.life -= dt;
      if (p.life <= 0) {
        toRemove.add(p.id);
        continue;
      }

      // Homing missile steering toward nearest live enemy + steel obstacle avoidance
      if (p.isMissile) {
        const target = this.findNearestEnemy(p.x, p.y);
        if (target) {
          p.targetId = target.id;
          let desiredAngle = Math.atan2(target.y - p.y, target.x - p.x);

          // Check ahead for indestructible steel and gently steer around it
          const probeX = p.x + Math.cos(p.angle) * (TILE_SIZE * 0.85);
          const probeY = p.y + Math.sin(p.angle) * (TILE_SIZE * 0.85);
          if (this.getTileAtWorld(probeX, probeY) === TileType.Steel) {
            const leftX = p.x + Math.cos(p.angle - 0.9) * (TILE_SIZE * 0.85);
            const leftY = p.y + Math.sin(p.angle - 0.9) * (TILE_SIZE * 0.85);
            const leftClear = this.getTileAtWorld(leftX, leftY) !== TileType.Steel;
            desiredAngle = p.angle + (leftClear ? -1.1 : 1.1);
          }

          const diff = normalizeAngle(desiredAngle - p.angle);
          const maxTurn = MISSILE_TURN_RATE * dt;
          p.angle = normalizeAngle(p.angle + clamp(diff, -maxTurn, maxTurn));
          p.vx = Math.cos(p.angle) * p.speed;
          p.vy = Math.sin(p.angle) * p.speed;
        }
      }

      // Sub-step movement to prevent tunneling through walls
      const steps = 2;
      const stepDt = dt / steps;
      let hitSomething = false;

      for (let s = 0; s < steps; s++) {
        p.x += p.vx * stepDt;
        p.y += p.vy * stepDt;

        // World bounds
        if (p.x < 2 || p.x > WORLD_SIZE - 2 || p.y < 2 || p.y > WORLD_SIZE - 2) {
          this.pushVfx({ type: 'hit_steel', x: clamp(p.x, 4, WORLD_SIZE - 4), y: clamp(p.y, 4, WORLD_SIZE - 4) });
          if (p.isPlayer) this.pushSound('ricochet');
          hitSomething = true;
          break;
        }

        // Tile collision (Water, Forest, Ice allow projectiles to fly over!)
        const tx = Math.floor(p.x / TILE_SIZE);
        const ty = Math.floor(p.y / TILE_SIZE);
        if (isValidTile(tx, ty)) {
          const idx = tileIndex(tx, ty);
          const tile = this.tiles[idx];

          if (tile === TileType.Brick) {
            const dmg = p.isMissile ? 2 : p.canBreakSteel ? 2 : 1;
            this.tileHp[idx] = Math.max(0, this.tileHp[idx] - dmg);
            if (this.tileHp[idx] <= 0) {
              this.tiles[idx] = TileType.Empty;
            }
            this.pushVfx({
              type: p.isMissile ? 'explosion' : 'hit_brick',
              x: p.x,
              y: p.y,
            });
            this.pushSound(p.isMissile ? 'explosion_small' : 'brick');
            // Alert siren if enemy attacks brick wall directly guarding HQ
            if (
              !p.isPlayer &&
              Math.abs(tx - BASE_TILE_X) <= 1 &&
              ty >= BASE_TILE_Y - 1
            ) {
              this.pushSound('siren');
            }
            hitSomething = true;
            break;
          }

          if (tile === TileType.Steel) {
            if (p.canBreakSteel) {
              this.tileHp[idx] = Math.max(0, this.tileHp[idx] - 1);
              if (this.tileHp[idx] <= 0) {
                this.tiles[idx] = TileType.Empty;
              }
              this.pushVfx({ type: 'explosion', x: p.x, y: p.y });
              this.pushSound('brick');
            } else {
              this.pushVfx({
                type: p.isMissile ? 'explosion' : 'hit_steel',
                x: p.x,
                y: p.y,
              });
              this.pushSound(p.isMissile ? 'explosion_small' : 'ricochet');
            }
            hitSomething = true;
            break;
          }

          if (tile === TileType.Base) {
            // Friendly fire on Base is also prevented for players? Wait: classic Dendy allows destroying own base,
            // but in tactical co-op keeping players from accidentally grieving base with homing rockets feels MUCH better!
            // Let's block player bullets on base harmlessly with a shield spark, while enemy bullets destroy Base!
            if (!p.isPlayer) {
              this.tiles[idx] = TileType.BaseDestroyed;
              this.baseAlive = false;
              this.pushVfx({
                type: 'big_explosion',
                x: tx * TILE_SIZE + TILE_SIZE / 2,
                y: ty * TILE_SIZE + TILE_SIZE / 2,
              });
              this.pushSound('explosion_big');
              this.pushSound('defeat');
              this.status = 'defeat';
              this.defeatReason = 'base';
              this.reportMatchEnd(false);
              this.emitHud();
              if (this.mode === 'coop_host') this.broadcastSnapshot();
            } else {
              this.pushVfx({ type: 'hit_steel', x: p.x, y: p.y });
              this.pushSound('ricochet');
            }
            hitSomething = true;
            break;
          }
        }

        // Tank collision
        for (const tank of this.tanks) {
          if (!tank.alive) continue;
          if (tank.id === p.ownerId) continue;

          // FRIENDLY FIRE COMPLETELY DISABLED:
          // Player projectiles pass straight through allied players with ZERO damage, stop, or push!
          if (p.isPlayer && tank.isPlayer) continue;
          // Enemy projectiles pass through other enemies
          if (!p.isPlayer && !tank.isPlayer) continue;

          const hitR = TANK_HALF + (p.isMissile ? 5 : 3);
          if (Math.hypot(tank.x - p.x, tank.y - p.y) <= hitR) {
            this.handleTankHit(tank, p);
            hitSomething = true;
            break;
          }
        }
        if (hitSomething) break;
      }

      if (hitSomething) {
        toRemove.add(p.id);
      }
    }

    // Bullet-vs-bullet interception (opposing factions cancel each other out)
    for (let i = 0; i < this.projectiles.length; i++) {
      const a = this.projectiles[i];
      if (toRemove.has(a.id)) continue;
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const b = this.projectiles[j];
        if (toRemove.has(b.id)) continue;
        if (a.isPlayer === b.isPlayer) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) < 10) {
          toRemove.add(a.id);
          toRemove.add(b.id);
          this.pushVfx({ type: 'hit_steel', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        }
      }
    }

    if (toRemove.size > 0) {
      this.projectiles = this.projectiles.filter((p) => !toRemove.has(p.id));
    }
  }

  private handleTankHit(tank: TankEntity, proj: ProjectileEntity): void {
    if (tank.isPlayer) {
      // Shield or post-hit invulnerability absorbs hit harmlessly
      if (tank.shieldTimer > 0 || tank.invulnTimer > 0) {
        this.pushVfx({ type: 'hit_steel', x: proj.x, y: proj.y });
        this.pushSound('ricochet');
        return;
      }

      tank.hp = Math.max(0, tank.hp - 1);
      this.damageTakenThisLevel = true;
      if (tank.hp > 0) {
        // 1.5s invulnerability + spark/smoke VFX
        tank.invulnTimer = PLAYER_HIT_INVULN;
        this.pushVfx({ type: 'explosion', x: proj.x, y: proj.y });
        this.pushSound('hit_player');
      } else {
        // Tank destroyed -> consume 1 life, downgrade star level by 1 (min 1), queue respawn
        tank.alive = false;
        tank.lives = Math.max(0, tank.lives - 1);
        tank.starLevel = Math.max(1, tank.starLevel - 1);
        tank.respawnTimer = PLAYER_RESPAWN_DELAY;
        this.pushVfx({ type: 'big_explosion', x: tank.x, y: tank.y });
        this.pushSound('explosion_big');
      }
      this.emitHud();
      return;
    }

    // Enemy hit by player projectile
    tank.hp -= proj.damage;
    if (tank.hp > 0) {
      this.pushVfx({
        type: proj.isMissile ? 'explosion' : 'hit_steel',
        x: proj.x,
        y: proj.y,
      });
      this.pushSound(proj.isMissile ? 'explosion_small' : 'ricochet');
    } else {
      this.destroyEnemy(tank, proj.ownerId, proj.isMissile);
    }
  }

  private destroyEnemy(enemy: TankEntity, killerId: string | null, byMissile = false): void {
    if (!enemy.alive) return;
    enemy.alive = false;

    const isHeavy = enemy.enemyKind === 'heavy';
    this.pushVfx({
      type: isHeavy ? 'big_explosion' : 'explosion',
      x: enemy.x,
      y: enemy.y,
    });
    this.pushSound(isHeavy ? 'explosion_big' : 'explosion_small');

    this.score += enemy.score;
    if (killerId) {
      const killer = this.tanks.find((t) => t.id === killerId);
      if (killer) {
        killer.kills += 1;
        killer.score += enemy.score;
      }
    }

    this.callbacks.onStatEvent?.({
      kills: 1,
      heavyKills: isHeavy ? 1 : 0,
      missileKills: byMissile ? 1 : 0,
    });

    if (enemy.isElite) {
      this.spawnBonus();
    }

    // Remove dead enemy from active list
    this.tanks = this.tanks.filter((t) => t.id !== enemy.id);
    this.emitHud();
  }

  private spawnBonus(): void {
    const types: BonusType[] = [
      'star',
      'missile',
      'bomb',
      'shovel',
      'shield',
      'freeze',
      'medkit',
    ];
    // Weighted toward fun tactical upgrades (star, missile, shield, medkit)
    const weighted: BonusType[] = [
      'star',
      'star',
      'missile',
      'missile',
      'shield',
      'medkit',
      'shovel',
      'freeze',
      'bomb',
    ];
    const type = weighted[Math.floor(Math.random() * weighted.length)] ?? types[0];

    // Pick a reachable tile that isn't Water, Steel, or Base
    for (let attempt = 0; attempt < 30; attempt++) {
      const tx = 1 + Math.floor(Math.random() * (GRID_SIZE - 2));
      const ty = 2 + Math.floor(Math.random() * (GRID_SIZE - 4));
      const tile = this.tiles[tileIndex(tx, ty)];
      if (
        tile === TileType.Empty ||
        tile === TileType.Forest ||
        tile === TileType.Ice
      ) {
        const bx = tx * TILE_SIZE + TILE_SIZE / 2;
        const by = ty * TILE_SIZE + TILE_SIZE / 2;
        this.bonuses.push({
          id: `bn_${this.uidCounter++}`,
          type,
          x: bx,
          y: by,
          ttl: BONUS_LIFETIME,
          pulse: 0,
        });
        this.pushVfx({
          type: 'spawn',
          x: bx,
          y: by,
          color: BONUS_LABELS[type].color,
        });
        return;
      }
    }
  }

  private updateBonuses(dt: number): void {
    for (let i = this.bonuses.length - 1; i >= 0; i--) {
      const b = this.bonuses[i];
      b.ttl -= dt;
      if (b.ttl <= 0) {
        this.bonuses.splice(i, 1);
        continue;
      }

      for (const tank of this.tanks) {
        if (!tank.isPlayer || !tank.alive) continue;
        if (Math.hypot(tank.x - b.x, tank.y - b.y) < TANK_HALF + 16) {
          this.applyBonus(tank, b);
          this.bonuses.splice(i, 1);
          break;
        }
      }
    }
  }

  private applyBonus(tank: TankEntity, bonus: BonusEntity): void {
    this.score += 150;
    this.pushVfx({
      type: 'bonus_pickup',
      x: bonus.x,
      y: bonus.y,
      color: BONUS_LABELS[bonus.type].color,
    });

    let reachedMaxStar = false;
    let empUsed = false;

    switch (bonus.type) {
      case 'star':
        tank.starLevel = Math.min(4, tank.starLevel + 1);
        if (tank.starLevel >= 4) reachedMaxStar = true;
        this.pushSound('bonus');
        break;
      case 'missile':
        tank.missiles += MISSILE_BONUS_CHARGES;
        this.pushSound('bonus');
        break;
      case 'bomb': {
        empUsed = true;
        this.pushSound('emp');
        this.pushVfx({ type: 'emp_wave', x: tank.x, y: tank.y });
        const enemies = this.tanks.filter((t) => !t.isPlayer && t.alive);
        for (const e of enemies) {
          this.destroyEnemy(e, tank.id, false);
        }
        break;
      }
      case 'shovel':
        this.baseArmorTimer = BASE_ARMOR_DURATION;
        this.setBaseWallsMaterial(TileType.Steel);
        this.pushSound('bonus');
        break;
      case 'shield':
        tank.shieldTimer = Math.max(tank.shieldTimer, SHIELD_BONUS_DURATION);
        this.pushSound('bonus');
        break;
      case 'freeze':
        this.freezeTimer = FREEZE_BONUS_DURATION;
        this.pushSound('freeze');
        break;
      case 'medkit':
        tank.hp = Math.min(PLAYER_MAX_HP, tank.hp + 1);
        this.pushSound('bonus');
        break;
    }

    this.callbacks.onStatEvent?.({
      bonusesCollected: 1,
      reachedMaxStar,
      empUsed,
    });

    this.emitHud();
  }

  private setBaseWallsMaterial(material: TileType.Brick | TileType.Steel): void {
    for (const c of BASE_WALL_COORDS) {
      const idx = tileIndex(c.tx, c.ty);
      if (this.tiles[idx] === TileType.Base || this.tiles[idx] === TileType.BaseDestroyed) {
        continue;
      }
      this.tiles[idx] = material;
      this.tileHp[idx] = material === TileType.Brick ? 4 : 2;
    }
  }

  private findNearestEnemy(x: number, y: number): TankEntity | null {
    let best: TankEntity | null = null;
    let bestDist = Infinity;
    for (const t of this.tanks) {
      if (t.isPlayer || !t.alive) continue;
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  private checkMatchOutcome(): void {
    if (this.status !== 'playing') return;

    // Check if all players are permanently out of lives
    const players = this.tanks.filter((t) => t.isPlayer);
    const anyPlayerLeft = players.some((p) => p.alive || p.lives > 0);
    if (!anyPlayerLeft) {
      this.status = 'defeat';
      this.defeatReason = 'lives';
      this.pushSound('defeat');
      soundEngine.setEngineMoving(false);
      this.reportMatchEnd(false);
      this.emitHud();
      if (this.mode === 'coop_host') this.broadcastSnapshot();
      return;
    }

    // Check victory (queue empty & no living enemies)
    const activeEnemies = this.tanks.filter((t) => !t.isPlayer && t.alive).length;
    if (this.enemyQueue.length === 0 && activeEnemies === 0) {
      this.status = 'victory';
      this.pushSound('victory');
      soundEngine.setEngineMoving(false);
      if (!this.customLevelData) {
        this.callbacks.onVictory?.(this.levelConfig.id, this.score);
      }
      this.reportMatchEnd(true);
      this.emitHud();
      if (this.mode === 'coop_host') this.broadcastSnapshot();
    }
  }

  private reportMatchEnd(victory: boolean): void {
    if (this.matchEndReported) return;
    this.matchEndReported = true;
    const totalKills = this.tanks
      .filter((t) => t.isPlayer)
      .reduce((acc, t) => acc + t.kills, 0);
    this.callbacks.onMatchEnd?.({
      levelId: this.levelConfig.id,
      score: this.score,
      kills: totalKills,
      victory,
      noDamage: !this.damageTakenThisLevel,
      mode: this.mode,
      isCustom: Boolean(this.customLevelData),
    });
  }

  private getTileAtWorld(x: number, y: number): TileType {
    const tx = Math.floor(x / TILE_SIZE);
    const ty = Math.floor(y / TILE_SIZE);
    if (!isValidTile(tx, ty)) return TileType.Steel;
    return this.tiles[tileIndex(tx, ty)];
  }

  private pushSound(name: SoundEventName): void {
    soundEngine.play(name);
    hapticsEngine.triggerFromSound(name);
    if (this.mode === 'coop_host') {
      this.pendingSounds.push(name);
    }
  }

  private pushVfx(ev: VfxEvent): void {
    this.renderer.triggerVfx(ev, this.quality);
    if (this.mode === 'coop_host') {
      this.pendingVfx.push(ev);
    }
  }

  private broadcastSnapshot(): void {
    if (!this.callbacks.onSnapshotReady) return;
    const snap: GameStateSnapshot = {
      seq: ++this.snapshotSeq,
      levelId: this.levelConfig.id,
      status: this.status,
      tiles: this.tiles,
      tileHp: this.tileHp,
      tanks: this.tanks.map((t) => ({
        i: t.id,
        p: t.playerSlot,
        k: t.enemyKind,
        x: Math.round(t.x * 10) / 10,
        y: Math.round(t.y * 10) / 10,
        d: t.dir,
        ta: Math.round(t.turretAngle * 100) / 100,
        hp: t.hp,
        mhp: t.maxHp,
        l: t.lives,
        sl: t.starLevel,
        ms: t.missiles,
        sh: Math.round(t.shieldTimer * 10) / 10,
        iv: Math.round(t.invulnTimer * 10) / 10,
        rc: Math.round(t.recoil * 100) / 100,
        tp: Math.round(t.treadPhase * 10) / 10,
        el: t.isElite,
        al: t.alive,
        sp: Math.round(t.spawnEffectTimer * 10) / 10,
        sc: t.score,
        kl: t.kills,
      })),
      projectiles: this.projectiles.map((p) => ({
        i: p.id,
        p: p.playerSlot,
        m: p.isMissile,
        x: Math.round(p.x * 10) / 10,
        y: Math.round(p.y * 10) / 10,
        a: Math.round(p.angle * 100) / 100,
      })),
      bonuses: this.bonuses.map((b) => ({
        i: b.id,
        t: b.type,
        x: Math.round(b.x),
        y: Math.round(b.y),
        ttl: Math.round(b.ttl * 10) / 10,
      })),
      enemiesQueued: this.enemyQueue.length,
      enemiesTotal: this.enemiesTotal,
      baseArmorTimer: Math.round(this.baseArmorTimer * 10) / 10,
      freezeTimer: Math.round(this.freezeTimer * 10) / 10,
      score: this.score,
      baseAlive: this.baseAlive,
      defeatReason: this.defeatReason,
      sounds: this.pendingSounds.splice(0, this.pendingSounds.length),
      vfx: this.pendingVfx.splice(0, this.pendingVfx.length),
    };
    this.callbacks.onSnapshotReady(snap);
  }

  private emitHud(): void {
    const p1 = this.tanks.find((t) => t.playerSlot === 1);
    const p2 = this.tanks.find((t) => t.playerSlot === 2);
    const activeEnemies = this.tanks.filter((t) => !t.isPlayer && t.alive).length;
    const queued =
      this.mode === 'coop_client' && this.clientTargetSnapshot
        ? this.clientTargetSnapshot.enemiesQueued
        : this.enemyQueue.length;

    this.callbacks.onHudUpdate({
      levelId: this.levelConfig.id,
      levelName: this.levelConfig.name,
      theme: this.levelConfig.theme,
      status: this.status,
      enemiesRemaining: queued + activeEnemies,
      enemiesTotal: this.enemiesTotal,
      score: this.score,
      baseAlive: this.baseAlive,
      baseArmorTimer: this.baseArmorTimer,
      freezeTimer: this.freezeTimer,
      p1: {
        alive: p1?.alive ?? false,
        hp: p1?.hp ?? 0,
        maxHp: p1?.maxHp ?? PLAYER_MAX_HP,
        lives: p1?.lives ?? 0,
        starLevel: p1?.starLevel ?? 1,
        missiles: p1?.missiles ?? 0,
        shieldTimer: p1?.shieldTimer ?? 0,
        kills: p1?.kills ?? 0,
      },
      p2: {
        active: this.mode !== 'solo' && Boolean(p2),
        alive: p2?.alive ?? false,
        hp: p2?.hp ?? 0,
        maxHp: p2?.maxHp ?? PLAYER_MAX_HP,
        lives: p2?.lives ?? 0,
        starLevel: p2?.starLevel ?? 1,
        missiles: p2?.missiles ?? 0,
        shieldTimer: p2?.shieldTimer ?? 0,
        kills: p2?.kills ?? 0,
      },
      defeatReason: this.defeatReason,
    });
  }
}
