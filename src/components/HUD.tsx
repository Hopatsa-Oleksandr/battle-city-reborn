import React from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Rocket,
  RotateCw,
  Shield,
  Snowflake,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameMode, HUDState } from '../game/types';

interface HUDProps {
  hud: HUDState;
  mode: GameMode;
  compact?: boolean;
  soundEnabled: boolean;
  fullscreenActive: boolean;
  fullscreenSupported: boolean;
  roomCode?: string;
  onToggleSound: () => void;
  onToggleFullscreen: () => void;
  onFlipOrientation: () => void;
  onPause: () => void;
}

const HpPips: React.FC<{ hp: number; maxHp: number; accent: 'cyan' | 'amber' }> = ({
  hp,
  maxHp,
  accent,
}) => (
  <div className="flex items-center gap-0.5" aria-label={`Здоровье ${hp} из ${maxHp}`}>
    {Array.from({ length: maxHp }).map((_, i) => (
      <span
        key={i}
        className={`h-2.5 w-2.5 rounded-[2px] sm:w-3 ${
          i < hp
            ? hp === 1
              ? 'bg-red-500'
              : accent === 'cyan'
              ? 'bg-cyan-400'
              : 'bg-amber-400'
            : 'bg-slate-700'
        }`}
      />
    ))}
  </div>
);

export const HUD: React.FC<HUDProps> = ({
  hud,
  mode,
  compact = false,
  soundEnabled,
  fullscreenActive,
  fullscreenSupported,
  roomCode,
  onToggleSound,
  onToggleFullscreen,
  onFlipOrientation,
  onPause,
}) => {
  const btnSize = compact ? 'h-8 w-8' : 'h-9 w-9 sm:h-10 sm:w-10';

  return (
    <header
      className={`flex w-full shrink-0 items-center justify-between gap-1.5 overflow-hidden border-b border-slate-800/90 bg-[#0F1623]/95 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] pt-[max(0.25rem,env(safe-area-inset-top))] ${
        compact ? 'pb-1' : 'pb-1.5 sm:px-4 sm:py-2'
      }`}
    >
      {/* Left: Level & Remaining Enemies */}
      <div className="flex min-w-0 items-center gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1 text-xs leading-tight sm:text-sm">
            <span className="font-display font-bold tracking-wide text-slate-100 whitespace-nowrap">
              {hud.levelId > 0 ? `УР.${hud.levelId}` : 'СВОЯ'}
            </span>
            <span className="hidden text-slate-500 md:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden max-w-[140px] truncate text-slate-300 md:inline">
              {hud.levelName}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] leading-tight text-slate-400 sm:text-[11px]">
            <span className="font-mono-num whitespace-nowrap">
              Враги <strong className="text-red-400">{hud.enemiesRemaining}</strong>/{hud.enemiesTotal}
            </span>
            {mode !== 'solo' && roomCode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num text-cyan-300">{roomCode}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Center: Player 1 & Player 2 Status + Active Timers */}
      <div className="flex min-w-0 items-center gap-2 sm:gap-4">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span className="text-[11px] font-bold text-cyan-400">И1</span>
          <HpPips hp={hud.p1.hp} maxHp={hud.p1.maxHp} accent="cyan" />
          <span className="font-mono-num text-[11px] text-slate-300 sm:text-xs" title="Жизни">
            ×{hud.p1.lives}
          </span>
          <span
            className="hidden items-center gap-0.5 font-mono-num text-xs text-yellow-400 sm:flex"
            title="Уровень звезды"
          >
            <Star className="h-3 w-3 fill-yellow-400" />
            {hud.p1.starLevel}
          </span>
          <span
            className="flex items-center gap-0.5 font-mono-num text-[11px] text-orange-400 sm:text-xs"
            title="Ракеты"
          >
            <Rocket className="h-3 w-3" />
            {hud.p1.missiles}
          </span>
        </div>

        {hud.p2.active && (
          <div className="flex items-center gap-1.5 border-l border-slate-800 pl-2">
            <span className="text-[11px] font-bold text-amber-400">И2</span>
            <HpPips hp={hud.p2.hp} maxHp={hud.p2.maxHp} accent="amber" />
            <span className="font-mono-num text-[11px] text-slate-300 sm:text-xs">
              ×{hud.p2.lives}
            </span>
          </div>
        )}

        {(hud.baseArmorTimer > 0 || hud.freezeTimer > 0) && (
          <div className="hidden items-center gap-2 border-l border-slate-800 pl-2.5 md:flex">
            {hud.baseArmorTimer > 0 && (
              <span className="flex items-center gap-1 font-mono-num text-xs text-sky-300">
                <Shield className="h-3.5 w-3.5" />
                {Math.ceil(hud.baseArmorTimer)}с
              </span>
            )}
            {hud.freezeTimer > 0 && (
              <span className="flex items-center gap-1 font-mono-num text-xs text-cyan-200">
                <Snowflake className="h-3.5 w-3.5" />
                {Math.ceil(hud.freezeTimer)}с
              </span>
            )}
          </div>
        )}
      </div>

      {/* Right: Score, Fullscreen, Rotate, Sound & Pause */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
        <div className="mr-1 hidden text-right md:block">
          <div className="text-[10px] text-slate-400">Счет</div>
          <div className="font-mono-num text-xs font-bold leading-none text-slate-100 sm:text-sm">
            {hud.score.toLocaleString('ru-RU')}
          </div>
        </div>

        {fullscreenSupported && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            className={`flex ${btnSize} items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/75 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white`}
            aria-label={fullscreenActive ? 'Выйти из полноэкранного режима' : 'На весь экран'}
            title={fullscreenActive ? 'Обычный экран' : 'На весь экран'}
          >
            {fullscreenActive ? (
              <Minimize2 className="h-4 w-4 text-cyan-400" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>
        )}

        <button
          type="button"
          onClick={onFlipOrientation}
          className={`flex ${btnSize} items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/75 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white`}
          aria-label="Повернуть экран"
          title="Повернуть ориентацию экрана"
        >
          <RotateCw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          className={`flex ${btnSize} items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/75 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white`}
          aria-label={soundEnabled ? 'Выключить звук' : 'Включить звук'}
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4 text-cyan-400" />
          ) : (
            <VolumeX className="h-4 w-4 text-slate-500" />
          )}
        </button>

        <button
          type="button"
          onClick={onPause}
          className={`flex ${compact ? 'h-8 px-2.5' : 'h-9 px-2.5 sm:h-10 sm:px-3'} items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/75 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white whitespace-nowrap`}
          aria-label="Пауза"
        >
          <Pause className="h-4 w-4" />
          <span className="hidden md:inline">Пауза</span>
        </button>
      </div>
    </header>
  );
};
