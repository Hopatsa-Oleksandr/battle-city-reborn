import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Rocket,
} from 'lucide-react';
import { ControlLayout, Direction } from '../game/types';

interface TouchControlsProps {
  layout: ControlLayout;
  missiles: number;
  orientation: 'portrait' | 'landscape';
  showTouch: boolean;
  onDirectionChange: (dir: Direction | null) => void;
  onFireChange: (pressed: boolean) => void;
  onMissileFire: () => void;
  children?: React.ReactNode;
}

const DEADZONE = 11;
const MAX_RADIUS = 38;
const SWIPE_MISSILE_THRESHOLD = 36;

export const TouchControls: React.FC<TouchControlsProps> = ({
  layout,
  missiles,
  orientation,
  showTouch,
  onDirectionChange,
  onFireChange,
  onMissileFire,
  children,
}) => {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);

  const firePointerId = useRef<number | null>(null);
  const fireStartRef = useRef<{ x: number; y: number; swipeFired: boolean } | null>(
    null
  );
  const missilePointerId = useRef<number | null>(null);

  const [baseOffset, setBaseOffset] = useState({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [activeDir, setActiveDir] = useState<Direction | null>(null);
  const [fireActive, setFireActive] = useState(false);
  const [missileFlash, setMissileFlash] = useState(false);
  const [swipeHintActive, setSwipeHintActive] = useState(false);

  const triggerMissilePulse = () => {
    onMissileFire();
    setMissileFlash(true);
    window.setTimeout(() => setMissileFlash(false), 160);
  };

  const updateJoystickFromPoint = (clientX: number, clientY: number) => {
    const origin = originRef.current;
    if (!origin) return;
    const dx = clientX - origin.x;
    const dy = clientY - origin.y;
    const dist = Math.hypot(dx, dy);

    const clampedDist = Math.min(dist, MAX_RADIUS);
    const angle = Math.atan2(dy, dx);
    setKnob({
      x: dist > 1 ? Math.cos(angle) * clampedDist : 0,
      y: dist > 1 ? Math.sin(angle) * clampedDist : 0,
    });

    if (dist < DEADZONE) {
      if (activeDir !== null) {
        setActiveDir(null);
        onDirectionChange(null);
      }
      return;
    }

    let nextDir: Direction;
    if (Math.abs(dx) > Math.abs(dy)) {
      nextDir = dx > 0 ? 'right' : 'left';
    } else {
      nextDir = dy > 0 ? 'down' : 'up';
    }

    if (nextDir !== activeDir) {
      setActiveDir(nextDir);
      onDirectionChange(nextDir);
    }
  };

  const resetJoystick = () => {
    activePointerId.current = null;
    originRef.current = null;
    setBaseOffset({ x: 0, y: 0 });
    setKnob({ x: 0, y: 0 });
    setActiveDir(null);
    onDirectionChange(null);
  };

  const handleZonePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (activePointerId.current !== null) return;
    const zone = zoneRef.current;
    if (!zone) return;

    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);

    // Floating joystick center: smoothly centers under thumb, clamped inside zone
    const rect = zone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxShiftX = Math.max(0, rect.width / 2 - 58);
    const maxShiftY = Math.max(0, rect.height / 2 - 58);
    const ox = Math.max(-maxShiftX, Math.min(maxShiftX, e.clientX - cx));
    const oy = Math.max(-maxShiftY, Math.min(maxShiftY, e.clientY - cy));

    setBaseOffset({ x: ox, y: oy });
    originRef.current = { x: cx + ox, y: cy + oy };
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const handleZonePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateJoystickFromPoint(e.clientX, e.clientY);
  };

  const handleZonePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    resetJoystick();
  };

  // Primary Fire button + optional quick swipe-up gesture to launch a missile without lifting thumb
  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    firePointerId.current = e.pointerId;
    fireStartRef.current = { x: e.clientX, y: e.clientY, swipeFired: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    setFireActive(true);
    setSwipeHintActive(false);
    onFireChange(true);
  };

  const handleFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== e.pointerId || !fireStartRef.current) return;
    e.preventDefault();
    const dy = fireStartRef.current.y - e.clientY; // positive when sliding thumb UP
    if (dy > 16 && missiles > 0) {
      setSwipeHintActive(true);
    } else {
      setSwipeHintActive(false);
    }
    if (dy >= SWIPE_MISSILE_THRESHOLD && !fireStartRef.current.swipeFired && missiles > 0) {
      fireStartRef.current.swipeFired = true;
      setSwipeHintActive(false);
      triggerMissilePulse();
    }
  };

  const handleFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== e.pointerId) return;
    e.preventDefault();
    firePointerId.current = null;
    fireStartRef.current = null;
    setFireActive(false);
    setSwipeHintActive(false);
    onFireChange(false);
  };

  const handleMissileDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    missilePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    triggerMissilePulse();
  };

  const handleMissileUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (missilePointerId.current !== e.pointerId) return;
    e.preventDefault();
    missilePointerId.current = null;
  };

  if (!showTouch) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-1.5 sm:p-3">
        {children}
      </div>
    );
  }

  const isLandscape = orientation === 'landscape';
  const moveOnLeft = layout === 'left-move';

  // Responsive floating movement zone — touch anywhere inside to steer immediately
  const joystickZone = (
    <div
      ref={zoneRef}
      onPointerDown={handleZonePointerDown}
      onPointerMove={handleZonePointerMove}
      onPointerUp={handleZonePointerUp}
      onPointerCancel={handleZonePointerUp}
      className={`relative flex touch-none select-none items-center justify-center ${
        isLandscape ? 'h-full w-full' : 'h-full flex-1'
      }`}
      aria-label="Зона управления движением танка"
    >
      <div
        style={{
          transform: `translate3d(${baseOffset.x}px, ${baseOffset.y}px, 0)`,
        }}
        className={`pointer-events-none relative flex items-center justify-center rounded-full border-2 bg-slate-900/85 shadow-inner transition-colors duration-75 ${
          activeDir ? 'border-cyan-400/80' : 'border-slate-700/90'
        } ${isLandscape ? 'h-[106px] w-[106px] sm:h-[124px] sm:w-[124px]' : 'h-[124px] w-[124px]'}`}
      >
        <div className="absolute inset-3.5 rounded-full border border-slate-700/50" />
        <ChevronUp
          className={`absolute top-1.5 h-4.5 w-4.5 transition-colors ${
            activeDir === 'up' ? 'text-cyan-300' : 'text-slate-600'
          }`}
        />
        <ChevronDown
          className={`absolute bottom-1.5 h-4.5 w-4.5 transition-colors ${
            activeDir === 'down' ? 'text-cyan-300' : 'text-slate-600'
          }`}
        />
        <ChevronLeft
          className={`absolute left-1.5 h-4.5 w-4.5 transition-colors ${
            activeDir === 'left' ? 'text-cyan-300' : 'text-slate-600'
          }`}
        />
        <ChevronRight
          className={`absolute right-1.5 h-4.5 w-4.5 transition-colors ${
            activeDir === 'right' ? 'text-cyan-300' : 'text-slate-600'
          }`}
        />

        <div
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
          className={`flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-lg transition-colors duration-75 ${
            activeDir
              ? 'border-cyan-300 bg-cyan-500/40'
              : 'border-slate-500 bg-slate-800/95'
          }`}
        >
          <div
            className={`h-4 w-4 rounded-full ${
              activeDir ? 'bg-cyan-300' : 'bg-slate-500'
            }`}
          />
        </div>
      </div>
    </div>
  );

  // Ergonomic Weapon Arc: large primary Fire + diagonally angled Missile button within natural thumb reach
  const weaponZone = (
    <div
      className={`relative flex touch-none select-none items-center justify-center ${
        isLandscape
          ? 'h-full w-full flex-col justify-center gap-3'
          : 'h-full flex-1 flex-row items-center justify-center gap-3.5'
      }`}
    >
      {/* Homing Missile Button — angled along thumb arc */}
      <button
        type="button"
        onPointerDown={handleMissileDown}
        onPointerUp={handleMissileUp}
        onPointerCancel={handleMissileUp}
        className={`relative flex touch-none flex-col items-center justify-center rounded-full border-2 transition-transform duration-75 ${
          isLandscape
            ? 'h-[62px] w-[62px] sm:h-[68px] sm:w-[68px]'
            : 'h-[68px] w-[68px] -translate-y-3'
        } ${
          missiles > 0
            ? missileFlash || swipeHintActive
              ? 'scale-95 border-amber-200 bg-orange-500/50 text-white shadow-[0_0_20px_rgba(249,115,22,0.55)]'
              : 'border-orange-400/90 bg-orange-500/25 text-orange-100 shadow-[0_0_12px_rgba(249,115,22,0.28)]'
            : 'border-slate-700/80 bg-slate-900/70 text-slate-500'
        }`}
        aria-label={`Запуск ракеты, осталось ${missiles}`}
      >
        <Rocket className="h-5 w-5" />
        <span className="mt-0.5 text-[10px] font-bold tracking-wider">РАКЕТА</span>
        <span
          className={`font-mono-num absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full border border-slate-950 px-1 text-xs font-bold ${
            missiles > 0
              ? 'bg-orange-400 text-slate-950'
              : 'bg-slate-800 text-slate-500'
          }`}
        >
          {missiles}
        </span>
      </button>

      {/* Primary Fire Button — supports hold-to-fire + swipe UP for instant missile */}
      <div className="relative flex flex-col items-center">
        <button
          type="button"
          onPointerDown={handleFireDown}
          onPointerMove={handleFireMove}
          onPointerUp={handleFireUp}
          onPointerCancel={handleFireUp}
          className={`flex touch-none flex-col items-center justify-center rounded-full border-2 shadow-lg transition-transform duration-75 ${
            isLandscape
              ? 'h-[82px] w-[82px] sm:h-[92px] sm:w-[92px]'
              : 'h-[88px] w-[88px] translate-y-1.5'
          } ${
            fireActive
              ? 'scale-95 border-red-300 bg-red-500/50 text-white shadow-[0_0_22px_rgba(239,68,68,0.45)]'
              : 'border-red-500/90 bg-red-600/25 text-red-100'
          }`}
          aria-label="Огонь (свайп вверх запускает ракету)"
        >
          <Crosshair className="h-7 w-7" />
          <span className="font-display mt-0.5 text-sm font-bold tracking-wider">
            ОГОНЬ
          </span>
        </button>
        {missiles > 0 && !isLandscape && (
          <span className="pointer-events-none mt-2 text-[10px] font-medium text-slate-500">
            ↑ свайп = ракета
          </span>
        )}
      </div>
    </div>
  );

  // Landscape mobile layout: fluid side decks with safe-area notch insets + full-height centered square arena
  if (isLandscape) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-between gap-1 overflow-hidden pl-[max(0.25rem,env(safe-area-inset-left))] pr-[max(0.25rem,env(safe-area-inset-right))] pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        <div className="flex h-full w-[clamp(112px,23vw,184px)] shrink-0 items-center justify-center">
          {moveOnLeft ? joystickZone : weaponZone}
        </div>
        <div className="flex h-full min-h-0 min-w-0 flex-1 items-center justify-center py-1">
          {children}
        </div>
        <div className="flex h-full w-[clamp(112px,23vw,184px)] shrink-0 items-center justify-center">
          {moveOnLeft ? weaponZone : joystickZone}
        </div>
      </div>
    );
  }

  // Portrait mobile layout: edge-to-edge centered 15x15 arena + ergonomic bottom thumb deck inside single viewport
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-1.5">
        {children}
      </div>
      <div className="flex h-[clamp(150px,26dvh,196px)] w-full shrink-0 items-center justify-between gap-2 border-t border-slate-800/80 bg-[#0D1320]/95 px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {moveOnLeft ? (
          <>
            {joystickZone}
            {weaponZone}
          </>
        ) : (
          <>
            {weaponZone}
            {joystickZone}
          </>
        )}
      </div>
    </div>
  );
};
