import { useCallback, useEffect, useRef, useState } from 'react';
import { AchievementsView } from './components/AchievementsView';
import { CoopLobby } from './components/CoopLobby';
import { DailyChallengesView } from './components/DailyChallengesView';
import { GameView } from './components/GameView';
import { LevelEditor } from './components/LevelEditor';
import { LevelSelect } from './components/LevelSelect';
import { MainMenu } from './components/MainMenu';
import { SettingsModal } from './components/SettingsModal';
import {
  ACHIEVEMENTS,
  AchievementDefinition,
  AchievementsStore,
  applyMatchEndToAchievements,
  applyStatDelta,
  loadAchievementsStore,
} from './game/achievements';
import {
  loadCustomLevels,
  removeCustomLevel,
  upsertCustomLevel,
} from './game/customLevels';
import {
  applyMatchEndToDaily,
  applyStatDeltaToDaily,
  claimDailyChallengeReward,
  consumeBattleLoadout,
  DailyChallenge,
  DailyChallengesStore,
  loadDailyChallengesStore,
  saveDailyChallengesStore,
} from './game/dailyChallenges';
import {
  enterFullscreen,
  getViewportMetrics,
  subscribeViewport,
  unlockAutoRotation,
} from './game/display';
import { hapticsEngine } from './game/haptics';
import { networkManager, normalizeRoomCode } from './game/network';
import { soundEngine } from './game/sound';
import {
  loadLeaderboards,
  loadProgress,
  loadSettings,
  recordLevelScore,
  saveProgress,
  saveSettings,
} from './game/storage';
import {
  CustomLevelData,
  DailyBonusLoadout,
  GameMode,
  GameSettings,
  LevelLeaderboards,
  LevelRecord,
  MatchEndPayload,
  MatchStatDelta,
  PlayerProgress,
  ScreenState,
  TankSkinId,
} from './game/types';

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('menu');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [leaderboards, setLeaderboards] = useState<LevelLeaderboards>(() =>
    loadLeaderboards()
  );
  const [achievements, setAchievements] = useState<AchievementsStore>(() =>
    loadAchievementsStore()
  );
  const [customLevels, setCustomLevels] = useState<CustomLevelData[]>(() =>
    loadCustomLevels()
  );
  const [dailyStore, setDailyStore] = useState<DailyChallengesStore>(() =>
    loadDailyChallengesStore()
  );
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  const [activeMode, setActiveMode] = useState<GameMode>('solo');
  const [activeLevelId, setActiveLevelId] = useState<number>(
    () => loadProgress().lastLevel
  );
  const [activeCustomLevel, setActiveCustomLevel] = useState<CustomLevelData | null>(
    null
  );
  const [editorDraft, setEditorDraft] = useState<CustomLevelData | null>(null);
  const [returnToEditorAfterPlay, setReturnToEditorAfterPlay] = useState(false);
  const [activeLoadout, setActiveLoadout] = useState<DailyBonusLoadout | undefined>(
    undefined
  );
  const [activeRoomCode, setActiveRoomCode] = useState<string>('');
  const [inviteRoomCode, setInviteRoomCode] = useState<string>('');

  // Keep refs synced for synchronous reads inside game engine callbacks
  const leaderboardsRef = useRef(leaderboards);
  leaderboardsRef.current = leaderboards;
  const achievementsRef = useRef(achievements);
  achievementsRef.current = achievements;
  const dailyStoreRef = useRef(dailyStore);
  dailyStoreRef.current = dailyStore;

  const [viewportHeight, setViewportHeight] = useState<number>(
    () => getViewportMetrics().height
  );

  useEffect(() => {
    unlockAutoRotation();
    return subscribeViewport((metrics) => {
      setViewportHeight(metrics.height);
    });
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('room');
    if (!raw) return;
    const clean = normalizeRoomCode(raw);
    if (clean.length === 4) {
      window.history.replaceState({}, '', window.location.pathname);
      setInviteRoomCode(clean);
      setScreen('lobby');
    }
  }, []);

  useEffect(() => {
    soundEngine.configure(settings.soundEnabled, settings.volume);
    hapticsEngine.setEnabled(settings.vibrationEnabled);
    saveSettings(settings);
  }, [settings]);

  const handleSettingsChange = useCallback((next: GameSettings) => {
    setSettings(next);
  }, []);

  const prepareBattleLoadout = useCallback((): DailyBonusLoadout => {
    const { nextStore, loadout } = consumeBattleLoadout(dailyStoreRef.current);
    dailyStoreRef.current = nextStore;
    setDailyStore(nextStore);
    return loadout;
  }, []);

  const maybeEnterMobileFullscreen = useCallback(() => {
    if (getViewportMetrics().coarsePointer) {
      void enterFullscreen();
    }
  }, []);

  const handleStartSolo = useCallback(
    (levelId?: number) => {
      soundEngine.unlock();
      maybeEnterMobileFullscreen();
      const target = levelId ?? progress.lastLevel;
      const loadout = prepareBattleLoadout();
      setActiveMode('solo');
      setActiveLevelId(target);
      setActiveCustomLevel(null);
      setReturnToEditorAfterPlay(false);
      setActiveLoadout(loadout);
      setActiveRoomCode('');
      setProgress((prev) => {
        const next = { ...prev, lastLevel: target };
        saveProgress(next);
        return next;
      });
      setScreen('playing');
    },
    [maybeEnterMobileFullscreen, prepareBattleLoadout, progress.lastLevel]
  );

  const handleStartCoop = useCallback(
    (mode: 'coop_host' | 'coop_client', levelId: number, roomCode: string) => {
      soundEngine.unlock();
      maybeEnterMobileFullscreen();
      const loadout = mode === 'coop_host' ? prepareBattleLoadout() : undefined;
      setActiveMode(mode);
      setActiveLevelId(levelId);
      setActiveCustomLevel(null);
      setReturnToEditorAfterPlay(false);
      setActiveLoadout(loadout);
      setActiveRoomCode(roomCode);
      setScreen('playing');
    },
    [maybeEnterMobileFullscreen, prepareBattleLoadout]
  );

  const handleSaveCustomLevel = useCallback((level: CustomLevelData) => {
    setCustomLevels((prev) => upsertCustomLevel(prev, level));
  }, []);

  const handleDeleteCustomLevel = useCallback((id: string) => {
    setCustomLevels((prev) => removeCustomLevel(prev, id));
  }, []);

  const handleTestCustomLevel = useCallback((level: CustomLevelData) => {
    soundEngine.unlock();
    setEditorDraft(level);
    setActiveMode('solo');
    setActiveLevelId(0);
    setActiveCustomLevel(level);
    setReturnToEditorAfterPlay(true);
    setActiveLoadout(undefined);
    setActiveRoomCode('');
    setScreen('playing');
  }, []);

  const handlePlayCustomLevelFromSelect = useCallback(
    (level: CustomLevelData) => {
      soundEngine.unlock();
      const loadout = prepareBattleLoadout();
      setActiveMode('solo');
      setActiveLevelId(0);
      setActiveCustomLevel(level);
      setReturnToEditorAfterPlay(false);
      setActiveLoadout(loadout);
      setActiveRoomCode('');
      setScreen('playing');
    },
    [prepareBattleLoadout]
  );

  const handleReturnToEditor = useCallback(() => {
    networkManager.destroy();
    setScreen('editor');
  }, []);

  const handleClaimDailyReward = useCallback((challengeId: string) => {
    const next = claimDailyChallengeReward(dailyStoreRef.current, challengeId);
    dailyStoreRef.current = next;
    setDailyStore(next);
  }, []);

  const handleToggleUseReserves = useCallback((enabled: boolean) => {
    const next: DailyChallengesStore = {
      ...dailyStoreRef.current,
      useReservesInBattle: enabled,
    };
    saveDailyChallengesStore(next);
    dailyStoreRef.current = next;
    setDailyStore(next);
  }, []);

  const handleSelectTankSkin = useCallback((skin: TankSkinId) => {
    const next: DailyChallengesStore = {
      ...dailyStoreRef.current,
      selectedSkin: skin,
    };
    saveDailyChallengesStore(next);
    dailyStoreRef.current = next;
    setDailyStore(next);
  }, []);

  const handleLevelComplete = useCallback((levelId: number, score: number) => {
    if (levelId < 1 || levelId > 30) return;
    setProgress((prev) => {
      const completedSet = new Set(prev.completedLevels);
      completedSet.add(levelId);
      const next: PlayerProgress = {
        completedLevels: Array.from(completedSet).sort((a, b) => a - b),
        bestScore: Math.max(prev.bestScore, score),
        lastLevel: Math.min(30, Math.max(prev.lastLevel, levelId + 1)),
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const handleStatEvent = useCallback(
    (
      delta: MatchStatDelta
    ): {
      newlyUnlocked: AchievementDefinition[];
      newlyCompletedDaily: DailyChallenge[];
    } => {
      const achRes = applyStatDelta(achievementsRef.current, delta);
      achievementsRef.current = achRes.nextStore;
      setAchievements(achRes.nextStore);

      const dailyRes = applyStatDeltaToDaily(dailyStoreRef.current, delta);
      dailyStoreRef.current = dailyRes.nextStore;
      setDailyStore(dailyRes.nextStore);

      return {
        newlyUnlocked: achRes.newlyUnlocked,
        newlyCompletedDaily: dailyRes.newlyCompleted,
      };
    },
    []
  );

  const handleMatchEnd = useCallback(
    (
      payload: MatchEndPayload
    ): {
      levelTop: LevelRecord[];
      insertedId: string | null;
      newlyUnlocked: AchievementDefinition[];
      newlyCompletedDaily: DailyChallenge[];
    } => {
      const isCampaign = !payload.isCustom && payload.levelId >= 1 && payload.levelId <= 30;

      if (isCampaign && payload.score > 0) {
        setProgress((prev) => {
          if (payload.score <= prev.bestScore) return prev;
          const next = { ...prev, bestScore: payload.score };
          saveProgress(next);
          return next;
        });
      }

      let levelTop: LevelRecord[] = [];
      let insertedId: string | null = null;
      if (isCampaign) {
        const res = recordLevelScore(leaderboardsRef.current, {
          levelId: payload.levelId,
          score: payload.score,
          kills: payload.kills,
          mode: payload.mode === 'solo' ? 'solo' : 'coop',
          victory: payload.victory,
          noDamage: payload.noDamage,
        });
        leaderboardsRef.current = res.nextBoards;
        setLeaderboards(res.nextBoards);
        levelTop = res.levelTop;
        insertedId = res.insertedId;
      }

      const achRes = applyMatchEndToAchievements(achievementsRef.current, payload);
      achievementsRef.current = achRes.nextStore;
      setAchievements(achRes.nextStore);

      const dailyRes = applyMatchEndToDaily(dailyStoreRef.current, payload);
      dailyStoreRef.current = dailyRes.nextStore;
      setDailyStore(dailyRes.nextStore);

      return {
        levelTop,
        insertedId,
        newlyUnlocked: achRes.newlyUnlocked,
        newlyCompletedDaily: dailyRes.newlyCompleted,
      };
    },
    []
  );

  const handleExitMenu = useCallback(() => {
    networkManager.destroy();
    setActiveCustomLevel(null);
    setReturnToEditorAfterPlay(false);
    setInviteRoomCode('');
    setScreen('menu');
  }, []);

  const unlockedCount = Object.keys(achievements.unlocked).length;
  const dailyCompletedToday = dailyStore.challenges.filter(
    (c) => c.progress >= c.target
  ).length;
  const dailyClaimableCount = dailyStore.challenges.filter(
    (c) => c.progress >= c.target && !c.claimed
  ).length;

  return (
    <div
      style={{ height: `${viewportHeight}px` }}
      className="fixed inset-0 w-full overflow-hidden bg-[#0B1018] text-slate-100"
    >
      {screen === 'menu' && (
        <MainMenu
          progress={progress}
          unlockedAchievementsCount={unlockedCount}
          totalAchievementsCount={ACHIEVEMENTS.length}
          dailyCompletedToday={dailyCompletedToday}
          dailyClaimableCount={dailyClaimableCount}
          customLevelsCount={customLevels.length}
          onStartSolo={() => handleStartSolo(progress.lastLevel)}
          onOpenCoop={() => {
            soundEngine.unlock();
            setScreen('lobby');
          }}
          onOpenLevels={() => {
            soundEngine.unlock();
            setScreen('levels');
          }}
          onOpenEditor={() => {
            soundEngine.unlock();
            setScreen('editor');
          }}
          onOpenDaily={() => {
            soundEngine.unlock();
            const fresh = loadDailyChallengesStore();
            dailyStoreRef.current = fresh;
            setDailyStore(fresh);
            setScreen('daily');
          }}
          onOpenAchievements={() => {
            soundEngine.unlock();
            setScreen('achievements');
          }}
          onOpenSettings={() => {
            soundEngine.unlock();
            setSettingsModalOpen(true);
          }}
        />
      )}

      {screen === 'levels' && (
        <LevelSelect
          progress={progress}
          leaderboards={leaderboards}
          customLevels={customLevels}
          onSelectLevel={(id) => handleStartSolo(id)}
          onSelectCustomLevel={handlePlayCustomLevelFromSelect}
          onOpenEditor={() => {
            soundEngine.unlock();
            setScreen('editor');
          }}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'editor' && (
        <LevelEditor
          savedLevels={customLevels}
          initialDraft={editorDraft}
          onSaveLevel={handleSaveCustomLevel}
          onDeleteLevel={handleDeleteCustomLevel}
          onTestLevel={handleTestCustomLevel}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'daily' && (
        <DailyChallengesView
          store={dailyStore}
          onClaimReward={handleClaimDailyReward}
          onToggleUseReserves={handleToggleUseReserves}
          onSelectSkin={handleSelectTankSkin}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'achievements' && (
        <AchievementsView
          store={achievements}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'lobby' && (
        <CoopLobby
          initialLevelId={progress.lastLevel}
          initialInviteCode={inviteRoomCode}
          onStartMatch={handleStartCoop}
          onBack={handleExitMenu}
        />
      )}

      {screen === 'playing' && (
        <GameView
          mode={activeMode}
          initialLevelId={activeLevelId}
          customLevel={activeCustomLevel}
          playerSkin={dailyStore.selectedSkin}
          initialLoadout={activeLoadout}
          roomCode={activeRoomCode}
          settings={settings}
          leaderboards={leaderboards}
          onSettingsChange={handleSettingsChange}
          onLevelComplete={handleLevelComplete}
          onStatEvent={handleStatEvent}
          onMatchEnd={handleMatchEnd}
          onReturnToEditor={
            returnToEditorAfterPlay ? handleReturnToEditor : undefined
          }
          onExitMenu={handleExitMenu}
        />
      )}

      <SettingsModal
        open={settingsModalOpen && screen !== 'playing'}
        settings={settings}
        onChange={handleSettingsChange}
        onClose={() => setSettingsModalOpen(false)}
      />
    </div>
  );
}