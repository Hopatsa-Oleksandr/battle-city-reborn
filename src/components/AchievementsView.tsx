import React, { useState } from 'react';
import { ArrowLeft, Award, CheckCircle2, Lock, Shield, Target, Trophy } from 'lucide-react';
import {
  ACHIEVEMENTS,
  AchievementDefinition,
  AchievementsStore,
} from '../game/achievements';

interface AchievementsViewProps {
  store: AchievementsStore;
  onBack: () => void;
}

type FilterTab = 'all' | 'unlocked' | 'locked';

const CATEGORY_LABELS: Record<AchievementDefinition['category'], string> = {
  combat: 'Боевые заслуги',
  mastery: 'Мастерство',
  tactics: 'Тактика и вооружение',
};

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export const AchievementsView: React.FC<AchievementsViewProps> = ({
  store,
  onBack,
}) => {
  const [filter, setFilter] = useState<FilterTab>('all');

  const unlockedCount = ACHIEVEMENTS.filter((a) => Boolean(store.unlocked[a.id])).length;
  const completionPct = Math.round((unlockedCount / ACHIEVEMENTS.length) * 100);

  const visible = ACHIEVEMENTS.filter((a) => {
    const isUnlocked = Boolean(store.unlocked[a.id]);
    if (filter === 'unlocked') return isUnlocked;
    if (filter === 'locked') return !isUnlocked;
    return true;
  });

  return (
    <div className="flex h-full w-full flex-col bg-[#0B1018]">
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
              Достижения
            </h1>
            <div className="font-mono-num text-xs text-slate-400">
              Открыто {unlockedCount} из {ACHIEVEMENTS.length} · Прогресс {completionPct}%
            </div>
          </div>
        </div>

        {/* Interactive Filter Tabs */}
        <div className="flex items-center gap-1 rounded-lg bg-slate-900/90 p-1">
          {(
            [
              { id: 'all', label: 'Все' },
              { id: 'unlocked', label: `Открытые (${unlockedCount})` },
              { id: 'locked', label: `В процессе (${ACHIEVEMENTS.length - unlockedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        <div className="mx-auto max-w-5xl space-y-6">
          {/* Lifetime Combat Summary Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-[#121926] p-4">
              <div className="text-xs text-slate-400">Уничтожено врагов</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-slate-100">
                {store.stats.totalKills.toLocaleString('ru-RU')}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#121926] p-4">
              <div className="text-xs text-slate-400">Уровней без потерь HP</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-emerald-400">
                {store.stats.perfectLevelIds.length} / 30
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#121926] p-4">
              <div className="text-xs text-slate-400">Тяжелых танков</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-amber-400">
                {store.stats.heavyKills.toLocaleString('ru-RU')}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#121926] p-4">
              <div className="text-xs text-slate-400">Суммарный счет</div>
              <div className="font-mono-num mt-1 text-2xl font-bold text-cyan-400">
                {store.stats.totalScore.toLocaleString('ru-RU')}
              </div>
            </div>
          </div>

          {/* Achievements Grid */}
          {visible.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#121926] p-8 text-center text-sm text-slate-400">
              В этой категории пока нет достижений.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {visible.map((ach) => {
                const unlockedAt = store.unlocked[ach.id];
                const isUnlocked = Boolean(unlockedAt);
                const currentVal = ach.getProgress(store.stats);
                const pct = Math.min(100, Math.round((currentVal / ach.target) * 100));

                const Icon =
                  ach.category === 'combat'
                    ? Target
                    : ach.category === 'mastery'
                    ? Shield
                    : Trophy;

                return (
                  <div
                    key={ach.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                      isUnlocked
                        ? 'border-amber-500/45 bg-[#151E2E]'
                        : 'border-slate-800 bg-[#121926]'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${
                          isUnlocked
                            ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
                            : 'border-slate-700/80 bg-slate-900 text-slate-500'
                        }`}
                      >
                        {isUnlocked ? (
                          <Award className="h-5 w-5" />
                        ) : (
                          <Icon className="h-5 w-5" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h2
                            className={`font-display text-base font-bold tracking-wide ${
                              isUnlocked ? 'text-amber-200' : 'text-slate-100'
                            }`}
                          >
                            {ach.title}
                          </h2>
                          {isUnlocked ? (
                            <CheckCircle2
                              className="h-4.5 w-4.5 shrink-0 text-emerald-400"
                              aria-label="Достижение открыто"
                            />
                          ) : (
                            <Lock
                              className="h-4 w-4 shrink-0 text-slate-600"
                              aria-label="Достижение не открыто"
                            />
                          )}
                        </div>

                        <p className="mt-1 text-xs leading-relaxed text-slate-400">
                          {ach.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-1.5 border-t border-slate-800/80 pt-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">
                          {CATEGORY_LABELS[ach.category]}
                        </span>
                        {isUnlocked ? (
                          <span className="font-mono-num text-emerald-400">
                            Открыто · {formatDate(unlockedAt)}
                          </span>
                        ) : (
                          <span className="font-mono-num text-slate-300">
                            {currentVal} / {ach.target}
                          </span>
                        )}
                      </div>

                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          style={{ width: `${isUnlocked ? 100 : pct}%` }}
                          className={`h-full rounded-full transition-all duration-300 ${
                            isUnlocked ? 'bg-amber-400' : 'bg-cyan-500'
                          }`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
