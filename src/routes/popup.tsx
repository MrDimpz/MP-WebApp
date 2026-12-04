import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Monitor, Play, Send, Smartphone, Trash2, X } from 'lucide-react';
import { CLOUD_HYDRATED_EVENT } from '@/lib/cloud-progress';
import { useUnifiedAuth } from '@/lib/unified-game-auth';
import { ChatSourcePanel } from '@/popup/components/ChatSourcePanel';
import { KeywordsPanel } from '@/popup/components/KeywordsPanel';
import { ObsExportPanel } from '@/popup/components/ObsExportPanel';
import { OverlayStage } from '@/popup/components/OverlayStage';
import { StylesPanel } from '@/popup/components/StylesPanel';
import { DEFAULT_OVERLAY_SETTINGS, DEFAULT_RULES, DESIGN_STYLES } from '@/popup/data/presets';
import {
  KEYPOP_CONFIG_UPDATED_EVENT,
  loadSavedKeypopConfig,
  saveKeypopConfig,
  type KeypopPersistedConfig,
} from '@/popup/lib/persistence';
import { playPopupSound } from '@/popup/lib/soundFx';
import {
  backendApi,
  connectOverlaySocket,
  isOverlayModeFromUrl,
  type ServerEvent,
} from '@/popup/lib/sync';
import type {
  ActivePopup,
  ChatConnectionConfig,
  ChatConnectionStatus,
  ChatMessage,
  DesignStyleId,
  KeywordRule,
  OverlaySettings,
} from '@/popup/types/overlay';

type ActiveTab = 'keywords' | 'styles' | 'chat' | 'setup';

const POPUP_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Anton&family=Bangers&family=Chakra+Petch:ital,wght@0,700;1,700&family=Permanent+Marker&family=Rubik+Spray+Paint&family=Syne:wght@700;800&display=swap';

const DEFAULT_CHAT_CONFIG: ChatConnectionConfig = {
  tiktokUsername: '',
  includeGifts: true,
  autoConnect: false,
};

