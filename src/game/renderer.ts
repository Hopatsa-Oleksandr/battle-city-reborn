import {
  BASE_ARMOR_WARNING,
  BASE_TILE_X,
  BASE_TILE_Y,
  BONUS_LABELS,
  DIR_VECTORS,
  GRID_SIZE,
  THEME_PALETTES,
  TILE_SIZE,
  WORLD_SIZE,
} from './constants';
import { getTankSkinConfig } from './dailyChallenges';
import { tileIndex } from './maps';
import {
  BonusEntity,
  GraphicsQuality,
  MapTheme,
  ProjectileEntity,
  TankEntity,
  TankSkinId,
  TileType,
  VfxEvent,
} from './types';

interface Particle {
  active: boolean;
  kind: 'spark' | 'fire' | 'smoke' | 'debris' | 'ring';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  rot: number;
  vrot: number;
}

interface TreadMark {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
}

interface ScorchMark {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

interface ThemeSpriteCache {
  theme: MapTheme;
  ground: HTMLCanvasElement;
  bricks: HTMLCanvasElement[]; // index 0..3 -> hp 1..4
  steel: HTMLCanvasElement;
  ice: HTMLCanvasElement;
  forest: HTMLCanvasElement;
}

export interface RenderSceneData {
  theme: MapTheme;
  tiles: TileType[];
  tileHp: number[];
  tanks: TankEntity[];
  projectiles: ProjectileEntity[];
  bonuses: BonusEntity[];
  baseAlive: boolean;
  baseArmorTimer: number;
  freezeTimer: number;
  quality: GraphicsQuality;
  playerSkin?: TankSkinId;
}

const MAX_PARTICLES = 420;
const MAX_TREAD_MARKS = 260;
const MAX_SCORCHES = 48;
const DYNAMIC_CAM_ZOOM = 1.24;

export class GameRenderer {
  private cache: ThemeSpriteCache | null = null;
  private particles: Particle[] = [];
  private particleCursor = 0;
  private treadMarks: TreadMark[] = [];
  private scorches: ScorchMark[] = [];
  private time = 0;
  private shakeIntensity = 0;
  private empFlash = 0;
  private empWaveRadius = 0;
  private empWaveActive = false;
  private empOriginX = WORLD_SIZE / 2;
  private empOriginY = WORLD_SIZE / 2;
  private lastTreadPos = new Map<string, { x: number; y: number }>();

  // Smooth dynamic follow camera state (logical world coordinates)
  private camX = WORLD_SIZE / 2;
  private camY = WORLD_SIZE / 2;
  private camZoom = 1;
  private camInitialized = false;

