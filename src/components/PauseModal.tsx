import React from 'react';
import { Home, PencilRuler, Play, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { GameMode } from '../game/types';

interface PauseModalProps {
  open: boolean;
  levelId: number;
  levelName: string;
  mode: GameMode;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onReturnToEditor?: () => void;
  onExitMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  open,
  levelId,
  levelName,
  mode,
  onResume,
  onRestart,
  onOpenSettings,
  onReturnToEditor,
  onExitMenu,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Пауза"
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-700/80 bg-[#121926] p-6 shadow-2xl">
        <div className="text-center">
          <h2 className="font-display text-2xl font-bold tracking-wide text-slate-100">
            Пауза
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            {levelId > 0 ? `Уровень ${levelId} · ${levelName}` : `Своя карта · ${levelName}`}
          </p>
          {mode !== 'solo' && (
            <p className="mt-1 text-xs text-cyan-400">
              Пауза и рестарт синхронизируются с напарником
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <Play className="h-4 w-4 fill-current" />
            Продолжить бой
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-4 py-3 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
            {levelId > 0 ? 'Рестарт уровня' : 'Перезапустить карту'}
          </button>

          {onReturnToEditor && (
            <button
              type="button"
              onClick={onReturnToEditor}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-3 text-sm font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/20"
            >
              <PencilRuler className="h-4 w-4" />
              Вернуться в редактор
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Настройки
          </button>

          <button
            type="button"
            onClick={onExitMenu}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800 bg-transparent px-4 py-2.5 text-sm font-medium text-slate-400 transition-colors hover:border-red-900/60 hover:bg-red-950/30 hover:text-red-300"
          >
            <Home className="h-4 w-4" />
            Выйти в меню
          </button>
        </div>
      </div>
    </div>
  );
};