export default function PopupPage() {
  const urlOverlayMode = isOverlayModeFromUrl();
  const { user: currentUser } = useUnifiedAuth();
  const currentUid = currentUser?.uid ?? null;

  const initialSavedRef = useRef<KeypopPersistedConfig | null>(
    urlOverlayMode ? null : loadSavedKeypopConfig(currentUid)
  );

  const [transparentMode, setTransparentMode] = useState<boolean>(urlOverlayMode);
  const [activeTab, setActiveTab] = useState<ActiveTab>('keywords');
  const [showSafeGuides, setShowSafeGuides] = useState<boolean>(
    () => initialSavedRef.current?.showSafeGuides ?? false
  );

  const [settings, setSettings] = useState<OverlaySettings>(
    () => initialSavedRef.current?.settings ?? DEFAULT_OVERLAY_SETTINGS
  );
  const [rules, setRules] = useState<KeywordRule[]>(
    () => initialSavedRef.current?.rules ?? DEFAULT_RULES
  );
  const [chatConfig, setChatConfig] = useState<ChatConnectionConfig>(
    () => initialSavedRef.current?.chat ?? DEFAULT_CHAT_CONFIG
  );
  const [chatStatus, setChatStatus] = useState<ChatConnectionStatus>('disconnected');
  const [statusDetail, setStatusDetail] = useState<string>('');
  const [viewerCount, setViewerCount] = useState<number>(0);
  const [signKeyConfigured, setSignKeyConfigured] = useState<boolean>(false);
  const [connectedOverlays, setConnectedOverlays] = useState<number>(1);
  const [configPath, setConfigPath] = useState<string>('config/popup-keywords.json');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [popups, setPopups] = useState<ActivePopup[]>([]);
  const [quickChatInput, setQuickChatInput] = useState<string>('');
  const [actionError, setActionError] = useState<string | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const rulesRef = useRef(rules);
  rulesRef.current = rules;
  const chatConfigRef = useRef(chatConfig);
  chatConfigRef.current = chatConfig;
  const showSafeGuidesRef = useRef(showSafeGuides);
  showSafeGuidesRef.current = showSafeGuides;
  const currentUidRef = useRef<string | null>(currentUid);
  currentUidRef.current = currentUid;
  const lastSavedAtRef = useRef<number>(initialSavedRef.current?.updatedAt ?? 0);
  const chatSaveTimerRef = useRef<number | null>(null);

  const persistSnapshot = useCallback(
    (
      overrides?: Partial<{
        settings: OverlaySettings;
        rules: KeywordRule[];
        chat: ChatConnectionConfig;
        showSafeGuides: boolean;
        updatedAt: number;
      }>,
      options?: { immediateCloud?: boolean; skipCloud?: boolean }
    ) => {
      if (urlOverlayMode) return null;
      const saved = saveKeypopConfig(
        currentUidRef.current,
        {
          settings: overrides?.settings ?? settingsRef.current,
          rules: overrides?.rules ?? rulesRef.current,
          chat: overrides?.chat ?? chatConfigRef.current,
          showSafeGuides: overrides?.showSafeGuides ?? showSafeGuidesRef.current,
          updatedAt: overrides?.updatedAt ?? Date.now(),
        },
        options
      );
      lastSavedAtRef.current = saved.updatedAt;
      return saved;
    },
    [urlOverlayMode]
  );

  // Clean up debounced chat-config timer on unmount
  useEffect(() => {
    return () => {
      if (chatSaveTimerRef.current !== null) {
        window.clearTimeout(chatSaveTimerRef.current);
      }
    };
  }, []);

  // Dynamically load Keypop kinetic display fonts only when /popup is visited
  useEffect(() => {
    if (document.getElementById('keypop-display-fonts')) return;
    const link = document.createElement('link');
    link.id = 'keypop-display-fonts';
    link.rel = 'stylesheet';
    link.href = POPUP_FONTS_HREF;
    document.head.appendChild(link);
  }, []);

  // Manage pure transparency and hide main site tiled background while on /popup
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    body.classList.add('popup-studio-active');
    if (transparentMode) {
      html.classList.add('overlay-transparent');
      body.classList.add('overlay-transparent');
    } else {
      html.classList.remove('overlay-transparent');
      body.classList.remove('overlay-transparent');
    }
    return () => {
      body.classList.remove('popup-studio-active');
      html.classList.remove('overlay-transparent');
      body.classList.remove('overlay-transparent');
    };
  }, [transparentMode]);

  useEffect(() => {
    if (!transparentMode || urlOverlayMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTransparentMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [transparentMode, urlOverlayMode]);

  // Restore cloud/local saved config whenever auth user changes or cloud finishes hydrating
  useEffect(() => {
    if (urlOverlayMode) return;
    const syncFromLocalOrCloud = () => {
      const saved = loadSavedKeypopConfig(currentUidRef.current);
      if (!saved) return;
      if (saved.updatedAt <= lastSavedAtRef.current) return;
      lastSavedAtRef.current = saved.updatedAt;
      setSettings(saved.settings);
      setRules(saved.rules);
      setChatConfig(saved.chat);
      setShowSafeGuides(saved.showSafeGuides);
      void backendApi
        .replaceFullConfig({
          settings: saved.settings,
          rules: saved.rules,
          chat: saved.chat,
          updatedAt: saved.updatedAt,
        })
        .catch(() => {
          // Backend may still be connecting; state:init will reconcile
        });
    };

    syncFromLocalOrCloud();
    window.addEventListener(CLOUD_HYDRATED_EVENT, syncFromLocalOrCloud);
    window.addEventListener(KEYPOP_CONFIG_UPDATED_EVENT, syncFromLocalOrCloud);
    return () => {
      window.removeEventListener(CLOUD_HYDRATED_EVENT, syncFromLocalOrCloud);
      window.removeEventListener(KEYPOP_CONFIG_UPDATED_EVENT, syncFromLocalOrCloud);
    };
  }, [currentUid, urlOverlayMode]);

  useEffect(() => {
    const handleEvent = (event: ServerEvent) => {
      switch (event.type) {
        case 'state:init': {
          setChatStatus(event.status);
          setStatusDetail(event.statusDetail);
          setViewerCount(event.viewerCount ?? 0);
          setMessages(event.messages);
          setSignKeyConfigured(event.signKeyConfigured);
          setConnectedOverlays(event.connectedOverlays);
          setConfigPath(event.configPath);

          if (urlOverlayMode) {
            setSettings(event.settings);
            setRules(event.rules);
            setChatConfig(event.chat);
            break;
          }

          const saved = loadSavedKeypopConfig(currentUidRef.current);
          const serverUpdatedAt = Number(event.updatedAt ?? 0);
          const serverLooksFreshEmpty =
            serverUpdatedAt === 0 &&
            event.rules.length === 0 &&
            !event.chat.tiktokUsername;
          const savedHasData = Boolean(
            saved &&
              (saved.updatedAt > 0 ||
                saved.rules.length > 0 ||
                Boolean(saved.chat.tiktokUsername))
          );

          if (
            saved &&
            savedHasData &&
            (saved.updatedAt > serverUpdatedAt || serverLooksFreshEmpty)
          ) {
            // Re-hydrate the backend (e.g. after a server restart wiped ephemeral disk)
            lastSavedAtRef.current = saved.updatedAt || Date.now();
            setSettings(saved.settings);
            setRules(saved.rules);
            setChatConfig(saved.chat);
            setShowSafeGuides(saved.showSafeGuides);
            void backendApi
              .replaceFullConfig({
                settings: saved.settings,
                rules: saved.rules,
                chat: saved.chat,
                updatedAt: lastSavedAtRef.current,
              })
              .catch(() => {
                // Keep local state even if backend restore fails transiently
              });
          } else {
            setSettings(event.settings);
            setRules(event.rules);
            setChatConfig(event.chat);
            if (
              serverUpdatedAt > 0 ||
              event.rules.length > 0 ||
              Boolean(event.chat.tiktokUsername)
            ) {
              persistSnapshot(
                {
                  settings: event.settings,
                  rules: event.rules,
                  chat: event.chat,
                  updatedAt: serverUpdatedAt || Date.now(),
                },
                { skipCloud: serverUpdatedAt <= lastSavedAtRef.current }
              );
            }
          }
          break;
        }
        case 'config:updated': {
          setSettings(event.settings);
          setRules(event.rules);
          setChatConfig(event.chat);
          if (!urlOverlayMode) {
            const incomingUpdatedAt = Number(event.updatedAt ?? 0);
            if (incomingUpdatedAt === 0 || incomingUpdatedAt > lastSavedAtRef.current) {
              persistSnapshot({
                settings: event.settings,
                rules: event.rules,
                chat: event.chat,
                updatedAt: incomingUpdatedAt || Date.now(),
              });
            }
          }
          break;
        }
        case 'chat:status':
          setChatStatus(event.status);
          setStatusDetail(event.statusDetail);
          if (typeof event.viewerCount === 'number') {
            setViewerCount(event.viewerCount);
          }
          break;
        case 'chat:message':
          setMessages((prev) => {
            if (prev.some((m) => m.id === event.message.id)) return prev;
            return [event.message, ...prev].slice(0, 80);
          });
          break;
        case 'popup:trigger':
          setPopups((prev) => {
            if (prev.some((p) => p.id === event.popup.id)) return prev;
            if (settingsRef.current.spawnZone === 'center-stage') {
              return [event.popup];
            }
            const maxVisible = settingsRef.current.maxOnScreen || 3;
            return [...prev, event.popup].slice(-maxVisible);
          });
          if (event.ruleId && typeof event.hitCount === 'number') {
            setRules((prev) =>
              prev.map((r) =>
                r.id === event.ruleId ? { ...r, hitCount: event.hitCount } : r
              )
            );
          }
          if (settingsRef.current.soundEnabled) {
            playPopupSound(event.popup.isCombo);
          }
          break;
        case 'popup:clear':
          setPopups([]);
          break;
        case 'clients:count':
          setConnectedOverlays(event.connectedOverlays);
          break;
      }
    };

    const socket = connectOverlaySocket(handleEvent);
    return () => socket.close();
  }, [persistSnapshot, urlOverlayMode]);

  useEffect(() => {
    if (popups.length === 0) return;
    const now = Date.now();
    const soonest = Math.min(...popups.map((p) => p.expiresAt));
    const waitMs = Math.max(40, soonest - now + 20);
    const timer = window.setTimeout(() => {
      const current = Date.now();
      setPopups((prev) => prev.filter((p) => p.expiresAt > current));
    }, waitMs);
    return () => window.clearTimeout(timer);
  }, [popups]);

  const handleSettingsChange = useCallback(
    async (patch: Partial<OverlaySettings>) => {
      setActionError(null);
      const nextSettings = { ...settingsRef.current, ...patch };
      settingsRef.current = nextSettings;
      setSettings(nextSettings);
      persistSnapshot({ settings: nextSettings });
      try {
        await backendApi.updateSettings(patch);
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Failed to update settings');
      }
    },
    [persistSnapshot]
  );

  const handlePreviewStyle = useCallback(async (style: DesignStyleId) => {
    const spec = DESIGN_STYLES.find((s) => s.id === style);
    try {
      await backendApi.triggerTestPopup({
        styleOverride: style,
        text: spec?.sampleWord ?? 'LIVE POP!',
        username: 'tiktok_viewer',
      });
    } catch {
      // Ignore
    }
  }, []);

  const handleStyleDropdownChange = async (nextStyle: DesignStyleId) => {
    const spec = DESIGN_STYLES.find((s) => s.id === nextStyle);
    await handleSettingsChange({
      style: nextStyle,
      animation: spec?.defaultAnimation ?? settings.animation,
    });
    await handlePreviewStyle(nextStyle);
  };

  const handleAddRule = async (rule: KeywordRule) => {
    setActionError(null);
    const optimisticRules = [rule, ...rulesRef.current.filter((r) => r.id !== rule.id)];
    rulesRef.current = optimisticRules;
    setRules(optimisticRules);
    persistSnapshot({ rules: optimisticRules }, { immediateCloud: true });
    try {
      const res = await backendApi.addRule(rule);
      const syncedRules = [
        res.rule,
        ...rulesRef.current.filter((r) => r.id !== rule.id && r.id !== res.rule.id),
      ];
      rulesRef.current = syncedRules;
      setRules(syncedRules);
      persistSnapshot({ rules: syncedRules }, { immediateCloud: true });
      await backendApi.triggerTestPopup({ ruleId: res.rule.id });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not save rule');
    }
  };

  const handleUpdateRule = async (rule: KeywordRule) => {
    setActionError(null);
    const optimisticRules = rulesRef.current.map((r) => (r.id === rule.id ? rule : r));
    rulesRef.current = optimisticRules;
    setRules(optimisticRules);
    persistSnapshot({ rules: optimisticRules }, { immediateCloud: true });
    try {
      const res = await backendApi.updateRule(rule.id, rule);
      const syncedRules = rulesRef.current.map((r) => (r.id === rule.id ? res.rule : r));
      rulesRef.current = syncedRules;
      setRules(syncedRules);
      persistSnapshot({ rules: syncedRules }, { immediateCloud: true });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update rule');
    }
  };

  const handleDeleteRule = async (id: string) => {
    setActionError(null);
    const optimisticRules = rulesRef.current.filter((r) => r.id !== id);
    rulesRef.current = optimisticRules;
    setRules(optimisticRules);
    persistSnapshot({ rules: optimisticRules }, { immediateCloud: true });
    try {
      await backendApi.deleteRule(id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete rule');
    }
  };

  const handleToggleRule = async (id: string) => {
    const target = rulesRef.current.find((r) => r.id === id);
    if (!target) return;
    await handleUpdateRule({ ...target, enabled: !target.enabled });
  };

  const handleTestRule = async (rule: KeywordRule) => {
    try {
      await backendApi.triggerTestPopup({ ruleId: rule.id });
    } catch {
      // Ignore
    }
  };

  const handleChatConfigChange = useCallback(
    (patch: Partial<ChatConnectionConfig>) => {
      const nextChat = { ...chatConfigRef.current, ...patch };
      chatConfigRef.current = nextChat;
      setChatConfig(nextChat);
      persistSnapshot({ chat: nextChat });

      if (chatSaveTimerRef.current !== null) {
        window.clearTimeout(chatSaveTimerRef.current);
      }
      chatSaveTimerRef.current = window.setTimeout(() => {
        chatSaveTimerRef.current = null;
        void backendApi.updateChatConfig(chatConfigRef.current).catch(() => {
          // Local & cloud save already completed
        });
      }, 320);
    },
    [persistSnapshot]
  );

  const handleToggleSafeGuides = () => {
    const next = !showSafeGuidesRef.current;
    showSafeGuidesRef.current = next;
    setShowSafeGuides(next);
    persistSnapshot({ showSafeGuides: next });
  };

  const handleConnectChat = async () => {
    setActionError(null);
    persistSnapshot({ chat: chatConfigRef.current }, { immediateCloud: true });
    try {
      await backendApi.connectChat(chatConfigRef.current);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to connect to TikTok LIVE');
    }
  };

  const handleDisconnectChat = async () => {
    setActionError(null);
    try {
      await backendApi.disconnectChat();
    } catch {
      // Ignore
    }
  };

  const handleSendTestMessage = async (
    username: string,
    text: string,
    source: 'test' | 'gift' = 'test'
  ) => {
    setActionError(null);
    try {
      await backendApi.injectChatMessage(username, text, source);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to send test message');
    }
  };

  const handleQuickChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = quickChatInput.trim();
    if (!text) return;
    setQuickChatInput('');
    await handleSendTestMessage('tiktok_fan', text, 'test');
  };

  const handleClearStage = async () => {
    setPopups([]);
    try {
      await backendApi.clearOverlay();
    } catch {
      // Ignore
    }
  };

  if (transparentMode) {
    return (
      <>
        <OverlayStage popups={popups} settings={settings} isPureOverlay />
        {!urlOverlayMode && (
          <button
            type="button"
            onClick={() => setTransparentMode(false)}
            className="fixed top-4 right-4 z-50 px-3 py-1.5 text-xs font-medium text-white bg-black/70 hover:bg-black/90 border border-white/20 rounded-md opacity-25 hover:opacity-100 transition-opacity flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            Exit Transparent Mode (Esc)
          </button>
        )}
      </>
    );
  }

  const enabledRules = rules.filter((r) => r.enabled).slice(0, 6);

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-zinc-100 flex flex-col relative z-10">
      <header
        data-mobile-header-keep="true"
        className="h-14 px-5 lg:px-8 border-b border-[#20232B] bg-[#0E1014] flex items-center justify-between gap-8 shrink-0"
      >
        <button
          type="button"
          onClick={() => setActiveTab('keywords')}
          className="text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          Keypop
        </button>

        <nav className="flex items-center gap-6 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'keywords', label: 'Keywords' },
              { id: 'styles', label: 'Design Styles' },
              { id: 'chat', label: 'TikTok LIVE' },
              { id: 'setup', label: 'LIVE Studio' },
            ] as const
          ).map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'border-[#FE2C55] text-white'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setTransparentMode(true)}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#FE2C55] hover:bg-[#E52249] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Transparent Mode
          </button>
        </div>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_440px] xl:grid-cols-[minmax(0,1fr)_470px] max-w-[1600px] w-full mx-auto">
        <section className="p-5 lg:p-7 flex flex-col gap-5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <h1 className="text-base font-semibold text-white whitespace-nowrap">
                Transparent Overlay Preview
              </h1>
              <span className="hidden sm:inline text-xs text-zinc-500 whitespace-nowrap">
                {chatStatus === 'connected'
                  ? statusDetail
                  : 'Alpha transparent · center screen'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-0.5 p-0.5 bg-[#151820] border border-[#282C37] rounded-md">
                <button
                  type="button"
                  onClick={() => handleSettingsChange({ orientation: 'portrait' })}
                  title="9:16 Vertical TikTok LIVE"
                  className={`px-2 py-1 text-xs font-medium rounded transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    settings.orientation === 'portrait'
                      ? 'bg-[#262B38] text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  9:16
                </button>
                <button
                  type="button"
                  onClick={() => handleSettingsChange({ orientation: 'landscape' })}
                  title="16:9 Landscape TikTok Gaming LIVE"
                  className={`px-2 py-1 text-xs font-medium rounded transition-colors flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    settings.orientation === 'landscape'
                      ? 'bg-[#262B38] text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  16:9
                </button>
              </div>

              <select
                value={settings.style}
                onChange={(e) => handleStyleDropdownChange(e.target.value as DesignStyleId)}
                aria-label="Select pop-up animation style"
                className="px-3 py-1.5 text-xs font-medium bg-[#151820] border border-[#282C37] focus:border-[#FE2C55] focus:outline-none rounded-md text-zinc-100"
              >
                {DESIGN_STYLES.map((style) => (
                  <option key={style.id} value={style.id}>
                    {style.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleToggleSafeGuides}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  showSafeGuides
                    ? 'border-[#FE2C55] bg-[#1E171A] text-white'
                    : 'border-[#282C37] bg-[#151820] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                HUD
              </button>

              <button
                type="button"
                onClick={handleClearStage}
                title="Clear active pop-ups"
                className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#282C37] bg-[#151820] text-zinc-400 hover:text-white transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>
          </div>

          {actionError && (
            <div className="px-3.5 py-2 text-xs text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-md flex items-center justify-between gap-3">
              <span>{actionError}</span>
              <button
                type="button"
                onClick={() => setActionError(null)}
                className="text-rose-200 hover:text-white cursor-pointer"
                aria-label="Dismiss error"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <OverlayStage
            popups={popups}
            settings={settings}
            showSafeGuides={showSafeGuides}
          />

          <div className="border border-[#20232B] bg-[#111318] rounded-md p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-200">
                Quick Center-Screen Triggers
              </span>
              <span className="text-xs text-zinc-500 tabular-nums">
                {rules.filter((r) => r.enabled).length} rules listening ·{' '}
                {DESIGN_STYLES.find((s) => s.id === settings.style)?.name ?? settings.style}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {enabledRules.length === 0 ? (
                <button
                  type="button"
                  onClick={() => handlePreviewStyle(settings.style)}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-200 hover:text-white bg-[#191C24] hover:bg-[#232733] border border-[#282D3A] rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3 h-3 text-[#FE2C55]" />
                  <span>Preview Active Style</span>
                </button>
              ) : (
                enabledRules.map((rule) => (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => handleTestRule(rule)}
                    className="px-3 py-1.5 text-xs font-medium text-zinc-200 hover:text-white bg-[#191C24] hover:bg-[#232733] border border-[#282D3A] rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-3 h-3 text-[#FE2C55]" />
                    <span>{rule.displayText}</span>
                  </button>
                ))
              )}
            </div>

            <form
              onSubmit={handleQuickChatSubmit}
              className="pt-3 border-t border-[#1D2028] flex items-center gap-2"
            >
              <input
                type="text"
                value={quickChatInput}
                onChange={(e) => setQuickChatInput(e.target.value)}
                aria-label="Test TikTok comment against backend keyword filter"
                placeholder="Type a TikTok comment to test your added keywords..."
                className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#16181F] border border-[#282C37] focus:border-[#FE2C55] focus:outline-none rounded-md text-white placeholder:text-zinc-500"
              />
              <button
                type="submit"
                className="px-3.5 py-2 text-xs font-semibold text-white bg-[#232733] hover:bg-[#2E3444] border border-[#343A4B] rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Test Chat
              </button>
            </form>
          </div>
        </section>

        <aside className="border-t lg:border-t-0 lg:border-l border-[#20232B] bg-[#111318] flex flex-col lg:h-[calc(100vh-3.5rem)]">
          {activeTab === 'keywords' && (
            <KeywordsPanel
              rules={rules}
              configPath={configPath}
              onAddRule={handleAddRule}
              onUpdateRule={handleUpdateRule}
              onDeleteRule={handleDeleteRule}
              onToggleRule={handleToggleRule}
              onTestRule={handleTestRule}
            />
          )}
          {activeTab === 'styles' && (
            <StylesPanel
              settings={settings}
              onChange={handleSettingsChange}
              onPreviewStyle={handlePreviewStyle}
            />
          )}
          {activeTab === 'chat' && (
            <ChatSourcePanel
              config={chatConfig}
              status={chatStatus}
              statusDetail={statusDetail}
              viewerCount={viewerCount}
              signKeyConfigured={signKeyConfigured}
              messages={messages}
              onConfigChange={handleChatConfigChange}
              onConnect={handleConnectChat}
              onDisconnect={handleDisconnectChat}
              onSendTestMessage={handleSendTestMessage}
            />
          )}
          {activeTab === 'setup' && (
            <ObsExportPanel
              connectedOverlays={connectedOverlays}
              configPath={configPath}
              rulesCount={rules.length}
              orientation={settings.orientation}
              onEnterTransparentOverlay={() => setTransparentMode(true)}
            />
          )}
        </aside>
      </main>
    </div>
  );
}
