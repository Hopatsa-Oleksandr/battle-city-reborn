import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eraser,
  FlipHorizontal2,
  Play,
  Plus,
  Save,
  Shield,
  Trash2,
} from 'lucide-react';
import {
  BASE_TILE_X,
  BASE_TILE_Y,
  ENEMY_SPAWN_TILES,
  GRID_SIZE,
  PLAYER_SPAWN_TILES,
  THEME_PALETTES,
} from '../game/constants';
import {
  createBlankCustomTiles,
  createNewCustomLevel,
  isProtectedEditorTile,
} from '../game/customLevels';
import { BASE_WALL_COORDS, MapSystem, tileIndex } from '../game/maps';
import { CustomLevelData, MapTheme, TileType } from '../game/types';

interface LevelEditorProps {
  savedLevels: CustomLevelData[];
  initialDraft: CustomLevelData | null;
  onSaveLevel: (level: CustomLevelData) => void;
  onDeleteLevel: (id: string) => void;
  onTestLevel: (level: CustomLevelData) => void;
  onBack: () => void;
}

const BRUSHES: Array<{
  type: TileType;
  label: string;
  swatchClass: string;
}> = [
  { type: TileType.Brick, label: 'Кирпич', swatchClass: 'bg-[#B24C36] border-[#E07A5F]' },
  { type: TileType.Steel, label: 'Сталь', swatchClass: 'bg-[#64748B] border-[#CBD5E1]' },
  { type: TileType.Water, label: 'Вода', swatchClass: 'bg-[#1D6FA5] border-[#38BDF8]' },
  { type: TileType.Forest, label: 'Лес', swatchClass: 'bg-[#21633E] border-[#4ADE80]' },
  { type: TileType.Ice, label: 'Лед', swatchClass: 'bg-[#67E8F9]/75 border-[#CFFAFE]' },
  { type: TileType.Empty, label: 'Ластик', swatchClass: 'bg-[#121926] border-slate-600' },
];

const THEMES: Array<{ id: MapTheme; label: string }> = [
  { id: 'city', label: 'Город' },
  { id: 'industrial', label: 'Промзона' },
  { id: 'night', label: 'Ночной штурм' },
  { id: 'desert', label: 'Пустыня' },
  { id: 'arctic', label: 'Арктика' },
];

