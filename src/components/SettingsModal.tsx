import React from 'react';
import {
  Camera,
  Monitor,
  SlidersHorizontal,
  Smartphone,
  Vibrate,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { hapticsEngine } from '../game/haptics';
import { GameSettings } from '../game/types';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  onChange,
  onClose,
}) => {
  if (!open) return null;

  const update = (patch: Partial<GameSettings>) => {
    onChange({ ...settings, ...patch });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Настройки игры"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-700/80 bg-[#121926] shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-cyan-400" />
            <h2 className="font-display text-xl font-bold tracking-wide text-slate-100">
              Настройки
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100"
            aria-label="Закрыть настройки"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-6 overflow-y-auto px-5 py-5">
          {/* Mirror Control Layout */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-200">
                Расположение сенсорного управления
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => update({ controlLayout: 'left-move' })}
                className={`rounded-lg border px-3.5 py-3 text-left text-sm transition-colors ${
                  settings.controlLayout === 'left-move'
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-100'
                    : 'border-slate-700/80 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="font-semibold">Классическое</div>
                <div className="mt-0.5 text-xs text-slate-400">
                  Движение СЛЕВА / Стрельба СПРАВА
                </div>
              </button>

              <button
                type="button"
                onClick={() => update({ controlLayout: 'right-move' })}
                className={`rounded-lg border px-3.5 py-3 text-left text-sm transition-colors ${
                  settings.controlLayout === 'right-move'
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-100'
                    : 'border-slate-700/80 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="font-semibold">Зеркальное</div>
                <div className="mt-0.5 text-xs text-slate-400">
                  Стрельба СЛЕВА / Движение СПРАВА
                </div>
              </button>
            </div>
          </div>

          {/* Sound Toggle & Volume */}
          <div className="space-y-3 border-t border-slate-800/80 pt-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                {settings.soundEnabled ? (
                  <Volume2 className="h-5 w-5 text-cyan-400" />
                ) : (
                  <VolumeX className="h-5 w-5 text-slate-500" />
                )}
                <span className="text-sm font-semibold text-slate-200">
                  Звуковые эффекты (Web Audio)
                </span>
              </div>
              <button
                type="button"
                onClick={() => update({ soundEnabled: !settings.soundEnabled })}
                className={`min-w-[84px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  settings.soundEnabled
                    ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {settings.soundEnabled ? 'Включен' : 'Выключен'}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400">Громкость</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.volume * 100)}
                onChange={(e) =>
                  update({ volume: Number(e.target.value) / 100 })
                }
                disabled={!settings.soundEnabled}
                className="h-2 flex-1 cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400 disabled:opacity-40"
              />
              <span className="font-mono-num w-10 text-right text-xs font-semibold text-slate-300">
                {Math.round(settings.volume * 100)}%
              </span>
            </div>
          </div>

          {/* Graphics Quality */}
          <div className="space-y-2.5 border-t border-slate-800/80 pt-5">
            <div className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-slate-400" />
              <span className="text-sm font-semibold text-slate-200">
                Качество графики
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => update({ quality: 'ultra' })}
                className={`rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                  settings.quality === 'ultra'
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-100'
                    : 'border-slate-700/80 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="font-semibold">Ультра</div>
                <div className="mt-0.5 text-xs text-slate-400">
                  Все эффекты, тени и свечение
                </div>
              </button>

              <button
                type="button"
                onClick={() => update({ quality: 'optimal' })}
                className={`rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                  settings.quality === 'optimal'
                    ? 'border-cyan-500 bg-cyan-500/15 text-cyan-100'
                    : 'border-slate-700/80 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="font-semibold">Оптимально</div>
                <div className="mt-0.5 text-xs text-slate-400">
                  Экономия заряда батареи
                </div>
              </button>
            </div>
          </div>

          {/* Dynamic Cinematic Camera Toggle */}
          <div className="border-t border-slate-800/80 pt-5">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Camera
                    className={`h-4 w-4 shrink-0 ${
                      settings.dynamicCamera ? 'text-cyan-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="text-sm font-semibold text-slate-200">
                    Динамическая камера
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Плавное слежение за танком с легким отставанием и эффектом глубины
                </p>
              </div>
              <button
                type="button"
                onClick={() => update({ dynamicCamera: !settings.dynamicCamera })}
                className={`min-w-[96px] shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  settings.dynamicCamera
                    ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
                aria-pressed={settings.dynamicCamera}
              >
                {settings.dynamicCamera ? 'Включена' : 'Выключена'}
              </button>
            </div>
          </div>

          {/* Vibration / Haptic Feedback Toggle */}
          <div className="border-t border-slate-800/80 pt-5">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Vibrate
                    className={`h-4 w-4 shrink-0 ${
                      settings.vibrationEnabled ? 'text-cyan-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="text-sm font-semibold text-slate-200">
                    Вибрация (тактильная отдача)
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Короткие импульсы при выстрелах, попаданиях по игроку и взрывах
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !settings.vibrationEnabled;
                  update({ vibrationEnabled: next });
                  if (next) {
                    hapticsEngine.pulseConfirm();
                  } else {
                    hapticsEngine.cancel();
                  }
                }}
                className={`min-w-[96px] shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  settings.vibrationEnabled
                    ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
                aria-pressed={settings.vibrationEnabled}
              >
                {settings.vibrationEnabled ? 'Включена' : 'Выключена'}
              </button>
            </div>
          </div>

          {/* On-screen Touch Controls Visibility */}
          <div className="space-y-2.5 border-t border-slate-800/80 pt-5">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-slate-400" />
              <span className="text-sm font-semibold text-slate-200">
                Экранный джойстик
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-900/80 p-1">
              {(
                [
                  { id: 'auto', label: 'Авто' },
                  { id: 'always', label: 'Всегда вкл' },
                  { id: 'off', label: 'Скрыть' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update({ touchMode: opt.id })}
                  className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    settings.touchMode === opt.id
                      ? 'bg-slate-700 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-800 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-cyan-500 px-6 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
};