  constructor() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        kind: 'spark',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 2,
        endSize: 0,
        life: 0,
        maxLife: 1,
        color: '#fff',
        alpha: 1,
        rot: 0,
        vrot: 0,
      });
    }
  }

  public resetEffects(): void {
    for (const p of this.particles) p.active = false;
    this.treadMarks = [];
    this.scorches = [];
    this.lastTreadPos.clear();
    this.shakeIntensity = 0;
    this.empFlash = 0;
    this.empWaveActive = false;
    this.camInitialized = false;
  }

  public stepCamera(
    dt: number,
    enabled: boolean,
    tanks: TankEntity[],
    focusSlot: 1 | 2
  ): void {
    const targetZoom = enabled ? DYNAMIC_CAM_ZOOM : 1;
    let targetX = WORLD_SIZE / 2;
    let targetY = WORLD_SIZE / 2;

    if (enabled) {
      const focusTank =
        tanks.find((t) => t.playerSlot === focusSlot && t.alive) ??
        tanks.find((t) => t.isPlayer && t.alive) ??
        null;

      if (focusTank) {
        const vec = DIR_VECTORS[focusTank.dir];
        targetX = focusTank.x + vec.x * 22;
        targetY = focusTank.y + vec.y * 22;
      } else {
        targetX = WORLD_SIZE / 2;
        targetY = WORLD_SIZE * 0.65;
      }

      const targetHalf = WORLD_SIZE / (2 * targetZoom);
      targetX = Math.max(targetHalf, Math.min(WORLD_SIZE - targetHalf, targetX));
      targetY = Math.max(targetHalf, Math.min(WORLD_SIZE - targetHalf, targetY));
    }

    if (!this.camInitialized) {
      this.camZoom = targetZoom;
      this.camX = targetX;
      this.camY = targetY;
      this.camInitialized = true;
      return;
    }

    // Framerate-independent exponential damping for smooth lag at 60/120+ FPS
    const zoomAlpha = 1 - Math.exp(-dt * 5.2);
    this.camZoom += (targetZoom - this.camZoom) * zoomAlpha;
    if (!enabled && Math.abs(this.camZoom - 1) < 0.001) {
      this.camZoom = 1;
    }

    const followSpeed = enabled ? 4.0 : 7.5;
    const followAlpha = 1 - Math.exp(-dt * followSpeed);
    this.camX += (targetX - this.camX) * followAlpha;
    this.camY += (targetY - this.camY) * followAlpha;

    // Strictly clamp camera center inside the arena so edges never expose empty space
    const halfView = WORLD_SIZE / (2 * Math.max(1, this.camZoom));
    this.camX = Math.max(halfView, Math.min(WORLD_SIZE - halfView, this.camX));
    this.camY = Math.max(halfView, Math.min(WORLD_SIZE - halfView, this.camY));
  }

  public addShake(amount: number): void {
    this.shakeIntensity = Math.min(14, Math.max(this.shakeIntensity, amount));
  }

  public triggerVfx(ev: VfxEvent, quality: GraphicsQuality): void {
    const dense = quality === 'ultra';
    switch (ev.type) {
      case 'muzzle': {
        const a = ev.angle ?? 0;
        this.spawnParticle('fire', ev.x, ev.y, Math.cos(a) * 35, Math.sin(a) * 35, 11, 2, 0.11, '#FEF08A');
        const count = dense ? 6 : 3;
        for (let i = 0; i < count; i++) {
          const spread = a + (Math.random() - 0.5) * 0.85;
          const spd = 80 + Math.random() * 140;
          this.spawnParticle(
            'spark',
            ev.x,
            ev.y,
            Math.cos(spread) * spd,
            Math.sin(spread) * spd,
            2.5,
            0.5,
            0.16 + Math.random() * 0.1,
            '#FDBA74'
          );
        }
        break;
      }

      case 'hit_brick': {
        const count = dense ? 10 : 5;
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 45 + Math.random() * 125;
          this.spawnParticle(
            'debris',
            ev.x,
            ev.y,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            4.5 + Math.random() * 3,
            1.5,
            0.35 + Math.random() * 0.25,
            i % 2 === 0 ? '#C96149' : '#7C3222'
          );
        }
        this.spawnParticle('smoke', ev.x, ev.y, 0, -12, 8, 20, 0.3, '#94A3B8', 0.45);
        this.addShake(2.2);
        break;
      }

      case 'hit_steel': {
        const count = dense ? 11 : 5;
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 95 + Math.random() * 170;
          this.spawnParticle(
            'spark',
            ev.x,
            ev.y,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            2.8,
            0.4,
            0.18 + Math.random() * 0.16,
            i % 2 === 0 ? '#E2E8F0' : '#38BDF8'
          );
        }
        this.addShake(2.6);
        break;
      }

      case 'explosion': {
        this.addScorch(ev.x, ev.y, 18);
        this.spawnParticle('ring', ev.x, ev.y, 0, 0, 8, 42, 0.28, '#FDBA74', 0.9);
        const fireCount = dense ? 14 : 7;
        for (let i = 0; i < fireCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 30 + Math.random() * 135;
          this.spawnParticle(
            'fire',
            ev.x,
            ev.y,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            9 + Math.random() * 7,
            2,
            0.28 + Math.random() * 0.22,
            i % 3 === 0 ? '#FEF08A' : i % 3 === 1 ? '#FB923C' : '#EF4444'
          );
        }
        const smokeCount = dense ? 8 : 4;
        for (let i = 0; i < smokeCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 15 + Math.random() * 55;
          this.spawnParticle(
            'smoke',
            ev.x,
            ev.y,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            10,
            26,
            0.55 + Math.random() * 0.35,
            '#1E293B',
            0.7
          );
        }
        this.addShake(5.5);
        break;
      }

      case 'big_explosion': {
        this.addScorch(ev.x, ev.y, 28);
        this.spawnParticle('ring', ev.x, ev.y, 0, 0, 12, 76, 0.42, '#FEF08A', 1);
        this.spawnParticle('ring', ev.x, ev.y, 0, 0, 6, 52, 0.32, '#EF4444', 0.9);
        const fireCount = dense ? 26 : 12;
        for (let i = 0; i < fireCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 45 + Math.random() * 195;
          this.spawnParticle(
            'fire',
            ev.x,
            ev.y,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            12 + Math.random() * 9,
            2,
            0.35 + Math.random() * 0.32,
            i % 3 === 0 ? '#FEF9C3' : i % 3 === 1 ? '#F97316' : '#DC2626'
          );
        }
        const debrisCount = dense ? 16 : 7;
        for (let i = 0; i < debrisCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 80 + Math.random() * 210;
          this.spawnParticle(
            'debris',
            ev.x,
            ev.y,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            4 + Math.random() * 4,
            1,
            0.45 + Math.random() * 0.35,
            i % 2 === 0 ? '#475569' : '#94A3B8'
          );
        }
        const smokeCount = dense ? 12 : 6;
        for (let i = 0; i < smokeCount; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 20 + Math.random() * 70;
          this.spawnParticle(
            'smoke',
            ev.x,
            ev.y,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            13,
            34,
            0.75 + Math.random() * 0.45,
            '#0F172A',
            0.78
          );
        }
        this.addShake(11);
        break;
      }

      case 'emp_wave': {
        this.empOriginX = ev.x;
        this.empOriginY = ev.y;
        this.empWaveRadius = 12;
        this.empWaveActive = true;
        this.empFlash = 0.65;
        this.addShake(10);
        break;
      }

      case 'bonus_pickup': {
        const col = ev.color ?? '#FACC15';
        this.spawnParticle('ring', ev.x, ev.y, 0, 0, 8, 44, 0.34, col, 0.95);
        for (let i = 0; i < (dense ? 12 : 6); i++) {
          const ang = (Math.PI * 2 * i) / (dense ? 12 : 6);
          this.spawnParticle(
            'spark',
            ev.x,
            ev.y,
            Math.cos(ang) * 110,
            Math.sin(ang) * 110,
            3.5,
            0.5,
            0.35,
            col
          );
        }
        break;
      }

      case 'spawn': {
        const col = ev.color ?? '#38BDF8';
        this.spawnParticle('ring', ev.x, ev.y, 0, 0, 32, 6, 0.35, col, 0.85);
        break;
      }

      case 'scorch': {
        this.addScorch(ev.x, ev.y, 16);
        break;
      }
    }
  }

  private addScorch(x: number, y: number, radius: number): void {
    this.scorches.push({ x, y, radius, alpha: 0.55 });
    if (this.scorches.length > MAX_SCORCHES) {
      this.scorches.shift();
    }
  }

  private spawnParticle(
    kind: Particle['kind'],
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    endSize: number,
    maxLife: number,
    color: string,
    alpha = 1
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.endSize = endSize;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.alpha = alpha;
    p.rot = Math.random() * Math.PI * 2;
    p.vrot = (Math.random() - 0.5) * 10;
  }

  public step(dt: number, scene: RenderSceneData): void {
    this.time += dt;

    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 28);
    }

    if (this.empFlash > 0) {
      this.empFlash = Math.max(0, this.empFlash - dt * 1.4);
    }

    if (this.empWaveActive) {
      this.empWaveRadius += dt * 1150;
      if (this.empWaveRadius > WORLD_SIZE * 1.4) {
        this.empWaveActive = false;
      }
    }

    // Update particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') {
        p.vx *= 0.94;
        p.vy *= 0.94;
      } else if (p.kind === 'debris') {
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.rot += p.vrot * dt;
      } else if (p.kind === 'fire' || p.kind === 'spark') {
        p.vx *= 0.93;
        p.vy *= 0.93;
      }
    }

    // Update tread marks
    for (let i = this.treadMarks.length - 1; i >= 0; i--) {
      this.treadMarks[i].life -= dt;
      if (this.treadMarks[i].life <= 0) {
        this.treadMarks.splice(i, 1);
      }
    }

    // Spawn tread marks & low-HP damage smoke/sparks from active tanks
    for (const tank of scene.tanks) {
      if (!tank.alive) continue;
      const prev = this.lastTreadPos.get(tank.id);
      if (!prev) {
        this.lastTreadPos.set(tank.id, { x: tank.x, y: tank.y });
      } else {
        const dist = Math.hypot(tank.x - prev.x, tank.y - prev.y);
        if (dist >= 11) {
          this.lastTreadPos.set(tank.id, { x: tank.x, y: tank.y });
          if (this.treadMarks.length >= MAX_TREAD_MARKS) {
            this.treadMarks.shift();
          }
          this.treadMarks.push({
            x: tank.x,
            y: tank.y,
            angle: tank.turretAngle,
            life: 4.5,
            maxLife: 4.5,
          });
        }
      }

      // Damaged smoke & sparks for low HP tanks
      const damaged =
        (tank.isPlayer && tank.hp === 1) ||
        (!tank.isPlayer && tank.maxHp >= 2 && tank.hp < tank.maxHp);
      if (damaged && Math.random() < dt * (scene.quality === 'ultra' ? 12 : 6)) {
        this.spawnParticle(
          'smoke',
          tank.x + (Math.random() - 0.5) * 14,
          tank.y + (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 16,
          -18 - Math.random() * 14,
          5,
          14,
          0.55,
          '#1E293B',
          0.6
        );
        if (tank.hp === 1 && Math.random() < 0.45) {
          const ang = Math.random() * Math.PI * 2;
          this.spawnParticle(
            'spark',
            tank.x + (Math.random() - 0.5) * 10,
            tank.y + (Math.random() - 0.5) * 10,
            Math.cos(ang) * 70,
            Math.sin(ang) * 70,
            2.4,
            0.4,
            0.22,
            '#FACC15'
          );
        }
      }
    }

    // Spawn homing missile smoke & flame trails
    for (const proj of scene.projectiles) {
      if (!proj.isMissile) continue;
      const tailX = proj.x - Math.cos(proj.angle) * 10;
      const tailY = proj.y - Math.sin(proj.angle) * 10;
      if (Math.random() < (scene.quality === 'ultra' ? 0.92 : 0.55)) {
        this.spawnParticle(
          'smoke',
          tailX + (Math.random() - 0.5) * 3,
          tailY + (Math.random() - 0.5) * 3,
          -Math.cos(proj.angle) * 28 + (Math.random() - 0.5) * 14,
          -Math.sin(proj.angle) * 28 + (Math.random() - 0.5) * 14,
          4.5,
          13,
          0.38,
          '#CBD5E1',
          0.55
        );
        this.spawnParticle(
          'fire',
          tailX,
          tailY,
          -Math.cos(proj.angle) * 45,
          -Math.sin(proj.angle) * 45,
          5.5,
          1.2,
          0.12,
          '#FB923C',
          0.95
        );
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, scene: RenderSceneData): void {
    const cache = this.ensureThemeCache(scene.theme);
    const pal = THEME_PALETTES[scene.theme];
    const isUltra = scene.quality === 'ultra';
    const depthFactor = Math.max(
      0,
      Math.min(1, (this.camZoom - 1) / (DYNAMIC_CAM_ZOOM - 1))
    );

    // Clear canvas edges cleanly before shake/camera transform
    ctx.fillStyle = '#0B1018';
    ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);

    ctx.save();

    // Dynamic camera & screen shake transform
    const sx =
      this.shakeIntensity > 0.1
        ? (Math.random() - 0.5) * 2 * this.shakeIntensity
        : 0;
    const sy =
      this.shakeIntensity > 0.1
        ? (Math.random() - 0.5) * 2 * this.shakeIntensity
        : 0;

    if (this.camZoom > 1.0005) {
      ctx.translate(WORLD_SIZE / 2 + sx, WORLD_SIZE / 2 + sy);
      ctx.scale(this.camZoom, this.camZoom);
      ctx.translate(-this.camX, -this.camY);
    } else if (sx !== 0 || sy !== 0) {
      ctx.translate(sx, sy);
    }

    // 1. Ground plane (cached offscreen canvas)
    ctx.drawImage(cache.ground, 0, 0);

    // 2. Floor tiles: Ice & Water
    for (let ty = 0; ty < GRID_SIZE; ty++) {
      for (let tx = 0; tx < GRID_SIZE; tx++) {
        const idx = tileIndex(tx, ty);
        const tile = scene.tiles[idx];
        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;
        if (tile === TileType.Ice) {
          ctx.drawImage(cache.ice, px, py);
        } else if (tile === TileType.Water) {
          this.drawAnimatedWater(ctx, px, py, tx, ty, pal.waterDeep, pal.waterLight);
        }
      }
    }

    // 3. Fading tank tread marks & explosion scorches
    for (const sc of this.scorches) {
      const grad = ctx.createRadialGradient(sc.x, sc.y, 2, sc.x, sc.y, sc.radius);
      grad.addColorStop(0, `rgba(6, 8, 12, ${sc.alpha})`);
      grad.addColorStop(0.6, `rgba(15, 18, 24, ${sc.alpha * 0.65})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sc.x, sc.y, sc.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const tm of this.treadMarks) {
      const a = Math.max(0, (tm.life / tm.maxLife) * 0.24);
      ctx.save();
      ctx.translate(tm.x, tm.y);
      ctx.rotate(tm.angle);
      ctx.fillStyle = `rgba(5, 8, 12, ${a})`;
      ctx.fillRect(-5, -13, 10, 4);
      ctx.fillRect(-5, 9, 10, 4);
      ctx.restore();
    }

    // 4. Solid terrain: Bricks, Steel, Base HQ
    const armorBlink =
      scene.baseArmorTimer > 0 &&
      scene.baseArmorTimer <= BASE_ARMOR_WARNING &&
      Math.floor(this.time * 7) % 2 === 0;

    for (let ty = 0; ty < GRID_SIZE; ty++) {
      for (let tx = 0; tx < GRID_SIZE; tx++) {
        const idx = tileIndex(tx, ty);
        const tile = scene.tiles[idx];
        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;

        if (tile === TileType.Brick) {
          const hp = Math.max(1, Math.min(4, scene.tileHp[idx] || 4));
          if (isUltra) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
            ctx.fillRect(px + 4, py + 5, TILE_SIZE, TILE_SIZE);
          }
          ctx.drawImage(cache.bricks[hp - 1], px, py);
        } else if (tile === TileType.Steel) {
          const isBaseRing =
            Math.abs(tx - BASE_TILE_X) <= 1 &&
            ty >= BASE_TILE_Y - 1 &&
            ty <= BASE_TILE_Y &&
            !(tx === BASE_TILE_X && ty === BASE_TILE_Y);
          if (isUltra) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
            ctx.fillRect(px + 4, py + 5, TILE_SIZE, TILE_SIZE);
          }
          if (isBaseRing && armorBlink) {
            ctx.drawImage(cache.bricks[3], px, py);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
            ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
          } else {
            ctx.drawImage(cache.steel, px, py);
            if (isBaseRing && scene.baseArmorTimer > 0) {
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
              ctx.lineWidth = 1.5;
              ctx.strokeRect(px + 1.5, py + 1.5, TILE_SIZE - 3, TILE_SIZE - 3);
            }
          }
        } else if (tile === TileType.Base || tile === TileType.BaseDestroyed) {
          this.drawBaseHQ(ctx, px, py, scene.baseAlive && tile === TileType.Base, isUltra);
        }
      }
    }

    // 5. Bonuses (pulsing tactical pickups)
    for (const b of scene.bonuses) {
      this.drawBonus(ctx, b, isUltra);
    }

    // 6. Tanks
    for (const tank of scene.tanks) {
      if (!tank.alive) continue;
      this.drawTank(ctx, tank, isUltra, scene.freezeTimer > 0, scene.playerSkin);
    }

    // 7. Projectiles & dynamic lights
    for (const proj of scene.projectiles) {
      this.drawProjectile(ctx, proj, isUltra);
    }

    // 8. Forest canopy OVER tanks (tanks hide beneath swaying leaves + 2.5D parallax)
    for (let ty = 0; ty < GRID_SIZE; ty++) {
      for (let tx = 0; tx < GRID_SIZE; tx++) {
        if (scene.tiles[tileIndex(tx, ty)] === TileType.Forest) {
          const swayX = Math.sin(this.time * 1.9 + tx * 0.8 + ty * 0.5) * 1.5;
          const swayY = Math.cos(this.time * 1.5 + ty * 0.9) * 1.1;
          const parX =
            depthFactor > 0.01
              ? (tx * TILE_SIZE + TILE_SIZE * 0.5 - this.camX) * 0.035 * depthFactor
              : 0;
          const parY =
            depthFactor > 0.01
              ? (ty * TILE_SIZE + TILE_SIZE * 0.5 - this.camY) * 0.035 * depthFactor
              : 0;
          ctx.drawImage(
            cache.forest,
            tx * TILE_SIZE + swayX + parX,
            ty * TILE_SIZE + swayY + parY
          );
        }
      }
    }

    // 9. Particles & VFX
    this.drawParticles(ctx, isUltra);

    // 10. EMP global wave (world space)
    if (this.empWaveActive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(this.empOriginX, this.empOriginY, this.empWaveRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(224, 242, 254, 0.5)';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(this.empOriginX, this.empOriginY, Math.max(0, this.empWaveRadius - 12), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // End world-space camera transform; draw screen-space atmospheric overlays
    ctx.restore();

    if (this.empFlash > 0) {
      ctx.fillStyle = `rgba(186, 230, 253, ${this.empFlash * 0.35})`;
      ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);
    }

    if (scene.freezeTimer > 0) {
      const alpha = Math.min(1, scene.freezeTimer) * (0.14 + Math.sin(this.time * 4) * 0.03);
      const grad = ctx.createRadialGradient(
        WORLD_SIZE / 2,
        WORLD_SIZE / 2,
        WORLD_SIZE * 0.28,
        WORLD_SIZE / 2,
        WORLD_SIZE / 2,
        WORLD_SIZE * 0.72
      );
      grad.addColorStop(0, 'rgba(103, 232, 249, 0.02)');
      grad.addColorStop(1, `rgba(103, 232, 249, ${alpha * 2.1})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);
    }

    // Subtle night/theme atmospheric tint
    if (pal.ambientTint !== 'rgba(15, 23, 42, 0)') {
      ctx.fillStyle = pal.ambientTint;
      ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);
    }

    // Subtle cinematic lens vignette when Dynamic Camera is active
    if (depthFactor > 0.01) {
      const vig = ctx.createRadialGradient(
        WORLD_SIZE / 2,
        WORLD_SIZE / 2,
        WORLD_SIZE * 0.34,
        WORLD_SIZE / 2,
        WORLD_SIZE / 2,
        WORLD_SIZE * 0.75
      );
      vig.addColorStop(0, 'rgba(5, 9, 16, 0)');
      vig.addColorStop(1, `rgba(5, 9, 16, ${(0.26 * depthFactor).toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);
    }
  }

  private drawAnimatedWater(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    tx: number,
    ty: number,
    deep: string,
    light: string
  ): void {
    ctx.fillStyle = deep;
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

    const phase = this.time * 2.4 + tx * 0.9 + ty * 0.6;
    ctx.fillStyle = light;
    ctx.globalAlpha = 0.42;
    for (let row = 0; row < 3; row++) {
      const wy = py + 8 + row * 15;
      const offset = Math.sin(phase + row * 1.4) * 6;
      ctx.beginPath();
      ctx.roundRect(px + 6 + offset, wy, 22, 4, 2);
      ctx.fill();
    }

    // Specular ripple glint
    ctx.fillStyle = '#BAE6FD';
    ctx.globalAlpha = 0.22 + 0.14 * Math.sin(phase * 1.5);
    const gx = px + 14 + Math.cos(phase) * 8;
    const gy = py + 22 + Math.sin(phase * 0.8) * 6;
    ctx.fillRect(gx, gy, 11, 2);
    ctx.globalAlpha = 1;
  }

  private drawBaseHQ(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    alive: boolean,
    isUltra: boolean
  ): void {
    const cx = px + TILE_SIZE / 2;
    const cy = py + TILE_SIZE / 2;

    // Armored base pad
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    ctx.strokeStyle = alive ? '#38BDF8' : '#475569';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 3, py + 3, TILE_SIZE - 6, TILE_SIZE - 6);

    if (!alive) {
      // Destroyed reactor crater
      ctx.fillStyle = '#090D14';
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy - 10);
      ctx.lineTo(cx + 10, cy + 10);
      ctx.moveTo(cx + 10, cy - 10);
      ctx.lineTo(cx - 10, cy + 10);
      ctx.stroke();
      return;
    }

    const pulse = 0.78 + Math.sin(this.time * 4.5) * 0.22;

    if (isUltra) {
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 32);
      glow.addColorStop(0, `rgba(56, 189, 248, ${0.42 * pulse})`);
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stylized geometric Eagle / Energy Reactor crest
    ctx.save();
    ctx.translate(cx, cy);

    // Wings
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(16, -6);
    ctx.lineTo(13, 6);
    ctx.lineTo(5, 3);
    ctx.lineTo(8, 13);
    ctx.lineTo(0, 10);
    ctx.lineTo(-8, 13);
    ctx.lineTo(-5, 3);
    ctx.lineTo(-13, 6);
    ctx.lineTo(-16, -6);
    ctx.closePath();
    ctx.fill();

    // Glowing reactor core
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.arc(0, -1, 6.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(224, 242, 254, ${pulse})`;
    ctx.beginPath();
    ctx.arc(0, -1, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawBonus(
    ctx: CanvasRenderingContext2D,
    bonus: BonusEntity,
    isUltra: boolean
  ): void {
    // Blink fast when about to expire
    if (bonus.ttl < 3.5 && Math.floor(this.time * 10) % 2 === 0) return;

    const info = BONUS_LABELS[bonus.type];
    const bob = Math.sin(this.time * 5 + bonus.x) * 2.2;
    const x = bonus.x;
    const y = bonus.y + bob;

    ctx.save();
    if (isUltra) {
      const glow = ctx.createRadialGradient(x, y, 3, x, y, 24);
      glow.addColorStop(0, `${info.color}66`);
      glow.addColorStop(1, `${info.color}00`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tactical crate plate
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(x - 15, y - 15, 30, 30, 6);
    ctx.fill();
    ctx.stroke();

    // Vector emblem inside crate
    ctx.fillStyle = info.color;
    ctx.strokeStyle = info.color;
    ctx.lineWidth = 2;
    ctx.translate(x, y);

    switch (bonus.type) {
      case 'star': {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const outerA = -Math.PI / 2 + (i * Math.PI * 2) / 5;
          const innerA = outerA + Math.PI / 5;
          const ox = Math.cos(outerA) * 9.5;
          const oy = Math.sin(outerA) * 9.5;
          const ix = Math.cos(innerA) * 4.2;
          const iy = Math.sin(innerA) * 4.2;
          if (i === 0) ctx.moveTo(ox, oy);
          else ctx.lineTo(ox, oy);
          ctx.lineTo(ix, iy);
        }
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'missile': {
        ctx.rotate(-Math.PI / 4);
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-4, -5);
        ctx.lineTo(-7, 0);
        ctx.lineTo(-4, 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(-10, -2, 4, 4);
        break;
      }
      case 'bomb': {
        ctx.beginPath();
        ctx.arc(0, 1, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.beginPath();
        ctx.moveTo(2, -6);
        ctx.lineTo(6, -10);
        ctx.stroke();
        break;
      }
      case 'shovel': {
        ctx.fillRect(-7, -7, 14, 10);
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-4, -4, 8, 4);
        ctx.fillStyle = info.color;
        ctx.fillRect(-2, 3, 4, 7);
        break;
      }
      case 'shield': {
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.lineTo(8, -5);
        ctx.lineTo(7, 3);
        ctx.lineTo(0, 9.5);
        ctx.lineTo(-7, 3);
        ctx.lineTo(-8, -5);
        ctx.closePath();
        ctx.stroke();
        ctx.globalAlpha = 0.35;
        ctx.fill();
        break;
      }
      case 'freeze': {
        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 3);
          ctx.beginPath();
          ctx.moveTo(-8, 0);
          ctx.lineTo(8, 0);
          ctx.stroke();
          ctx.restore();
        }
        break;
      }
      case 'medkit': {
        ctx.fillRect(-3, -8, 6, 16);
        ctx.fillRect(-8, -3, 16, 6);
        break;
      }
    }

    ctx.restore();
  }

  private drawTank(
    ctx: CanvasRenderingContext2D,
    tank: TankEntity,
    isUltra: boolean,
    isFrozenWorld: boolean,
    playerSkin: TankSkinId = 'default_cyan'
  ): void {
    // Invulnerability flicker
    if (tank.invulnTimer > 0 && Math.floor(this.time * 16) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.42;
    } else {
      ctx.save();
    }

    // Spawn swirl animation
    if (tank.spawnEffectTimer > 0) {
      const r = 14 + Math.sin(this.time * 22) * 5;
      ctx.strokeStyle = tank.isPlayer ? '#38BDF8' : '#F87171';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(tank.x, tank.y, r, this.time * 8, this.time * 8 + Math.PI * 1.3);
      ctx.stroke();
    }

    // Choose tank armor palette
    let hullMain = '#0891B2';
    let hullLight = '#22D3EE';
    let hullDark = '#164E63';
    let turretColor = '#06B6D4';
    let accent = '#E0F2FE';
    let scale = 1.0;

    if (tank.isPlayer) {
      if (tank.playerSlot === 1) {
        const skin = getTankSkinConfig(playerSkin);
        hullMain = skin.hullMain;
        hullLight = skin.hullLight;
        hullDark = skin.hullDark;
        turretColor = skin.turretColor;
        accent = skin.accent;
      } else {
        hullMain = '#D97706';
        hullLight = '#FBBF24';
        hullDark = '#78350F';
        turretColor = '#F59E0B';
        accent = '#FEF3C7';
      }
    } else {
      switch (tank.enemyKind) {
        case 'scout':
          hullMain = '#4D7C0F';
          hullLight = '#84CC16';
          hullDark = '#365314';
          turretColor = '#65A30D';
          accent = '#ECFCCB';
          scale = 0.92;
          break;
        case 'basic':
          hullMain = '#475569';
          hullLight = '#94A3B8';
          hullDark = '#1E293B';
          turretColor = '#64748B';
          accent = '#E2E8F0';
          break;
        case 'striker':
          hullMain = '#991B1B';
          hullLight = '#F87171';
          hullDark = '#450A0A';
          turretColor = '#B91C1C';
          accent = '#FECACA';
          break;
        case 'heavy':
          scale = 1.1;
          // Dendy-inspired armor color shift per remaining HP (3 -> 2 -> 1)
          if (tank.hp >= 3) {
            hullMain = '#334155';
            hullLight = '#CBD5E1';
            hullDark = '#0F172A';
            turretColor = '#475569';
            accent = '#F8FAFC';
          } else if (tank.hp === 2) {
            hullMain = '#854D0E';
            hullLight = '#FACC15';
            hullDark = '#422006';
            turretColor = '#A16207';
            accent = '#FEF08A';
          } else {
            hullMain = '#9A3412';
            hullLight = '#FB923C';
            hullDark = '#431407';
            turretColor = '#C2410C';
            accent = '#FFEDD5';
          }
          break;
      }

      // Red flashing pulse for elite bonus-carrying enemies
      if (tank.isElite && Math.floor(this.time * 8) % 2 === 0) {
        hullMain = '#DC2626';
        hullLight = '#FCA5A5';
        turretColor = '#EF4444';
        accent = '#FFFFFF';
      }
    }

    ctx.translate(tank.x, tank.y);

    // Drop shadow
    if (isUltra) {
      ctx.save();
      ctx.translate(3, 5);
      ctx.rotate(tank.turretAngle);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.roundRect(-17, -15, 34, 30, 5);
      ctx.fill();
      ctx.restore();
    }

    // Tank body rotated in facing direction (0 rad = right)
    ctx.save();
    ctx.rotate(tank.turretAngle);
    ctx.scale(scale, scale);

    // Animated left & right caterpillar treads
    const drawTread = (yOffset: number) => {
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.roundRect(-17, yOffset, 34, 7, 2);
      ctx.fill();

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.strokeRect(-17, yOffset, 34, 7);

      // Moving tread cleats
      const step = 6;
      const shift = ((tank.treadPhase % step) + step) % step;
      ctx.fillStyle = '#475569';
      for (let gx = -16 + shift; gx <= 15; gx += step) {
        ctx.fillRect(gx, yOffset + 1, 2.2, 5);
      }
    };

    drawTread(-16);
    drawTread(9);

    // Main armored hull (beveled 2.5D top-down)
    ctx.fillStyle = hullDark;
    ctx.beginPath();
    ctx.roundRect(-15, -11, 30, 22, 4);
    ctx.fill();

    ctx.fillStyle = hullMain;
    ctx.beginPath();
    ctx.roundRect(-13, -9.5, 26, 19, 3);
    ctx.fill();

    // Top-left bevel highlight & engine deck louvers
    ctx.fillStyle = hullLight;
    ctx.fillRect(-11, -8, 22, 2.2);

    ctx.fillStyle = hullDark;
    ctx.fillRect(-12, -5, 5, 10);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-11, -3.5, 3, 2);
    ctx.fillRect(-11, 1.5, 3, 2);

    // Heavy tank extra side armor plates & damage cracks
    if (!tank.isPlayer && tank.enemyKind === 'heavy') {
      ctx.fillStyle = hullLight;
      ctx.fillRect(-6, -11, 14, 2);
      ctx.fillRect(-6, 9, 14, 2);
      if (tank.hp < 3) {
        ctx.strokeStyle = '#090D14';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-4, -6);
        ctx.lineTo(3, 1);
        ctx.lineTo(1, 7);
        ctx.stroke();
      }
    }

    // Turret + Recoiling Cannon Barrel
    const recoilOffset = tank.recoil * 5.2;

    // Cannon barrel
    const barrelLen =
      tank.isPlayer && tank.starLevel >= 4
        ? 23
        : !tank.isPlayer && tank.enemyKind === 'striker'
        ? 24
        : 19;

    ctx.fillStyle = '#1E293B';
    ctx.fillRect(3 - recoilOffset, -3.2, barrelLen, 6.4);
    ctx.fillStyle = accent;
    ctx.fillRect(4 - recoilOffset, -1.6, barrelLen - 2, 2.2);

    // Muzzle brake
    ctx.fillStyle = hullDark;
    ctx.fillRect(barrelLen + 1 - recoilOffset, -4.2, 4.5, 8.4);

    // Turret cupola
    ctx.fillStyle = hullDark;
    ctx.beginPath();
    ctx.roundRect(-8.5 - recoilOffset * 0.25, -8.5, 17, 17, 5);
    ctx.fill();

    ctx.fillStyle = turretColor;
    ctx.beginPath();
    ctx.roundRect(-7 - recoilOffset * 0.25, -7, 14, 14, 4);
    ctx.fill();

    // Hatch & player star chevrons
    ctx.fillStyle = hullLight;
    ctx.beginPath();
    ctx.arc(-1.5 - recoilOffset * 0.25, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();

    if (tank.isPlayer && tank.starLevel > 1) {
      ctx.fillStyle = '#FACC15';
      for (let s = 0; s < tank.starLevel - 1; s++) {
        ctx.fillRect(-10 + s * 3.5, -1.5, 2.2, 3);
      }
    }

    // Frozen crystal coat on frozen enemies
    if (!tank.isPlayer && isFrozenWorld) {
      ctx.fillStyle = 'rgba(103, 232, 249, 0.35)';
      ctx.beginPath();
      ctx.roundRect(-16, -16, 32, 32, 5);
      ctx.fill();
    }

    ctx.restore(); // end rotated body

    // Glowing energy shield ring
    if (tank.shieldTimer > 0) {
      const pulse = 0.72 + Math.sin(this.time * 12) * 0.28;
      ctx.save();
      ctx.strokeStyle =
        tank.playerSlot === 2
          ? `rgba(251, 191, 36, ${pulse})`
          : `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(224, 242, 254, ${pulse * 0.55})`;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([7, 5]);
      ctx.rotate(this.time * 2.5);
      ctx.beginPath();
      ctx.arc(0, 0, 25.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3-segment HP bar above players and multi-HP enemies
    if (tank.isPlayer || tank.maxHp > 1) {
      this.drawHpBar(ctx, tank);
    }

    ctx.restore();
  }

  private drawHpBar(ctx: CanvasRenderingContext2D, tank: TankEntity): void {
    const segments = tank.maxHp;
    const barW = segments === 3 ? 30 : 22;
    const barH = 4.5;
    const x0 = -barW / 2;
    const y0 = -26;
    const gap = 1.5;
    const segW = (barW - gap * (segments - 1)) / segments;

    ctx.fillStyle = 'rgba(9, 13, 20, 0.85)';
    ctx.fillRect(x0 - 1.5, y0 - 1.5, barW + 3, barH + 3);

    for (let i = 0; i < segments; i++) {
      const filled = i < tank.hp;
      if (filled) {
        if (tank.isPlayer) {
          ctx.fillStyle =
            tank.hp === 1 ? '#EF4444' : tank.playerSlot === 2 ? '#FBBF24' : '#38BDF8';
        } else {
          ctx.fillStyle = tank.hp === 1 ? '#F97316' : '#EF4444';
        }
      } else {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
      }
      ctx.fillRect(x0 + i * (segW + gap), y0, segW, barH);
    }
  }

  private drawProjectile(
    ctx: CanvasRenderingContext2D,
    proj: ProjectileEntity,
    isUltra: boolean
  ): void {
    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(proj.angle);

    if (proj.isMissile) {
      // Dynamic light glow around homing rocket
      if (isUltra) {
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
        glow.addColorStop(0, 'rgba(251, 146, 60, 0.55)');
        glow.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rocket thruster flame
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(-7, -3);
      ctx.lineTo(-14 - Math.random() * 5, 0);
      ctx.lineTo(-7, 3);
      ctx.closePath();
      ctx.fill();

      // Missile body
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(3, -3.6);
      ctx.lineTo(-7, -3.6);
      ctx.lineTo(-7, 3.6);
      ctx.lineTo(3, 3.6);
      ctx.closePath();
      ctx.fill();

      // Warhead nose & fins
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(4, -3.2);
      ctx.lineTo(4, 3.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FB923C';
      ctx.fillRect(-8, -5.5, 4, 2);
      ctx.fillRect(-8, 3.5, 4, 2);
    } else {
      const tracerColor =
        proj.playerSlot === 1
          ? '#38BDF8'
          : proj.playerSlot === 2
          ? '#FBBF24'
          : '#FB7185';

      // Dynamic light halo
      if (isUltra) {
        const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 16);
        glow.addColorStop(0, `${tracerColor}77`);
        glow.addColorStop(1, `${tracerColor}00`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glowing tracer tail
      const tailGrad = ctx.createLinearGradient(-16, 0, 5, 0);
      tailGrad.addColorStop(0, 'rgba(255,255,255,0)');
      tailGrad.addColorStop(0.65, tracerColor);
      tailGrad.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.roundRect(-16, -2.1, 22, 4.2, 2);
      ctx.fill();

      // Hot core shell
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(3, 0, 4.2, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, isUltra: boolean): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      const t = 1 - p.life / p.maxLife;
      const size = p.size + (p.endSize - p.size) * t;
      const alpha = Math.max(0, (1 - t) * p.alpha);

      ctx.save();
      ctx.globalAlpha = alpha;

      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, (1 - t) * 4.5);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, size), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'debris') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-size / 2, -size / 2, size, size * 0.75);
      } else {
        if (isUltra && p.kind === 'fire') {
          ctx.globalCompositeOperation = 'lighter';
        }
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, size), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private ensureThemeCache(theme: MapTheme): ThemeSpriteCache {
    if (this.cache && this.cache.theme === theme) {
      return this.cache;
    }

    const pal = THEME_PALETTES[theme];

    // 1. Pre-rendered Ground Canvas (720x720)
    const ground = document.createElement('canvas');
    ground.width = WORLD_SIZE;
    ground.height = WORLD_SIZE;
    const gctx = ground.getContext('2d')!;

    for (let ty = 0; ty < GRID_SIZE; ty++) {
      for (let tx = 0; tx < GRID_SIZE; tx++) {
        const px = tx * TILE_SIZE;
        const py = ty * TILE_SIZE;
        gctx.fillStyle = (tx + ty) % 2 === 0 ? pal.groundA : pal.groundB;
        gctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

        // Subtle deterministic grain specks
        const seed = (tx * 73 + ty * 137) % 19;
        gctx.fillStyle = 'rgba(255,255,255,0.025)';
        gctx.fillRect(px + (seed % 5) * 8 + 4, py + ((seed * 3) % 5) * 8 + 5, 3, 3);
        gctx.fillStyle = 'rgba(0,0,0,0.08)';
        gctx.fillRect(px + ((seed * 7) % 6) * 7 + 2, py + ((seed * 2) % 6) * 7 + 3, 4, 2);

        gctx.strokeStyle = pal.gridLine;
        gctx.lineWidth = 1;
        gctx.strokeRect(px + 0.5, py + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
      }
    }

    // 2. Volumetric Bricks in 4 stages of damage (index 0 = 1 HP heavily crumbled, index 3 = 4 HP intact)
    const bricks: HTMLCanvasElement[] = [];
    for (let hp = 1; hp <= 4; hp++) {
      const c = document.createElement('canvas');
      c.width = TILE_SIZE;
      c.height = TILE_SIZE;
      const bctx = c.getContext('2d')!;

      // Base mortar bed
      bctx.fillStyle = pal.mortar;
      bctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

      const rows = 4;
      const rowH = TILE_SIZE / rows;
      for (let r = 0; r < rows; r++) {
        const offset = r % 2 === 0 ? 0 : -12;
        for (let col = 0; col < 3; col++) {
          const bx = col * 24 + offset;
          const by = r * rowH;

          // Progressive crumble for lower HP stages
          const brickHash = (r * 7 + col * 13) % 5;
          if (hp === 1 && brickHash >= 2) continue;
          if (hp === 2 && brickHash >= 3) continue;
          if (hp === 3 && brickHash === 4) continue;

          const x1 = Math.max(1, bx + 1);
          const x2 = Math.min(TILE_SIZE - 1, bx + 23);
          const w = x2 - x1;
          if (w <= 2) continue;

          bctx.fillStyle = pal.brickBase;
          bctx.fillRect(x1, by + 1, w, rowH - 2);

          // Top/left bevel
          bctx.fillStyle = pal.brickLight;
          bctx.fillRect(x1, by + 1, w, 2);
          bctx.fillRect(x1, by + 1, 2, rowH - 2);

          // Bottom/right shadow
          bctx.fillStyle = pal.brickDark;
          bctx.fillRect(x1, by + rowH - 3, w, 2);
          bctx.fillRect(x2 - 2, by + 1, 2, rowH - 2);
        }
      }

      // Cracks & chipping for damaged states
      if (hp < 4) {
        bctx.strokeStyle = '#120C0A';
        bctx.lineWidth = hp === 1 ? 2.2 : 1.5;
        bctx.beginPath();
        bctx.moveTo(8, 6);
        bctx.lineTo(18, 19);
        bctx.lineTo(13, 30);
        if (hp <= 2) {
          bctx.moveTo(36, 9);
          bctx.lineTo(26, 24);
          bctx.lineTo(39, 39);
        }
        bctx.stroke();

        // Chipped edge transparency
        bctx.globalCompositeOperation = 'destination-out';
        if (hp <= 2) {
          bctx.fillRect(0, 0, 10, 8);
          bctx.fillRect(TILE_SIZE - 11, TILE_SIZE - 9, 11, 9);
        }
        if (hp === 1) {
          bctx.fillRect(TILE_SIZE - 14, 0, 14, 12);
          bctx.fillRect(0, TILE_SIZE - 14, 12, 14);
        }
        bctx.globalCompositeOperation = 'source-over';
      }

      bricks.push(c);
    }

    // 3. Riveted Titanium Steel Tile
    const steel = document.createElement('canvas');
    steel.width = TILE_SIZE;
    steel.height = TILE_SIZE;
    const sctx = steel.getContext('2d')!;

    const sGrad = sctx.createLinearGradient(0, 0, TILE_SIZE, TILE_SIZE);
    sGrad.addColorStop(0, pal.steelHighlight);
    sGrad.addColorStop(0.45, pal.steelBase);
    sGrad.addColorStop(1, '#1E293B');
    sctx.fillStyle = sGrad;
    sctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);

    // Inner beveled plate
    sctx.fillStyle = pal.steelBase;
    sctx.fillRect(5, 5, TILE_SIZE - 10, TILE_SIZE - 10);

    // Metallic sheen diagonal stripe
    sctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    sctx.beginPath();
    sctx.moveTo(6, 6);
    sctx.lineTo(24, 6);
    sctx.lineTo(6, 24);
    sctx.closePath();
    sctx.fill();

    // Seam cross & 4 corner rivets
    sctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    sctx.lineWidth = 1.5;
    sctx.strokeRect(1, 1, TILE_SIZE - 2, TILE_SIZE - 2);
    sctx.strokeRect(5.5, 5.5, TILE_SIZE - 11, TILE_SIZE - 11);

    const rivets = [
      [9, 9],
      [TILE_SIZE - 9, 9],
      [9, TILE_SIZE - 9],
      [TILE_SIZE - 9, TILE_SIZE - 9],
    ];
    for (const [rx, ry] of rivets) {
      sctx.fillStyle = '#0F172A';
      sctx.beginPath();
      sctx.arc(rx + 0.8, ry + 0.8, 2.3, 0, Math.PI * 2);
      sctx.fill();
      sctx.fillStyle = pal.steelHighlight;
      sctx.beginPath();
      sctx.arc(rx, ry, 2, 0, Math.PI * 2);
      sctx.fill();
    }

    // 4. Glossy Ice Tile
    const ice = document.createElement('canvas');
    ice.width = TILE_SIZE;
    ice.height = TILE_SIZE;
    const ictx = ice.getContext('2d')!;

    const iGrad = ictx.createLinearGradient(0, 0, TILE_SIZE, TILE_SIZE);
    iGrad.addColorStop(0, '#A5F3FC');
    iGrad.addColorStop(0.5, '#67E8F9');
    iGrad.addColorStop(1, '#38BDF8');
    ictx.fillStyle = iGrad;
    ictx.globalAlpha = 0.52;
    ictx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    ictx.globalAlpha = 1;

    // Glossy diagonal specular streaks
    ictx.strokeStyle = 'rgba(240, 249, 255, 0.58)';
    ictx.lineWidth = 2.5;
    ictx.beginPath();
    ictx.moveTo(6, 18);
    ictx.lineTo(18, 6);
    ictx.moveTo(14, 38);
    ictx.lineTo(38, 14);
    ictx.moveTo(30, 42);
    ictx.lineTo(42, 30);
    ictx.stroke();

    ictx.strokeStyle = 'rgba(224, 242, 254, 0.35)';
    ictx.lineWidth = 1;
    ictx.strokeRect(0.5, 0.5, TILE_SIZE - 1, TILE_SIZE - 1);

    // 5. Semi-transparent layered Forest Canopy
    const forest = document.createElement('canvas');
    forest.width = TILE_SIZE;
    forest.height = TILE_SIZE;
    const fctx = forest.getContext('2d')!;

    const clusters = [
      { x: 13, y: 13, r: 12 },
      { x: 34, y: 14, r: 12 },
      { x: 14, y: 34, r: 12 },
      { x: 34, y: 34, r: 13 },
      { x: 24, y: 24, r: 14 },
    ];
    fctx.globalAlpha = 0.82;
    for (const cl of clusters) {
      fctx.fillStyle = pal.forestDark;
      fctx.beginPath();
      fctx.arc(cl.x + 1.5, cl.y + 2, cl.r, 0, Math.PI * 2);
      fctx.fill();

      fctx.fillStyle = pal.forestMid;
      fctx.beginPath();
      fctx.arc(cl.x, cl.y, cl.r - 1.5, 0, Math.PI * 2);
      fctx.fill();

      fctx.fillStyle = pal.forestLight;
      fctx.beginPath();
      fctx.arc(cl.x - 2.5, cl.y - 2.5, cl.r * 0.45, 0, Math.PI * 2);
      fctx.fill();
    }
    fctx.globalAlpha = 1;

    this.cache = { theme, ground, bricks, steel, ice, forest };
    return this.cache;
  }
}
