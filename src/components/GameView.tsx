import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  CalendarDays,
  Home,
  PencilRuler,
  RefreshCw,
  RotateCcw,
  Skull,
  Trophy,
  WifiOff,
} from 'lucide-react';
import { AchievementDefinition } from '../game/achievements';
import { DailyChallenge } from '../game/dailyChallenges';
import {
  flipOrientation,
  getViewportMetrics,
  isFullscreenActive,
  isFullscreenSupported,
  subscribeFullscreen,
  subscribeViewport,
  toggleFullscreen,
  unlockAutoRotation,
} from '../game/display';
import { GameEngine } from '../game/engine';
import { hapticsEngine } from '../game/haptics';
import { keepAliveManager } from '../game/keepAlive';
import { getLevelConfig } from '../game/maps';
import { networkManager } from '../game/network';
import { soundEngine } from '../game/sound';
import {
  CustomLevelData,
  DailyBonusLoadout,
  Direction,
  GameMode,
  GameSettings,
  HUDState,
  InputState,
  LevelLeaderboards,
  LevelRecord,
  MatchEndPayload,
  MatchStatDelta,
  TankSkinId,
} from '../game/types';
import { HUD } from './HUD';
import { PauseModal } from './PauseModal';
import { SettingsModal } from './SettingsModal';
import { TouchControls } from './TouchControls';

interface GameViewProps {
  mode: GameMode;
  initialLevelId: number;
  customLevel?: CustomLevelData | null;
  playerSkin: TankSkinId;
  initialLoadout?: DailyBonusLoadout;
  roomCode?: string;
  settings: GameSettings;
  leaderboards: LevelLeaderboards;
  onSettingsChange: (next: GameSettings) => void;
  onLevelComplete: (levelId: number, score: number) => void;
  onStatEvent: (delta: MatchStatDelta) => {
    newlyUnlocked: AchievementDefinition[];
    newlyCompletedDaily: DailyChallenge[];
  };
  onMatchEnd: (payload: MatchEndPayload) => {
    levelTop: LevelRecord[];
    insertedId: string | null;
    newlyUnlocked: AchievementDefinition[];
    newlyCompletedDaily: DailyChallenge[];
  };
  onReturnToEditor?: () => void;
  onExitMenu: () => void;
}

interface LiveToast {
  kind: 'achievement' | 'daily';
  title: string;
}

function createInitialHud(
  levelId: number,
  mode: GameMode,
  customLevel?: CustomLevelData | null
): HUDState {
  if (customLevel) {
    return {
      levelId: 0,
      levelName: customLevel.name,
      theme: customLevel.theme,
      status: 'playing',
      enemiesRemaining: customLevel.enemyCount,
      enemiesTotal: customLevel.enemyCount,
      score: 0,
      baseAlive: true,
      baseArmorTimer: 0,
      freezeTimer: 0,
      p1: {
        alive: true,
        hp: 3,
        maxHp: 3,
        lives: 3,
        starLevel: 1,
        missiles: 2,
        shieldTimer: 3,
        kills: 0,
      },
      p2: {
        active: false,
        alive: false,
        hp: 3,
        maxHp: 3,
        lives: 3,
        starLevel: 1,
        missiles: 2,
        shieldTimer: 3,
        kills: 0,
      },
      defeatReason: null,
    };
  }
  const cfg = getLevelConfig(levelId);
  return {
    levelId: cfg.id,
    levelName: cfg.name,
    theme: cfg.theme,
    status: 'playing',
    enemiesRemaining: cfg.enemyCount,
    enemiesTotal: cfg.enemyCount,
    score: 0,
    baseAlive: true,
    baseArmorTimer: 0,
    freezeTimer: 0,
    p1: {
      alive: true,
      hp: 3,
      maxHp: 3,
      lives: 3,
      starLevel: 1,
      missiles: 2,
      shieldTimer: 3,
      kills: 0,
    },
    p2: {
      active: mode !== 'solo',
      alive: mode !== 'solo',
      hp: 3,
      maxHp: 3,
      lives: 3,
      starLevel: 1,
      missiles: 2,
      shieldTimer: 3,
      kills: 0,
    },
    defeatReason: null,
  };
}