export const LevelEditor: React.FC<LevelEditorProps> = ({
  savedLevels,
  initialDraft,
  onSaveLevel,
  onDeleteLevel,
  onTestLevel,
  onBack,
}) => {
  const [draft, setDraft] = useState<CustomLevelData>(
    () => initialDraft ?? createNewCustomLevel(savedLevels.length + 1)
  );
  const [brush, setBrush] = useState<TileType>(TileType.Brick);
  const [mirrorX, setMirrorX] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const isPaintingRef = useRef(false);
  const gridRef = useRef<HTMLDivElement | null>(null);

  const validation = useMemo(
    () => MapSystem.validateCustomMap(draft.tiles),
    [draft.tiles]
  );

  const pal = THEME_PALETTES[draft.theme];

  const paintTile = (tx: number, ty: number) => {
    if (tx < 0 || tx >= GRID_SIZE || ty < 0 || ty >= GRID_SIZE) return;
    if (isProtectedEditorTile(tx, ty)) return;

    setDraft((prev) => {
      const idx = tileIndex(tx, ty);
      const mirrorTx = GRID_SIZE - 1 - tx;
      const mirrorIdx = tileIndex(mirrorTx, ty);
      const canMirror = mirrorX && !isProtectedEditorTile(mirrorTx, ty);

      if (
        prev.tiles[idx] === brush &&
        (!canMirror || prev.tiles[mirrorIdx] === brush)
      ) {
        return prev;
      }

      const nextTiles = [...prev.tiles];
      nextTiles[idx] = brush;
      if (canMirror) {
        nextTiles[mirrorIdx] = brush;
      }
      return { ...prev, tiles: nextTiles };
    });
  };

  const paintFromClientCoords = (clientX: number, clientY: number) => {
    const el = gridRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rx = clientX - rect.left;
    const ry = clientY - rect.top;
    const tx = Math.floor((rx / rect.width) * GRID_SIZE);
    const ty = Math.floor((ry / rect.height) * GRID_SIZE);
    paintTile(tx, ty);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    isPaintingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    paintFromClientCoords(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPaintingRef.current) return;
    e.preventDefault();
    paintFromClientCoords(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    isPaintingRef.current = false;
  };

  const handleClearBoard = () => {
    setDraft((prev) => ({
      ...prev,
      tiles: createBlankCustomTiles(),
    }));
  };

  const handleRestoreBaseWall = () => {
    setDraft((prev) => {
      const nextTiles = [...prev.tiles];
      for (const c of BASE_WALL_COORDS) {
        nextTiles[tileIndex(c.tx, c.ty)] = TileType.Brick;
      }
      return { ...prev, tiles: nextTiles };
    });
  };

  const handleSave = () => {
    onSaveLevel(draft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleNewMap = () => {
    setDraft(createNewCustomLevel(savedLevels.length + 1));
    setSavedNotice(false);
  };

  const renderTileVisual = (tile: TileType, tx: number, ty: number) => {
    if (tx === BASE_TILE_X && ty === BASE_TILE_Y) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#1E293B] text-[10px] font-bold text-cyan-300 ring-1 ring-inset ring-cyan-400/70">
          ШТАБ
        </div>
      );
    }
    if (
      (tx === PLAYER_SPAWN_TILES[1].tx && ty === PLAYER_SPAWN_TILES[1].ty) ||
      (tx === PLAYER_SPAWN_TILES[2].tx && ty === PLAYER_SPAWN_TILES[2].ty)
    ) {
      const slot = tx === PLAYER_SPAWN_TILES[1].tx ? 'И1' : 'И2';
      return (
        <div
          className={`flex h-full w-full items-center justify-center text-[10px] font-bold ${
            slot === 'И1'
              ? 'bg-cyan-500/20 text-cyan-300'
              : 'bg-amber-500/20 text-amber-300'
          }`}
        >
          {slot}
        </div>
      );
    }
    if (ENEMY_SPAWN_TILES.some((s) => s.tx === tx && s.ty === ty)) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-red-500/20 text-[10px] font-bold text-red-300">
          В
        </div>
      );
    }

    switch (tile) {
      case TileType.Brick:
        return (
          <div
            className="h-full w-full border border-black/30"
            style={{
              backgroundColor: pal.brickBase,
              backgroundImage:
                'linear-gradient(to bottom, rgba(255,255,255,0.16) 1px, transparent 1px), linear-gradient(to right, rgba(0,0,0,0.3) 1px, transparent 1px)',
              backgroundSize: '50% 50%',
            }}
          />
        );
      case TileType.Steel:
        return (
          <div
            className="h-full w-full border border-slate-300/40"
            style={{
              background: `linear-gradient(135deg, ${pal.steelHighlight} 0%, ${pal.steelBase} 55%, #1E293B 100%)`,
            }}
          />
        );
      case TileType.Water:
        return (
          <div
            className="h-full w-full"
            style={{
              background: `linear-gradient(180deg, ${pal.waterLight} 0%, ${pal.waterDeep} 100%)`,
            }}
          />
        );
      case TileType.Forest:
        return (
          <div
            className="h-full w-full"
            style={{
              background: `radial-gradient(circle at 35% 35%, ${pal.forestLight}, ${pal.forestMid} 60%, ${pal.forestDark} 100%)`,
            }}
          />
        );
      case TileType.Ice:
        return (
          <div className="h-full w-full bg-cyan-300/45 ring-1 ring-inset ring-cyan-100/40" />
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#0B1018]">
      {/* Top Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-slate-800 bg-[#0F1623] px-4 py-3 sm:px-6">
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
              Редактор уровней
            </h1>
            <div className="text-xs text-slate-400">
              Сетка 15×15 · Нажмите или ведите пальцем для расстановки объектов
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-700 whitespace-nowrap"
          >
            {savedNotice ? (
              <>
                <Check className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-300">Сохранено</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4 text-cyan-400" />
                <span>Сохранить</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onTestLevel(draft)}
            className="flex h-10 items-center gap-1.5 rounded-lg bg-cyan-500 px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Тестировать</span>
          </button>
        </div>
      </header>

      {/* Main Editor Workspace */}
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left / Center: Brush Bar + Interactive 15x15 Grid */}
          <div className="flex flex-col items-center gap-3 lg:col-span-7">
            {/* Brush Palette */}
            <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#121926] p-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {BRUSHES.map((b) => (
                  <button
                    key={b.type}
                    type="button"
                    onClick={() => setBrush(b.type)}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                      brush === b.type
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                        : 'border-slate-700/80 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    {b.type === TileType.Empty ? (
                      <Eraser className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                      <span
                        className={`h-3.5 w-3.5 rounded-[3px] border ${b.swatchClass}`}
                      />
                    )}
                    <span>{b.label}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setMirrorX((v) => !v)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  mirrorX
                    ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                    : 'border-slate-700/80 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
                title="Зеркальное рисование по горизонтали"
              >
                <FlipHorizontal2 className="h-3.5 w-3.5" />
                <span>Симметрия X</span>
              </button>
            </div>

            {/* 15x15 Interactive Canvas Grid */}
            <div
              ref={gridRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ backgroundColor: pal.groundA }}
              className="grid aspect-square w-full max-w-[540px] touch-none grid-cols-[repeat(15,minmax(0,1fr))] grid-rows-[repeat(15,minmax(0,1fr))] overflow-hidden rounded-xl border-2 border-slate-700 shadow-2xl"
              aria-label="Сетка редактора уровня 15 на 15"
            >
              {draft.tiles.map((tile, idx) => {
                const tx = idx % GRID_SIZE;
                const ty = Math.floor(idx / GRID_SIZE);
                return (
                  <div
                    key={idx}
                    className="border-[0.5px] border-slate-500/15"
                  >
                    {renderTileVisual(tile, tx, ty)}
                  </div>
                );
              })}
            </div>

            {/* Connectivity Status Bar */}
            <div
              className={`flex w-full max-w-[540px] items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
                validation.ok
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
              }`}
            >
              {validation.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>{validation.message}</span>
            </div>
          </div>

          {/* Right Panel: Map Properties & Saved Custom Maps */}
          <div className="space-y-5 lg:col-span-5">
            {/* Map Settings Card */}
            <div className="space-y-4 rounded-xl border border-slate-800 bg-[#121926] p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold tracking-wide text-slate-100">
                  Параметры карты
                </h2>
                <button
                  type="button"
                  onClick={handleNewMap}
                  className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Новая</span>
                </button>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="custom-map-name"
                  className="block text-xs font-semibold text-slate-300"
                >
                  Название уровня
                </label>
                <input
                  id="custom-map-name"
                  type="text"
                  maxLength={32}
                  value={draft.name}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Например: Железный бастион"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="custom-map-theme"
                  className="block text-xs font-semibold text-slate-300"
                >
                  Визуальная тема
                </label>
                <select
                  id="custom-map-theme"
                  value={draft.theme}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      theme: e.target.value as MapTheme,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  {THEMES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">
                    Количество вражеских танков
                  </span>
                  <span className="font-mono-num font-bold text-cyan-400">
                    {draft.enemyCount}
                  </span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={30}
                  value={draft.enemyCount}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      enemyCount: Number(e.target.value),
                    }))
                  }
                  className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-cyan-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-3">
                <button
                  type="button"
                  onClick={handleRestoreBaseWall}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-slate-800"
                >
                  <Shield className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Стена Штаба</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearBoard}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 transition-colors hover:border-red-500/50 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Очистить поле</span>
                </button>
              </div>
            </div>

            {/* Saved Custom Maps List */}
            <div className="rounded-xl border border-slate-800 bg-[#121926] p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold tracking-wide text-slate-100">
                  Мои сохраненные карты ({savedLevels.length})
                </h2>
              </div>

              {savedLevels.length === 0 ? (
                <p className="mt-3 text-xs leading-relaxed text-slate-500">
                  Пока нет сохраненных карт. Расставьте блоки на сетке и нажмите «Сохранить».
                </p>
              ) : (
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                  {savedLevels.map((lvl) => {
                    const isEditing = lvl.id === draft.id;
                    const themeInfo = THEME_PALETTES[lvl.theme];
                    return (
                      <div
                        key={lvl.id}
                        className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 transition-colors ${
                          isEditing
                            ? 'border-cyan-500/60 bg-cyan-500/10'
                            : 'border-slate-800 bg-slate-900/70'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setDraft({ ...lvl, tiles: [...lvl.tiles] })}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="truncate text-sm font-semibold text-slate-100">
                            {lvl.name}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                            <span style={{ color: themeInfo.accentHex }}>
                              {themeInfo.label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">
                              {lvl.enemyCount} врагов
                            </span>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onTestLevel(lvl)}
                            className="flex h-8 w-8 items-center justify-center rounded-md bg-cyan-500/20 text-cyan-300 transition-colors hover:bg-cyan-500 hover:text-slate-950"
                            aria-label={`Играть на карте ${lvl.name}`}
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteLevel(lvl.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-800 text-slate-400 transition-colors hover:bg-red-500/20 hover:text-red-300"
                            aria-label={`Удалить карту ${lvl.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
