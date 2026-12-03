import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Link2,
  Play,
  RefreshCw,
  Send,
  Users,
} from 'lucide-react';
import { LEVEL_CONFIGS } from '../game/maps';
import {
  NetworkConnectionState,
  networkManager,
  normalizeRoomCode,
} from '../game/network';

interface CoopLobbyProps {
  initialLevelId: number;
  initialInviteCode?: string;
  onStartMatch: (mode: 'coop_host' | 'coop_client', levelId: number, roomCode: string) => void;
  onBack: () => void;
}

const copyTextWithFallback = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback for restricted iframe clipboard permissions
  }
  try {
    const input = document.createElement('input');
    input.value = text;
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.appendChild(input);
    input.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(input);
    return ok;
  } catch {
    return false;
  }
};

export const CoopLobby: React.FC<CoopLobbyProps> = ({
  initialLevelId,
  initialInviteCode,
  onStartMatch,
  onBack,
}) => {
  const [tab, setTab] = useState<'host' | 'join'>(initialInviteCode ? 'join' : 'host');
  const [roomCode, setRoomCode] = useState('');
  const [joinCode, setJoinCode] = useState(
    initialInviteCode ? normalizeRoomCode(initialInviteCode) : ''
  );
  const [selectedLevel, setSelectedLevel] = useState(initialLevelId);
  const [connState, setConnState] = useState<NetworkConnectionState>('idle');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const autoJoinedRef = useRef(false);

  const inviteUrl = roomCode
    ? `${window.location.origin}${window.location.pathname}?room=${roomCode}`
    : '';

  useEffect(() => {
    networkManager.setCallbacks({
      onStateChange: (state, msg) => {
        setConnState(state);
        if (state === 'error') {
          setErrorMessage(msg ?? 'Ошибка подключения.');
        } else {
          setErrorMessage('');
          setStatusMessage(msg ?? '');
        }
      },
      onPacket: (packet) => {
        if (packet.type === 'start_match') {
          onStartMatch('coop_client', packet.levelId, networkManager.getRoomCode());
        }
      },
      onPeerConnected: () => {
        setErrorMessage('');
      },
    });
  }, [onStartMatch]);

  // Auto-join if opened via ?room=XXXX invite link
  useEffect(() => {
    if (!initialInviteCode || autoJoinedRef.current) return;
    const clean = normalizeRoomCode(initialInviteCode);
    if (clean.length !== 4) return;

    autoJoinedRef.current = true;
    setTab('join');
    setJoinCode(clean);
    setErrorMessage('');

    networkManager
      .joinRoom(clean)
      .then(() => {
        setRoomCode(clean);
        setStatusMessage('Подключено к хосту. Ожидание запуска боя...');
      })
      .catch((err) => {
        setErrorMessage(err instanceof Error ? err.message : 'Ошибка подключения.');
      });
  }, [initialInviteCode]);

  const handleCreateRoom = async () => {
    setErrorMessage('');
    setCopiedCode(false);
    setCopiedLink(false);
    try {
      const code = await networkManager.createRoom();
      setRoomCode(code);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Не удалось создать комнату.');
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const clean = normalizeRoomCode(joinCode);
    if (clean.length !== 4) {
      setErrorMessage('Введите 4-символьный код комнаты (например, A7K2).');
      return;
    }
    try {
      await networkManager.joinRoom(clean);
      setRoomCode(clean);
      setStatusMessage('Подключено к хосту. Ожидание запуска боя...');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Ошибка подключения.');
    }
  };

  const handleCopyCode = async () => {
    if (!roomCode) return;
    if (await copyTextWithFallback(roomCode)) {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleCopyInviteLink = async () => {
    if (!inviteUrl) return;
    if (await copyTextWithFallback(inviteUrl)) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleShareTelegram = () => {
    if (!inviteUrl) return;
    const text = `⚡ Заходи в Battle City: Reborn (кооп)! Комната ${roomCode} — нажми на ссылку, подключишься автоматически:`;
    const tgUrl = `https://t.me/share/url?url=${encodeURIComponent(inviteUrl)}&text=${encodeURIComponent(text)}`;
    window.open(tgUrl, '_blank', 'noopener,noreferrer');
  };

  const handleLaunchCoop = () => {
    if (!networkManager.isConnected()) return;
    networkManager.sendStartMatch(selectedLevel);
    onStartMatch('coop_host', selectedLevel, roomCode);
  };

  const handleBack = () => {
    networkManager.destroy();
    onBack();
  };

  return (
    <div className="flex h-full w-full flex-col bg-[#0B1018]">
      <header className="flex shrink-0 items-center justify-between border-b border-slate-800 bg-[#0F1623] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900 px-3 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Меню</span>
          </button>
          <div>
            <h1 className="font-display text-xl font-bold tracking-wide text-slate-100">
              Онлайн-кооператив (2 игрока)
            </h1>
            <div className="text-xs text-slate-400">
              Прямое P2P-соединение WebRTC · Игрок 1 (Хост) и Игрок 2
            </div>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center overflow-y-auto p-4 sm:p-6">
        <div className="w-full max-w-lg rounded-xl border border-slate-800 bg-[#121926] p-5 sm:p-6">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => {
                if (connState !== 'idle') networkManager.destroy();
                setConnState('idle');
                setRoomCode('');
                setErrorMessage('');
                setTab('host');
              }}
              className={`rounded-md px-3 py-2.5 text-sm font-semibold transition-colors ${
                tab === 'host'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Создать комнату
            </button>
            <button
              type="button"
              onClick={() => {
                if (connState !== 'idle') networkManager.destroy();
                setConnState('idle');
                setRoomCode('');
                setErrorMessage('');
                setTab('join');
              }}
              className={`rounded-md px-3 py-2.5 text-sm font-semibold transition-colors ${
                tab === 'join'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              Присоединиться
            </button>
          </div>

          {tab === 'host' ? (
            <div className="mt-6 space-y-5">
              {!roomCode ? (
                <div className="space-y-4">
                  <p className="text-sm leading-relaxed text-slate-300">
                    Вы играете за <strong className="text-cyan-400">Игрока 1 (Синий танк)</strong>.
                    Создайте комнату и передайте код или ссылку-приглашение напарнику.
                  </p>
                  <button
                    type="button"
                    onClick={handleCreateRoom}
                    disabled={connState === 'creating'}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3.5 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-50"
                  >
                    <Users className="h-4 w-4" />
                    <span>
                      {connState === 'creating'
                        ? 'Создание комнаты...'
                        : 'Создать комнату'}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-4 text-center">
                    <div className="text-xs font-medium text-slate-400">
                      Код комнаты для Игрока 2
                    </div>
                    <div className="mt-2 flex items-center justify-center gap-3">
                      <span className="font-mono-num text-4xl font-bold tracking-[0.22em] text-cyan-300">
                        {roomCode}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        className="flex h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="h-4 w-4 text-emerald-400" />
                            <span>Скопировано</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" />
                            <span>Код</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyInviteLink}
                        className="flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-300 transition-colors hover:bg-emerald-500/25"
                      >
                        {copiedLink ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Link2 className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedLink ? 'Ссылка скопирована!' : 'Скопировать ссылку'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleShareTelegram}
                        className="flex h-9 items-center gap-1.5 rounded-lg bg-sky-500 px-3 text-xs font-bold text-slate-950 transition-colors hover:bg-sky-400"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Пригласить в Telegram</span>
                      </button>
                    </div>

                    <div className="mt-3 text-xs font-medium text-slate-300">
                      {connState === 'connected' ? (
                        <span className="text-emerald-400">
                          Игрок 2 подключен и готов к бою
                        </span>
                      ) : (
                        <span className="text-amber-300">
                          {statusMessage || 'Ожидание подключения Игрока 2...'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Level selector for host */}
                  <div className="space-y-1.5">
                    <label
                      htmlFor="coop-level"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      Стартовый уровень
                    </label>
                    <select
                      id="coop-level"
                      value={selectedLevel}
                      onChange={(e) => setSelectedLevel(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      {LEVEL_CONFIGS.map((lvl) => (
                        <option key={lvl.id} value={lvl.id}>
                          Уровень {lvl.id} — {lvl.name} ({lvl.enemyCount} врагов)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={handleCreateRoom}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-3 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                      title="Сгенерировать новый код"
                    >
                      <RefreshCw className="h-4 w-4" />
                      <span>Новый код</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLaunchCoop}
                      disabled={connState !== 'connected'}
                      className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-cyan-500 px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Начать кооператив</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleJoinRoom} className="mt-6 space-y-5">
              <p className="text-sm leading-relaxed text-slate-300">
                Вы играете за <strong className="text-amber-400">Игрока 2 (Золотой танк)</strong>.
                Введите 4-символьный код, который создал Игрок 1.
              </p>

              <div className="space-y-1.5">
                <label
                  htmlFor="join-code-input"
                  className="block text-xs font-semibold text-slate-300"
                >
                  Код комнаты
                </label>
                <input
                  id="join-code-input"
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  maxLength={4}
                  placeholder="A7K2"
                  value={joinCode}
                  onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                  className="font-mono-num w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-center text-3xl font-bold tracking-[0.25em] text-amber-300 placeholder:text-slate-700 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {connState === 'connected' ? (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-center text-sm font-medium text-emerald-300">
                  Подключено к комнате {roomCode}. Ожидание запуска боя хостом...
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={connState === 'connecting' || joinCode.length < 4}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                >
                  <span>
                    {connState === 'connecting'
                      ? 'Подключение...'
                      : 'Подключиться к комнате'}
                  </span>
                </button>
              )}
            </form>
          )}

          {errorMessage && (
            <div className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300">
              {errorMessage}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};