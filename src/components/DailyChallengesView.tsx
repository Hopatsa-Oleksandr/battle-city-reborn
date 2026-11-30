import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CheckCircle2,
  Flame,
  Gift,
  Lock,
  Palette,
  Rocket,
  Shield,
  Star,
} from 'lucide-react';
import {
  DailyChallengesStore,
  getTimeUntilMidnightLabel,
  TANK_SKINS,
} from '../game/dailyChallenges';
import { soundEngine } from '../game/sound';
import { TankSkinId } from '../game/types';

interface DailyChallengesViewProps {
  store: DailyChallengesStore;
  onClaimReward: (challengeId: string) => void;
  onToggleUseReserves: (enabled: boolean) => void;
  onSelectSkin: (skin: TankSkinId) => void;
  onBack: () => void;
}

export const DailyChallengesView: React.FC<DailyChallengesViewProps> = ({
  store,
  onClaimReward,
  onToggleUseReserves,
  onSelectSkin,
  onBack,
}) => {
  const [countdown, setCountdown] = useState(() => getTimeUntilMidnightLabel());

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getTimeUntilMidnightLabel());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const totalReserves =
    store.reserves.missiles + store.reserves.shield + store.reserves.starBoost;

  const formattedDate = (() => {
    try {
      const [y, m, d] = store.dateKey.split('-').map(Number);
      return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
      });
    } catch {
      return store.dateKey;
    }
  })();

  return (
    <div className="flex h-full w-full flex-col bg-[#0B1018]">
      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0F1623] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-3 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Меню</span>
          </button>
          <div>
            <h1 className="font-display text-xl font-bold tracking-wide text-slate-100">
              Ежедневные испытания
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span>{formattedDate}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                Обновление через <strong className="text-cyan-300">{countdown}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-300">
          <span className="flex items-center gap-1.5 font-mono-num">
            <Flame className="h-4 w-4 text-orange-400" />
            Серия: <strong className="text-orange-300">{store.streakDays} дн.</strong>
          </span>
          <span className="text-slate-700" aria-hidden="true">
            ·
          </span>
          <span className="flex items-center gap-1.5 font-mono-num">
            <CalendarDays className="h-4 w-4 text-cyan-400" />
            Выполнено: <strong className="text-cyan-300">{store.totalCompleted}</strong>
          </span>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto max-w-5xl space-y-7">
          {/* Today's 3 Daily Objectives */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold tracking-wide text-slate-100">
                Цели на сегодня
              </h2>
              <span className="text-xs text-slate-400">
                Прогресс засчитывается во всех боях
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {store.challenges.map((ch) => {
                const isDone = ch.progress >= ch.target;
                const pct = Math.min(100, Math.round((ch.progress / ch.target) * 100));

                return (
                  <div
                    key={ch.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                      ch.claimed
                        ? 'border-emerald-500/35 bg-[#111D22]'
                        : isDone
                        ? 'border-amber-400/60 bg-[#191E29]'
                        : 'border-slate-800 bg-[#121926]'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-display text-base font-bold text-slate-100">
                          {ch.title}
                        </h3>
                        {ch.claimed && (
                          <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-400" />
                        )}
                      </div>

                      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                        {ch.description}
                      </p>

                      {/* Progress Bar */}
                      <div className="mt-4 space-y-1.5">
                        <div className="flex items-center justify-between font-mono-num text-xs">
                          <span className="text-slate-400">Прогресс</span>
                          <span
                            className={
                              isDone
                                ? 'font-bold text-emerald-400'
                                : 'font-semibold text-slate-200'
                            }
                          >
                            {ch.progress.toLocaleString('ru-RU')} /{' '}
                            {ch.target.toLocaleString('ru-RU')}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full rounded-full transition-all duration-300 ${
                              isDone ? 'bg-emerald-400' : 'bg-cyan-500'
                            }`}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 space-y-3 border-t border-slate-800/80 pt-3">
                      <div className="flex items-center gap-1.5 text-xs text-amber-300">
                        <Gift className="h-3.5 w-3.5 shrink-0" />
                        <span>{ch.rewardLabel}</span>
                      </div>

                      {ch.claimed ? (
                        <div className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 py-2 text-xs font-semibold text-emerald-300">
                          <Check className="h-3.5 w-3.5" />
                          <span>Награда получена</span>
                        </div>
                      ) : isDone ? (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.unlock();
                            soundEngine.play('bonus');
                            onClaimReward(ch.id);
                          }}
                          className="w-full rounded-lg bg-amber-400 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300"
                        >
                          Забрать награду
                        </button>
                      ) : (
                        <div className="rounded-lg bg-slate-900/70 py-2 text-center text-xs text-slate-500">
                          В процессе выполнения
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Tactical Battle Reserves (In-Game Bonuses) */}
          <section className="rounded-xl border border-slate-800 bg-[#121926] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold tracking-wide text-slate-100">
                  Боевой запас на следующий бой
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Заряды из ежедневных наград автоматически усиливают ваш танк в начале следующего уровня.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onToggleUseReserves(!store.useReservesInBattle)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  store.useReservesInBattle
                    ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {store.useReservesInBattle
                  ? 'Авто-применение: ВКЛ'
                  : 'Авто-применение: ВЫКЛ'}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-3">
                <div className="flex items-center gap-2.5">
                  <Rocket className="h-5 w-5 text-orange-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-200">
                      +2 ракеты на старте
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Доп. залп самонаводящихся
                    </div>
                  </div>
                </div>
                <span className="font-mono-num text-lg font-bold text-orange-300">
                  ×{store.reserves.missiles}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-3">
                <div className="flex items-center gap-2.5">
                  <Shield className="h-5 w-5 text-sky-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-200">
                      Энергощит +8с
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Усиленная защита на старте
                    </div>
                  </div>
                </div>
                <span className="font-mono-num text-lg font-bold text-sky-300">
                  ×{store.reserves.shield}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-3">
                <div className="flex items-center gap-2.5">
                  <Star className="h-5 w-5 text-yellow-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-200">
                      Старт со Звездой Ур.2
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Ускорение танка и пушки
                    </div>
                  </div>
                </div>
                <span className="font-mono-num text-lg font-bold text-yellow-300">
                  ×{store.reserves.starBoost}
                </span>
              </div>
            </div>

            {totalReserves === 0 && (
              <p className="mt-3 text-xs text-slate-500">
                Выполняйте ежедневные цели и забирайте награды, чтобы пополнять боевой запас.
              </p>
            )}
          </section>

          {/* Cosmetic Tank Skins Unlocked by Daily Challenges */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-cyan-400" />
              <h2 className="font-display text-lg font-bold tracking-wide text-slate-100">
                Косметическая окраска танка (Игрок 1)
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {TANK_SKINS.map((skin) => {
                const unlocked = store.totalCompleted >= skin.requiredDailyCompleted;
                const selected = store.selectedSkin === skin.id;

                return (
                  <button
                    key={skin.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      if (unlocked) onSelectSkin(skin.id);
                    }}
                    className={`flex items-center gap-3.5 rounded-xl border p-3.5 text-left transition-colors ${
                      selected
                        ? 'border-cyan-400 bg-cyan-500/15'
                        : unlocked
                        ? 'border-slate-800 bg-[#121926] hover:border-slate-600'
                        : 'cursor-not-allowed border-slate-800/70 bg-[#0E1420] opacity-70'
                    }`}
                  >
                    {/* Live Mini Tank Preview SVG */}
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-[#0B1018]">
                      <svg viewBox="0 0 48 48" className="h-9 w-9" aria-hidden="true">
                        <rect x="6" y="10" width="8" height="28" rx="2" fill="#1E293B" />
                        <rect x="34" y="10" width="8" height="28" rx="2" fill="#1E293B" />
                        <rect x="13" y="13" width="22" height="22" rx="3" fill={skin.hullMain} stroke={skin.hullLight} strokeWidth="1.5" />
                        <rect x="21.5" y="3" width="5" height="19" rx="1.5" fill={skin.accent} />
                        <circle cx="24" cy="24" r="6" fill={skin.turretColor} stroke={skin.hullDark} strokeWidth="1.5" />
                      </svg>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-slate-100">
                          {skin.name}
                        </span>
                        {selected ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-cyan-400" />
                        ) : !unlocked ? (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        ) : null}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {unlocked
                          ? selected
                            ? 'Выбрано для боя'
                            : 'Нажмите, чтобы применить'
                          : skin.requirementText}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