export const GameView: React.FC<GameViewProps> = ({
  mode,
  initialLevelId,
  customLevel,
  playerSkin,
  initialLoadout,
  roomCode,
  settings,
  leaderboards,
  onSettingsChange,
  onLevelComplete,
  onStatEvent,
  onMatchEnd,
  onReturnToEditor,
  onExitMenu,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const arenaSlotRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const handleCanvasRef = useCallback((node: HTMLCanvasElement | null) => {
    canvasRef.current = node;
    if (node && engineRef.current) {
      engineRef.current.attachCanvas(node);
      engineRef.current.resizeCanvas();
    }
  }, []);

  const [arenaPx, setArenaPx] = useState<number>(520);
  const [hud, setHud] = useState<HUDState>(() =>
    createInitialHud(initialLevelId, mode, customLevel)
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [netLost, setNetLost] = useState(false);

  // Per-run leaderboard highlight, achievement & daily challenge notifications
  const [levelTopRecords, setLevelTopRecords] = useState<LevelRecord[]>(
    () => (customLevel ? [] : leaderboards[initialLevelId] ?? [])
  );
  const [newRecordId, setNewRecordId] = useState<string | null>(null);
  const [sessionUnlocked, setSessionUnlocked] = useState<AchievementDefinition[]>([]);
  const [sessionDailyDone, setSessionDailyDone] = useState<DailyChallenge[]>([]);
  const [activeToast, setActiveToast] = useState<LiveToast | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showNotifications = useCallback(
    (unlocked: AchievementDefinition[], completedDaily: DailyChallenge[]) => {
      if (unlocked.length > 0) {
        setSessionUnlocked((prev) => {
          const existingIds = new Set(prev.map((a) => a.id));
          const added = unlocked.filter((a) => !existingIds.has(a.id));
          return added.length > 0 ? [...prev, ...added] : prev;
        });
      }
      if (completedDaily.length > 0) {
        setSessionDailyDone((prev) => {
          const existingIds = new Set(prev.map((d) => d.id));
          const added = completedDaily.filter((d) => !existingIds.has(d.id));
          return added.length > 0 ? [...prev, ...added] : prev;
        });
      }

      if (unlocked.length > 0) {
        setActiveToast({ kind: 'achievement', title: unlocked[0].title });
      } else if (completedDaily.length > 0) {
        setActiveToast({ kind: 'daily', title: completedDaily[0].title });
      } else {
        return;
      }

      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setActiveToast(null);
      }, 3600);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const [fullscreenActive, setFullscreenActive] = useState(() => isFullscreenActive());
  const fullscreenSupported = isFullscreenSupported();

  // Viewport orientation, visualViewport & touch detection
  const [viewport, setViewport] = useState(() => getViewportMetrics());

  // Combined keyboard + touch input state refs
  const keyDirsRef = useRef<Direction[]>([]);
  const touchDirRef = useRef<Direction | null>(null);
  const keyFireRef = useRef(false);
  const touchFireRef = useRef(false);
  const keyMissileRef = useRef(false);
  const touchMissileRef = useRef(false);
  const missileLatchTimerRef = useRef<number | null>(null);
  const clientInputSeqRef = useRef(0);

  const syncCombinedInput = useCallback(() => {
    const dir =
      touchDirRef.current ??
      (keyDirsRef.current.length > 0
        ? keyDirsRef.current[keyDirsRef.current.length - 1]
        : null);
    const input: InputState = {
      dir,
      fire: keyFireRef.current || touchFireRef.current,
      missile: keyMissileRef.current || touchMissileRef.current,
    };

    engineRef.current?.setLocalInput(input);
    if (mode === 'coop_client') {
      networkManager.sendInput(input, ++clientInputSeqRef.current);
    }
  }, [mode]);

  // Latched 140ms missile trigger so ultra-fast taps and swipe-up gestures never get missed
  const triggerTouchMissile = useCallback(() => {
    soundEngine.unlock();
    touchMissileRef.current = true;
    syncCombinedInput();
    if (missileLatchTimerRef.current !== null) {
      window.clearTimeout(missileLatchTimerRef.current);
    }
    missileLatchTimerRef.current = window.setTimeout(() => {
      touchMissileRef.current = false;
      missileLatchTimerRef.current = null;
      syncCombinedInput();
    }, 140);
  }, [syncCombinedInput]);

  useEffect(() => {
    return () => {
      if (missileLatchTimerRef.current !== null) {
        window.clearTimeout(missileLatchTimerRef.current);
      }
    };
  }, []);

  // Стабилизация размеров холста после поворота экрана на мобильных устройствах
  const scheduleCanvasResizeSettle = useCallback(() => {
    window.requestAnimationFrame(() => {
      engineRef.current?.resizeCanvas();
    });
    window.setTimeout(() => {
      setViewport(getViewportMetrics());
      engineRef.current?.resizeCanvas();
    }, 140);
    window.setTimeout(() => {
      setViewport(getViewportMetrics());
      engineRef.current?.resizeCanvas();
    }, 340);
  }, []);

  // Monitor viewport resize, visualViewport & auto-rotation across all phones
  useEffect(() => {
    unlockAutoRotation();
    const unsubViewport = subscribeViewport((metrics) => {
      setViewport(metrics);
      scheduleCanvasResizeSettle();
    });
    const unsubFs = subscribeFullscreen((active) => {
      setFullscreenActive(active);
      setViewport(getViewportMetrics());
      scheduleCanvasResizeSettle();
    });
    return () => {
      unsubViewport();
      unsubFs();
    };
  }, [scheduleCanvasResizeSettle]);

  // Measure available arena slot precisely so 15x15 square always fits 100% in one screen
  useEffect(() => {
    const slot = arenaSlotRef.current;
    if (!slot) return;
    const measure = () => {
      const rect = slot.getBoundingClientRect();
      const side = Math.floor(Math.max(160, Math.min(rect.width, rect.height)));
      if (side > 0) {
        setArenaPx((prev) => (prev !== side ? side : prev));
        window.requestAnimationFrame(() => {
          engineRef.current?.resizeCanvas();
        });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(slot);
    const rafId = window.requestAnimationFrame(measure);
    const t1 = window.setTimeout(measure, 160);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      ro.disconnect();
    };
  }, [settings.touchMode, viewport.width, viewport.height, viewport.orientation, fullscreenActive]);

  // KeepAliveManager lifecycle during active gameplay
  useEffect(() => {
    keepAliveManager.start();
    return () => {
      keepAliveManager.stop();
    };
  }, []);

  // Apply quality, dynamic camera, haptics, skin & sound settings live
  useEffect(() => {
    engineRef.current?.setQuality(settings.quality);
    engineRef.current?.setDynamicCamera(settings.dynamicCamera);
    soundEngine.configure(settings.soundEnabled, settings.volume);
    hapticsEngine.setEnabled(settings.vibrationEnabled);
  }, [settings]);

  useEffect(() => {
    engineRef.current?.setPlayerSkin(playerSkin);
  }, [playerSkin]);

  // Keep latest callbacks in refs for engine closure
  const onStatEventRef = useRef(onStatEvent);
  onStatEventRef.current = onStatEvent;
  const onMatchEndRef = useRef(onMatchEnd);
  onMatchEndRef.current = onMatchEnd;
  const onLevelCompleteRef = useRef(onLevelComplete);
  onLevelCompleteRef.current = onLevelComplete;

  // Initialize GameEngine and PeerJS callbacks
  useEffect(() => {
    const engine = new GameEngine({
      onHudUpdate: (nextHud) => setHud(nextHud),
      onSnapshotReady: (snap) => {
        if (mode === 'coop_host') {
          networkManager.sendSnapshot(snap);
        }
      },
      onVictory: (levelId, score) => {
        if (levelId > 0) {
          onLevelCompleteRef.current(levelId, score);
        }
      },
      onStatEvent: (delta) => {
        const res = onStatEventRef.current(delta);
        if (res.newlyUnlocked.length > 0 || res.newlyCompletedDaily.length > 0) {
          showNotifications(res.newlyUnlocked, res.newlyCompletedDaily);
        }
      },
      onMatchEnd: (payload) => {
        const res = onMatchEndRef.current(payload);
        setLevelTopRecords(res.levelTop);
        setNewRecordId(res.insertedId);
        if (res.newlyUnlocked.length > 0 || res.newlyCompletedDaily.length > 0) {
          showNotifications(res.newlyUnlocked, res.newlyCompletedDaily);
        }
      },
    });
    engineRef.current = engine;
    engine.setQuality(settings.quality);
    engine.setDynamicCamera(settings.dynamicCamera);
    engine.setPlayerSkin(playerSkin);

    if (canvasRef.current) {
      engine.attachCanvas(canvasRef.current);
    }

    setNewRecordId(null);
    setSessionUnlocked([]);
    setSessionDailyDone([]);

    if (customLevel) {
      setLevelTopRecords([]);
      engine.startCustomLevel(customLevel, initialLoadout);
    } else {
      setLevelTopRecords(leaderboards[initialLevelId] ?? []);
      engine.startLevel(initialLevelId, mode, initialLoadout);
    }

    if (mode !== 'solo') {
      networkManager.setCallbacks({
        onPacket: (packet) => {
          if (packet.type === 'input' && mode === 'coop_host') {
            engine.setRemoteInput(packet.input);
          } else if (packet.type === 'snapshot' && mode === 'coop_client') {
            engine.applyNetworkSnapshot(packet.data);
          } else if (packet.type === 'control') {
            if (packet.action === 'pause') {
              engine.setStatus('paused');
            } else if (packet.action === 'resume') {
              engine.setStatus('playing');
            } else if (packet.action === 'restart') {
              setNewRecordId(null);
              setSessionUnlocked([]);
              engine.startLevel(packet.levelId ?? engine.getLevelId(), mode);
            } else if (packet.action === 'next_level' && packet.levelId) {
              setNewRecordId(null);
              setSessionUnlocked([]);
              engine.startLevel(packet.levelId, mode);
            } else if (packet.action === 'menu') {
              networkManager.destroy();
              onExitMenu();
            }
          }
        },
        onPeerDisconnected: () => {
          setNetLost(true);
          if (engine.getStatus() === 'playing') {
            engine.setStatus('reconnecting');
          }
        },
        onPeerConnected: () => {
          setNetLost(false);
          if (engine.getStatus() === 'reconnecting') {
            engine.setStatus('playing');
          }
        },
      });
    }

    // Periodic client input heartbeat at 25Hz for responsive holding
    let clientPump: number | null = null;
    if (mode === 'coop_client') {
      clientPump = window.setInterval(() => {
        syncCombinedInput();
      }, 40);
    }

    return () => {
      if (clientPump !== null) window.clearInterval(clientPump);
      engine.stopLoop();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialLevelId, customLevel?.id]);

  const handlePauseToggle = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const st = engine.getStatus();
    if (st === 'playing') {
      engine.setStatus('paused');
      if (mode !== 'solo') networkManager.sendControl('pause');
    } else if (st === 'paused') {
      engine.setStatus('playing');
      if (mode !== 'solo') networkManager.sendControl('resume');
    }
  }, [mode]);

  const handleRestartLevel = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setNewRecordId(null);
    setSessionUnlocked([]);
    setSessionDailyDone([]);

    if (customLevel) {
      setLevelTopRecords([]);
      engine.startCustomLevel(customLevel);
      return;
    }

    const lvl = engine.getLevelId();
    setLevelTopRecords(leaderboards[lvl] ?? []);
    if (mode === 'coop_client') {
      networkManager.sendControl('restart', lvl);
    } else {
      engine.startLevel(lvl, mode);
      if (mode === 'coop_host') {
        networkManager.sendControl('restart', lvl);
      }
    }
  }, [customLevel, leaderboards, mode]);

  const handleNextLevel = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const nextLvl = Math.min(30, engine.getLevelId() + 1);
    setNewRecordId(null);
    setSessionUnlocked([]);
    setLevelTopRecords(leaderboards[nextLvl] ?? []);
    if (mode === 'coop_client') {
      networkManager.sendControl('next_level', nextLvl);
    } else {
      engine.startLevel(nextLvl, mode);
      if (mode === 'coop_host') {
        networkManager.sendControl('next_level', nextLvl);
      }
    }
  }, [leaderboards, mode]);

  const handleExitToMenu = useCallback(() => {
    if (mode !== 'solo') {
      networkManager.sendControl('menu');
      networkManager.destroy();
    }
    onExitMenu();
  }, [mode, onExitMenu]);

  // Keyboard bindings (WASD / Arrows + Space/Enter + Shift/E + Esc/P)
  useEffect(() => {
    const mapDirKey = (code: string): Direction | null => {
      switch (code) {
        case 'KeyW':
        case 'ArrowUp':
          return 'up';
        case 'KeyS':
        case 'ArrowDown':
          return 'down';
        case 'KeyA':
        case 'ArrowLeft':
          return 'left';
        case 'KeyD':
        case 'ArrowRight':
          return 'right';
        default:
          return null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      soundEngine.unlock();
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        if (settingsOpen) {
          setSettingsOpen(false);
        } else {
          handlePauseToggle();
        }
        return;
      }

      const dir = mapDirKey(e.code);
      if (dir) {
        e.preventDefault();
        if (!keyDirsRef.current.includes(dir)) {
          keyDirsRef.current.push(dir);
          syncCombinedInput();
        }
        return;
      }

      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        keyFireRef.current = true;
        syncCombinedInput();
        return;
      }

      if (
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'KeyE'
      ) {
        e.preventDefault();
        keyMissileRef.current = true;
        syncCombinedInput();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const dir = mapDirKey(e.code);
      if (dir) {
        keyDirsRef.current = keyDirsRef.current.filter((d) => d !== dir);
        syncCombinedInput();
        return;
      }

      if (e.code === 'Space' || e.code === 'Enter') {
        keyFireRef.current = false;
        syncCombinedInput();
        return;
      }

      if (
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'KeyE'
      ) {
        keyMissileRef.current = false;
        syncCombinedInput();
      }
    };

    const onBlur = () => {
      keyDirsRef.current = [];
      keyFireRef.current = false;
      keyMissileRef.current = false;
      syncCombinedInput();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handlePauseToggle, settingsOpen, syncCombinedInput]);

  const orientation = viewport.orientation;

  const showTouch =
    settings.touchMode === 'always' ||
    (settings.touchMode === 'auto' &&
      (viewport.coarsePointer || viewport.width < 1024));

  const localMissiles =
    mode === 'coop_client' ? hud.p2.missiles : hud.p1.missiles;

  const isVictory = hud.status === 'victory';
  const isDefeat = hud.status === 'defeat';
  const isPaused = hud.status === 'paused';
  const isReconnecting = hud.status === 'reconnecting' || netLost;

  const activeLeaderboard =
    levelTopRecords.length > 0
      ? levelTopRecords
      : leaderboards[hud.levelId] ?? [];

  return (
    <div
      className="relative flex h-full w-full touch-none select-none flex-col overflow-hidden bg-[#080C12]"
      onPointerDown={() => {
        soundEngine.unlock();
        keepAliveManager.notifyActivity();
      }}
    >
      <HUD
        hud={hud}
        mode={mode}
        compact={orientation === 'landscape'}
        soundEnabled={settings.soundEnabled}
        fullscreenActive={fullscreenActive}
        fullscreenSupported={fullscreenSupported}
        roomCode={roomCode}
        onToggleSound={() =>
          onSettingsChange({
            ...settings,
            soundEnabled: !settings.soundEnabled,
          })
        }
        onToggleFullscreen={() => {
          void toggleFullscreen();
        }}
        onFlipOrientation={() => {
          void flipOrientation();
          scheduleCanvasResizeSettle();
        }}
        onPause={handlePauseToggle}
      />

      {/* Live Achievement / Daily Challenge Completion Toast */}
      {activeToast && !isVictory && !isDefeat && (
        <div
          className={`pointer-events-none fixed left-1/2 top-14 z-50 w-[min(92vw,340px)] -translate-x-1/2 rounded-xl border bg-[#131C2B]/95 px-4 py-3 shadow-2xl backdrop-blur-sm ${
            activeToast.kind === 'achievement'
              ? 'border-amber-400/60'
              : 'border-emerald-400/60'
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center gap-3">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                activeToast.kind === 'achievement'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {activeToast.kind === 'achievement' ? (
                <Award className="h-5 w-5" />
              ) : (
                <CalendarDays className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <div
                className={`text-[11px] font-semibold ${
                  activeToast.kind === 'achievement'
                    ? 'text-amber-300'
                    : 'text-emerald-300'
                }`}
              >
                {activeToast.kind === 'achievement'
                  ? 'Достижение открыто'
                  : 'Цель дня выполнена'}
              </div>
              <div className="truncate text-sm font-bold text-slate-100">
                {activeToast.title}
              </div>
            </div>
          </div>
        </div>
      )}

      <TouchControls
        layout={settings.controlLayout}
        missiles={localMissiles}
        orientation={orientation}
        showTouch={showTouch}
        onDirectionChange={(dir) => {
          soundEngine.unlock();
          touchDirRef.current = dir;
          syncCombinedInput();
        }}
        onFireChange={(pressed) => {
          soundEngine.unlock();
          touchFireRef.current = pressed;
          syncCombinedInput();
        }}
        onMissileFire={triggerTouchMissile}
      >
        <div
          ref={arenaSlotRef}
          className="flex h-full w-full min-h-0 min-w-0 items-center justify-center overflow-hidden"
        >
          <div
            style={{ width: arenaPx, height: arenaPx }}
            className="relative shrink-0 overflow-hidden rounded-lg border-2 border-slate-700/80 bg-[#0B1018] shadow-2xl"
          >
            <canvas
              ref={handleCanvasRef}
              className="block h-full w-full touch-none"
              aria-label="Игровое поле Battle City Reborn"
            />
          </div>
        </div>
      </TouchControls>

      {/* Desktop Keyboard Hint Strip (only when touch controls hidden) */}
      {!showTouch && (
        <div className="flex shrink-0 items-center justify-center gap-4 border-t border-slate-800/70 bg-[#0C121D] px-4 py-1.5 text-xs text-slate-400">
          <span>WASD / Стрелки — движение</span>
          <span aria-hidden="true">·</span>
          <span>Пробел / Enter — огонь</span>
          <span aria-hidden="true">·</span>
          <span>Shift / E — ракета</span>
          <span aria-hidden="true">·</span>
          <span>Esc / P — пауза</span>
        </div>
      )}

      {/* Pause Modal */}
      <PauseModal
        open={isPaused && !settingsOpen && !isReconnecting}
        levelId={hud.levelId}
        levelName={hud.levelName}
        mode={mode}
        onResume={handlePauseToggle}
        onRestart={handleRestartLevel}
        onOpenSettings={() => setSettingsOpen(true)}
        onReturnToEditor={onReturnToEditor}
        onExitMenu={handleExitToMenu}
      />

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onChange={onSettingsChange}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Victory / Defeat End Overlay with Top-5 Level Leaderboard */}
      {(isVictory || isDefeat) && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-700/90 bg-[#121926] shadow-2xl">
            <div className="overflow-y-auto p-5 text-center sm:p-6">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-slate-700 bg-slate-900">
                {isVictory ? (
                  <Trophy className="h-6 w-6 text-amber-400" />
                ) : (
                  <Skull className="h-6 w-6 text-red-400" />
                )}
              </div>

              <h2
                className={`font-display mt-2.5 text-2xl font-bold tracking-wide sm:text-3xl ${
                  isVictory ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {isVictory ? 'Уровень пройден' : 'Поражение'}
              </h2>

              <p className="mt-1 text-sm text-slate-300">
                {isVictory
                  ? customLevel || hud.levelId === 0
                    ? `Своя карта «${hud.levelName}» успешно пройдена.`
                    : `Уровень ${hud.levelId}: «${hud.levelName}» зачищен.`
                  : hud.defeatReason === 'base'
                  ? 'Энергореактор Штаба уничтожен.'
                  : 'Запас бронетехники исчерпан.'}
              </p>

              {/* Current Run Stats */}
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-sm">
                <div>
                  <div className="text-xs text-slate-400">Счет за бой</div>
                  <div className="font-mono-num mt-0.5 text-lg font-bold text-amber-300">
                    {hud.score.toLocaleString('ru-RU')}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-400">Уничтожено врагов</div>
                  <div className="font-mono-num mt-0.5 text-lg font-bold text-cyan-300">
                    {hud.p1.kills + (hud.p2.active ? hud.p2.kills : 0)}
                  </div>
                </div>
              </div>

              {/* Newly Completed Daily Challenges in this Run */}
              {sessionDailyDone.length > 0 && (
                <div className="mt-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-left">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                    <CalendarDays className="h-4 w-4" />
                    <span>
                      Выполнены испытания дня ({sessionDailyDone.length})
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-1 text-xs text-slate-200">
                    {sessionDailyDone.map((ch) => (
                      <div key={ch.id}>
                        <strong>{ch.title}</strong> — награда ждет в разделе «Испытания дня»
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Newly Unlocked Achievements in this Run */}
              {sessionUnlocked.length > 0 && (
                <div className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-left">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                    <Award className="h-4 w-4" />
                    <span>
                      Новые достижения ({sessionUnlocked.length})
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-1 text-xs text-slate-200">
                    {sessionUnlocked.map((ach) => (
                      <div key={ach.id}>
                        <strong>{ach.title}</strong> — {ach.description}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Per-Level Top-5 Local Leaderboard (campaign maps 1..30) */}
              {!customLevel && hud.levelId > 0 && (
                <div className="mt-4 rounded-lg border border-slate-800 bg-[#0D1320] p-3.5 text-left">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold tracking-wide text-slate-200">
                      Топ-5 рекордов — Уровень {hud.levelId}
                    </h3>
                    <span className="text-[11px] text-slate-500">
                      Локальная таблица
                    </span>
                  </div>

                  {activeLeaderboard.length === 0 ? (
                    <p className="mt-2.5 text-center text-xs text-slate-500">
                      Пока нет сохраненных рекордов для этого уровня.
                    </p>
                  ) : (
                    <div className="mt-2.5 divide-y divide-slate-800/80">
                      {activeLeaderboard.map((rec, index) => {
                        const isCurrent = rec.id === newRecordId;
                        return (
                          <div
                            key={rec.id}
                            className={`flex items-center justify-between gap-2 py-2 text-xs ${
                              isCurrent
                                ? 'rounded-md bg-cyan-500/15 px-2 text-cyan-100'
                                : 'px-1 text-slate-300'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span
                                className={`font-mono-num w-5 text-center font-bold ${
                                  index === 0
                                    ? 'text-amber-400'
                                    : index === 1
                                    ? 'text-slate-200'
                                    : index === 2
                                    ? 'text-orange-400'
                                    : 'text-slate-500'
                                }`}
                              >
                                #{index + 1}
                              </span>
                              <span className="font-mono-num font-bold text-slate-100">
                                {rec.score.toLocaleString('ru-RU')}
                              </span>
                              <span className="text-slate-500" aria-hidden="true">
                                ·
                              </span>
                              <span className="truncate text-slate-400">
                                {rec.mode === 'coop' ? 'Кооп' : 'Соло'}
                                {rec.victory ? ' · Победа' : ''}
                                {rec.victory && rec.noDamage ? ' · Без потерь HP' : ''}
                              </span>
                            </div>

                            <div className="flex shrink-0 items-center gap-2 font-mono-num text-[11px] text-slate-400">
                              {isCurrent && (
                                <span className="font-semibold text-cyan-300">
                                  Новый
                                </span>
                              )}
                              <span>{rec.kills} танков</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Action Buttons */}
              <div className="mt-5 flex flex-col gap-2.5">
                {!customLevel && isVictory && hud.levelId > 0 && hud.levelId < 30 && (
                  <button
                    type="button"
                    onClick={handleNextLevel}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400"
                  >
                    <span>Следующий уровень ({hud.levelId + 1})</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}

                {onReturnToEditor && (
                  <button
                    type="button"
                    onClick={onReturnToEditor}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400"
                  >
                    <PencilRuler className="h-4 w-4" />
                    <span>Вернуться в редактор</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleRestartLevel}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-100 transition-colors hover:bg-slate-700"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>
                    {customLevel ? 'Повторить карту' : 'Повторить уровень'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleExitToMenu}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800 bg-transparent px-4 py-2.5 text-sm font-medium text-slate-400 transition-colors hover:bg-slate-800/60 hover:text-slate-100"
                >
                  <Home className="h-4 w-4" />
                  <span>Выйти в меню</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Network Disconnect / Reconnecting Overlay */}
      {isReconnecting && mode !== 'solo' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-xl border border-amber-500/40 bg-[#121926] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-400">
              <WifiOff className="h-6 w-6" />
            </div>
            <h2 className="font-display mt-3 text-xl font-bold text-slate-100">
              Связь с напарником прервана
            </h2>
            <p className="mt-1.5 text-sm text-slate-400">
              Игра автоматически поставлена на паузу. Ожидание переподключения...
            </p>
            {roomCode && (
              <div className="font-mono-num mt-3 text-xs text-cyan-300">
                Комната: {roomCode}
              </div>
            )}

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => networkManager.attemptReconnect()}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Повторить подключение</span>
              </button>
              <button
                type="button"
                onClick={handleExitToMenu}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800"
              >
                <Home className="h-4 w-4" />
                <span>Выйти в меню</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};