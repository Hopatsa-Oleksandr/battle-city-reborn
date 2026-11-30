import React, { useEffect, useState } from 'react';
import {
  Award,
  CalendarDays,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  PencilRuler,
  Play,
  RotateCw,
  SlidersHorizontal,
  Users,
} from 'lucide-react';
import {
  flipOrientation,
  isFullscreenActive,
  isFullscreenSupported,
  subscribeFullscreen,
  toggleFullscreen,
} from '../game/display';
import { PlayerProgress } from '../game/types';

interface MainMenuProps {
  progress: PlayerProgress;
  unlockedAchievementsCount: number;
  totalAchievementsCount: number;
  dailyCompletedToday: number;
  dailyClaimableCount: number;
  customLevelsCount: number;
  onStartSolo: () => void;
  onOpenCoop: () => void;
  onOpenLevels: () => void;
  onOpenEditor: () => void;
  onOpenDaily: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  progress,
  unlockedAchievementsCount,
  totalAchievementsCount,
  dailyCompletedToday,
  dailyClaimableCount,
  customLevelsCount,
  onStartSolo,
  onOpenCoop,
  onOpenLevels,
  onOpenEditor,
  onOpenDaily,
  onOpenAchievements,
  onOpenSettings,
}) => {
  const [fullscreenActive, setFullscreenActive] = useState(() => isFullscreenActive());
  const fullscreenSupported = isFullscreenSupported();

  useEffect(() => {
    return subscribeFullscreen(setFullscreenActive);
  }, []);

  return (
    <div className="relative flex h-full w-full flex-col overflow-x-hidden overflow-y-auto bg-[#0B1018]">
      {/* Subtle tactical grid backdrop */}
      <div
        className="pointer-events-none fixed inset-0 opacity-35"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,163,184,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.06) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Mobile Top Quick Bar: Fullscreen & Auto-Rotate */}
      <div className="relative z-10 flex shrink-0 items-center justify-end gap-2 px-4 pt-[max(0.65rem,env(safe-area-inset-top))] sm:px-6">
        {fullscreenSupported && (
          <button
            type="button"
            onClick={() => {
              void toggleFullscreen();
            }}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#121926]/90 px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-white whitespace-nowrap"
          >
            {fullscreenActive ? (
              <>
                <Minimize2 className="h-3.5 w-3.5 text-cyan-400" />
                <span>Свернуть</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5 text-cyan-400" />
                <span>На весь экран</span>
              </>
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            void flipOrientation();
          }}
          className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#121926]/90 px-3 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-white whitespace-nowrap"
          title="Повернуть ориентацию экрана"
        >
          <RotateCw className="h-3.5 w-3.5 text-sky-400" />
          <span>Повернуть</span>
        </button>
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10">
          {/* Left Column: Title, Emblem & Action Menu */}
          <div className="space-y-4 sm:space-y-6 lg:col-span-7">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-cyan-500/30 bg-[#121B2B] sm:h-14 sm:w-14">
                <svg
                  viewBox="0 0 64 64"
                  className="h-8 w-8 sm:h-9 sm:w-9"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect x="8" y="14" width="12" height="36" rx="3" fill="#1E293B" stroke="#38BDF8" strokeWidth="2" />
                  <rect x="44" y="14" width="12" height="36" rx="3" fill="#1E293B" stroke="#38BDF8" strokeWidth="2" />
                  <rect x="18" y="18" width="28" height="28" rx="4" fill="#0284C7" />
                  <rect x="29" y="4" width="6" height="24" rx="2" fill="#E0F2FE" />
                  <circle cx="32" cy="32" r="8" fill="#06B6D4" stroke="#E0F2FE" strokeWidth="2" />
                </svg>
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-3xl font-bold tracking-tight text-slate-50 sm:text-5xl">
                  BATTLE CITY: REBORN
                </h1>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-400 sm:text-sm">
                  <span>Мобильная танковая аркада</span>
                  <span aria-hidden="true">·</span>
                  <span>30 карт</span>
                  <span aria-hidden="true">·</span>
                  <span>Кооп на двоих</span>
                </div>
              </div>
            </div>

            {/* Clean Progress Summary Line */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-slate-800/90 py-2.5 text-xs text-slate-300 sm:gap-x-4 sm:py-3.5 sm:text-sm">
              <span className="font-mono-num">
                Уровни:{' '}
                <strong className="text-cyan-400">
                  {progress.completedLevels.length}/30
                </strong>
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-num">
                Достижения:{' '}
                <strong className="text-emerald-400">
                  {unlockedAchievementsCount}/{totalAchievementsCount}
                </strong>
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-num">
                Рекорд:{' '}
                <strong className="text-amber-400">
                  {progress.bestScore.toLocaleString('ru-RU')}
                </strong>
              </span>
            </div>

            {/* Primary Mobile Thumb-Friendly Actions */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={onStartSolo}
                className="col-span-2 flex min-h-13 items-center justify-center gap-2.5 rounded-xl bg-cyan-500 px-5 py-3.5 text-base font-bold text-slate-950 transition-colors hover:bg-cyan-400 active:scale-[0.99]"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>
                  1 Игрок (Соло) — Уровень {progress.lastLevel}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenCoop}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-3 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20 sm:px-5 sm:text-sm"
              >
                <Users className="h-4 w-4 shrink-0 text-amber-400" />
                <span className="truncate">Онлайн Кооп</span>
              </button>

              <button
                type="button"
                onClick={onOpenLevels}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-700/90 bg-[#121926] px-3 py-3 text-xs font-semibold text-slate-100 transition-colors hover:border-slate-500 hover:bg-slate-800/80 sm:px-5 sm:text-sm"
              >
                <MapIcon className="h-4 w-4 shrink-0 text-cyan-400" />
                <span className="truncate">Уровни (30)</span>
              </button>

              <button
                type="button"
                onClick={onOpenDaily}
                className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border px-3 py-3 text-xs font-semibold transition-colors sm:px-5 sm:text-sm ${
                  dailyClaimableCount > 0
                    ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-100 hover:bg-emerald-500/20'
                    : 'border-slate-700/90 bg-[#121926] text-slate-100 hover:border-cyan-500/50 hover:bg-slate-800/80'
                }`}
              >
                <CalendarDays
                  className={`h-4 w-4 shrink-0 ${
                    dailyClaimableCount > 0 ? 'text-emerald-400' : 'text-cyan-400'
                  }`}
                />
                <span className="truncate">
                  Цели дня{' '}
                  <span className="font-mono-num opacity-85">
                    {dailyClaimableCount > 0
                      ? `+${dailyClaimableCount}`
                      : `${dailyCompletedToday}/3`}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenEditor}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-700/90 bg-[#121926] px-3 py-3 text-xs font-semibold text-slate-100 transition-colors hover:border-cyan-500/50 hover:bg-slate-800/80 sm:px-5 sm:text-sm"
              >
                <PencilRuler className="h-4 w-4 shrink-0 text-sky-400" />
                <span className="truncate">
                  Редактор
                  {customLevelsCount > 0 && (
                    <span className="font-mono-num ml-1 text-slate-400">
                      ({customLevelsCount})
                    </span>
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenAchievements}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-700/90 bg-[#121926] px-3 py-3 text-xs font-semibold text-slate-100 transition-colors hover:border-amber-500/50 hover:bg-slate-800/80 sm:px-5 sm:text-sm"
              >
                <Award className="h-4 w-4 shrink-0 text-amber-400" />
                <span className="truncate">
                  Достижения ({unlockedAchievementsCount}/{totalAchievementsCount})
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-800 bg-[#0F1623] px-3 py-3 text-xs font-semibold text-slate-300 transition-colors hover:border-slate-700 hover:text-white sm:px-5 sm:text-sm"
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="truncate">Настройки</span>
              </button>
            </div>
          </div>

          {/* Right Column: Tactical Briefing Panel */}
          <div className="rounded-xl border border-slate-800 bg-[#111827]/90 p-4 sm:p-6 lg:col-span-5">
            <h2 className="font-display text-base font-bold tracking-wide text-slate-100 sm:text-lg">
              Мобильное управление и брифинг
            </h2>

            <div className="mt-3 space-y-3 text-xs text-slate-300 sm:mt-4 sm:space-y-4 sm:text-sm">
              <div>
                <div className="font-semibold text-slate-100">Управление на телефоне</div>
                <div className="mt-1 space-y-1 text-xs leading-relaxed text-slate-400">
                  <div>Левая зона — плавающий джойстик (нажимайте в любом месте).</div>
                  <div>
                    Кнопка <strong className="text-red-300">ОГОНЬ</strong> — стрельба. Свайп вверх от кнопки ОГОНЬ или нажатие на{' '}
                    <strong className="text-orange-300">РАКЕТА</strong> запускает самонаводящуюся ракету.
                  </div>
                  <div>Поддерживается автопереворот и полноэкранный режим.</div>
                </div>
              </div>

              <div className="border-t border-slate-800/80 pt-3">
                <div className="font-semibold text-slate-100">
                  Бонусы с элитных танков
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-400">
                  <div><strong className="text-yellow-400">Звезда</strong> — апгрейд до Ур.4</div>
                  <div><strong className="text-orange-400">Ракета</strong> — +3 ракеты</div>
                  <div><strong className="text-red-400">EMP-Бомба</strong> — зачистка карты</div>
                  <div><strong className="text-slate-200">Лопата</strong> — сталь у Штаба</div>
                  <div><strong className="text-sky-400">Энергощит</strong> — 12с брони</div>
                  <div><strong className="text-cyan-300">Заморозка</strong> — 10с стоп</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
