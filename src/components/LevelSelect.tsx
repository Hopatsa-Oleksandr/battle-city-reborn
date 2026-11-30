import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, PencilRuler, Play } from 'lucide-react';
import { THEME_PALETTES } from '../game/constants';
import { LEVEL_CONFIGS } from '../game/maps';
import {
  CustomLevelData,
  LevelLeaderboards,
  MapTheme,
  PlayerProgress,
} from '../game/types';

interface LevelSelectProps {
  progress: PlayerProgress;
  leaderboards: LevelLeaderboards;
  customLevels: CustomLevelData[];
  onSelectLevel: (levelId: number) => void;
  onSelectCustomLevel: (level: CustomLevelData) => void;
  onOpenEditor: () => void;
  onBack: () => void;
}

type FilterId = 'all' | MapTheme | 'custom';

const THEME_FILTERS: Array<{ id: FilterId; label: string }> = [
  { id: 'all', label: 'Все 30' },
  { id: 'city', label: 'Город' },
  { id: 'industrial', label: 'Промзона' },
  { id: 'night', label: 'Ночь' },
  { id: 'desert', label: 'Пустыня' },
  { id: 'arctic', label: 'Арктика' },
  { id: 'custom', label: 'Мои карты' },
];

export const LevelSelect: React.FC<LevelSelectProps> = ({
  progress,
  leaderboards,
  customLevels,
  onSelectLevel,
  onSelectCustomLevel,
  onOpenEditor,
  onBack,
}) => {
  const [filter, setFilter] = useState<FilterId>('all');
  const completedSet = new Set(progress.completedLevels);

  const visibleLevels =
    filter === 'all'
      ? LEVEL_CONFIGS
      : filter === 'custom'
      ? []
      : LEVEL_CONFIGS.filter((lvl) => lvl.theme === filter);

  return (
    <div className="flex h-full w-full flex-col bg-[#0B1018]">
      {/* Top Bar */}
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
              Выбор операции
            </h1>
            <div className="text-xs text-slate-400">
              Пройдено {progress.completedLevels.length} из 30 карт · Пользовательских:{' '}
              {customLevels.length}
            </div>
          </div>
        </div>

        {/* Interactive Theme Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-900/90 p-1">
          {THEME_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filter === f.id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {f.id === 'custom' ? `${f.label} (${customLevels.length})` : f.label}
            </button>
          ))}
        </div>
      </header>

      {/* Level Cards Grid */}
      <div className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {filter === 'custom' ? (
          customLevels.length === 0 ? (
            <div className="mx-auto mt-12 flex max-w-md flex-col items-center rounded-xl border border-slate-800 bg-[#121926] p-8 text-center">
              <PencilRuler className="h-10 w-10 text-cyan-400" />
              <h2 className="font-display mt-3 text-lg font-bold text-slate-100">
                Пока нет созданных карт
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Создайте собственное поле боя 15×15 в Редакторе уровней, протестируйте его и сохраните для повторных сражений.
              </p>
              <button
                type="button"
                onClick={onOpenEditor}
                className="mt-5 flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition-colors hover:bg-cyan-400"
              >
                <PencilRuler className="h-4 w-4" />
                <span>Открыть редактор уровней</span>
              </button>
            </div>
          ) : (
            <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {customLevels.map((lvl) => {
                const themeInfo = THEME_PALETTES[lvl.theme];
                return (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => onSelectCustomLevel(lvl)}
                    className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-[#121926] p-4 text-left transition-colors hover:border-cyan-500/60 hover:bg-[#162033]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display truncate text-base font-bold text-slate-100 group-hover:text-cyan-300">
                          {lvl.name}
                        </span>
                        <Play className="h-4 w-4 shrink-0 text-cyan-400" />
                      </div>
                      <p className="mt-1.5 text-xs text-slate-400">
                        Пользовательская карта 15×15
                      </p>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-xs text-slate-400">
                      <span style={{ color: themeInfo.accentHex }} className="font-medium">
                        {themeInfo.label}
                      </span>
                      <span className="font-mono-num">
                        Танков: <strong className="text-slate-200">{lvl.enemyCount}</strong>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : (
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleLevels.map((lvl) => {
              const themeInfo = THEME_PALETTES[lvl.theme];
              const isCompleted = completedSet.has(lvl.id);
              const topRecord = leaderboards[lvl.id]?.[0];

              return (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => onSelectLevel(lvl.id)}
                  className="group flex flex-col justify-between rounded-xl border border-slate-800 bg-[#121926] p-4 text-left transition-colors hover:border-cyan-500/60 hover:bg-[#162033]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-slate-100 group-hover:text-cyan-300">
                        {lvl.id}. {lvl.name}
                      </span>
                      {isCompleted && (
                        <CheckCircle2
                          className="h-4.5 w-4.5 shrink-0 text-emerald-400"
                          aria-label="Уровень пройден"
                        />
                      )}
                    </div>

                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
                      {lvl.description}
                    </p>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-xs text-slate-400">
                    <span style={{ color: themeInfo.accentHex }} className="font-medium">
                      {themeInfo.label}
                    </span>
                    <div className="flex items-center gap-2 font-mono-num">
                      {topRecord && (
                        <>
                          <span className="text-amber-400">
                            Топ: {topRecord.score.toLocaleString('ru-RU')}
                          </span>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                        </>
                      )}
                      <span>
                        Танков: <strong className="text-slate-200">{lvl.enemyCount}</strong>
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
