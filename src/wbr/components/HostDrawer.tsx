import { FormEvent, useState } from 'react';
import {
  Ban,
  BookOpen,
  Bot,
  Check,
  Coins,
  Copy,
  Flag,
  MessageSquare,
  Plug,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Unplug,
  UserPlus,
  X,
} from 'lucide-react';
import { COSMETIC_CATALOG } from '../data/cosmetics';
import { CATEGORY_LABELS } from '../data/dictionary';
import { ALL_PROMPT_RULES, DEFAULT_CUSTOM_RULES, getMatchingWordsForRule } from '../engine/prompts';
import {
  CosmeticCategory,
  CosmeticItem,
  CustomGameRules,
  GameMode,
  GamePhase,
  GlobalWordCategory,
  IncomingChatLog,
  PlayerLoadout,
  PromptCategoryGroup,
  PromptRule,
  WsConnectionState,
} from '../types/game';
import { HostDrawerTab } from './BottomDock';
import { CosmeticIcon, LoadoutPreviewHeader } from './CosmeticPreview';
import { RuleGuideCards } from './RuleGuideContent';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const RULE_GROUP_LABELS: Record<PromptCategoryGroup, string> = {
  SUBSTRING: 'Contains Letter Pair / Trio',
  AFFIX: 'Starts / Ends With',
  LENGTH: 'Exact / Range / Min / Max Length',
  FORBIDDEN: 'Forbidden Letters',
  VOWELS: 'Vowel Rules',
  CONSONANTS: 'Consonant Blends & Patterns',
  STRUCTURE: 'Word Structure & Letter Positions',
  LETTER_COMBO: 'Multi-Letter Combos & Order',
  RARE_LETTERS: 'Rare & High-Value Letters',
  SPECIAL: 'Special Patterns & Twists',
  COMPOUND: 'Combo Rules (2-in-1)',
};

interface HostDrawerProps {
  open: boolean;
  activeTab: HostDrawerTab;
  onChangeTab: (tab: HostDrawerTab) => void;
  onClose: () => void;

  // Test Chat & Bot Simulator
  phase: GamePhase;
  currentRule: PromptRule | null;
  testUsername: string;
  onChangeTestUsername: (name: string) => void;
  onSendManualChat: (username: string, comment: string) => void;
  simEnabled: boolean;
  onToggleSim: (enabled: boolean) => void;
  botCount: number;
  onChangeBotCount: (count: number) => void;
  onSpawnBotsNow: (count: number) => void;
  chatLogs: IncomingChatLog[];

  // Avatar Store
  coins: number;
  onSyncEarnedCoins?: () => Promise<number>;
  syncingCoins?: boolean;
  onGrantBonusCoins: () => void;
  unlockedCosmetics: Set<string>;
  playerLoadout: PlayerLoadout;
  botCosmeticsEnabled: boolean;
  onToggleBotCosmetics: (enabled: boolean) => void;
  onBuyOrEquipCosmetic: (item: CosmeticItem) => void;

  // Custom Rules
  customRules: CustomGameRules;
  onUpdateCustomRules: (next: CustomGameRules) => void;
  onChangeGameMode: (mode: GameMode) => void;

  // Built-in Site TikTok LIVE Server Connection
  liveHandle: string;
  onChangeLiveHandle: (handle: string) => void;
  isLiveConnected: boolean;
  isLiveConnecting: boolean;
  liveError: string | null;
  liveSessionId: string;
  onConnectLive: () => void;
  onDisconnectLive: () => void;
  onForceReconnectLive: () => void;

  // TikTok WebSocket Bridge
  wsUrl: string;
  onChangeWsUrl: (url: string) => void;
  wsState: WsConnectionState;
  wsError: string | null;
  wsMessageCount: number;
  onConnectWs: () => void;
  onDisconnectWs: () => void;
}

export function HostDrawer({
  open,
  activeTab,
  onChangeTab,
  onClose,
  phase,
  currentRule,
  testUsername,
  onChangeTestUsername,
  onSendManualChat,
  simEnabled,
  onToggleSim,
  botCount,
  onChangeBotCount,
  onSpawnBotsNow,
  chatLogs,
  coins,
  onSyncEarnedCoins,
  syncingCoins = false,
  onGrantBonusCoins,
  unlockedCosmetics,
  playerLoadout,
  botCosmeticsEnabled,
  onToggleBotCosmetics,
  onBuyOrEquipCosmetic,
  customRules,
  onUpdateCustomRules,
  onChangeGameMode,
  liveHandle,
  onChangeLiveHandle,
  isLiveConnected,
  isLiveConnecting,
  liveError,
  liveSessionId,
  onConnectLive,
  onDisconnectLive,
  onForceReconnectLive,
  wsUrl,
  onChangeWsUrl,
  wsState,
  wsError,
  wsMessageCount,
  onConnectWs,
  onDisconnectWs,
}: HostDrawerProps) {
  const [commentInput, setCommentInput] = useState('');
  const [storeCategory, setStoreCategory] = useState<CosmeticCategory>('hat');
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  if (!open) return null;

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanedUser = testUsername.trim().replace(/^@/, '') || 'streamer_test';
    const cleanedComment = commentInput.trim();
    if (!cleanedComment) return;
    onSendManualChat(cleanedUser, cleanedComment);
    setCommentInput('');
  };

  const handleQuickValidWord = () => {
    const cleanedUser = testUsername.trim().replace(/^@/, '') || 'streamer_test';
    if (phase === 'LOBBY') {
      onSendManualChat(cleanedUser, 'JOIN');
      return;
    }
    if (currentRule) {
      const sampleWords = getMatchingWordsForRule(currentRule, customRules, 30);
      if (sampleWords.length > 0) {
        const pick = sampleWords[Math.floor(Math.random() * sampleWords.length)];
        onSendManualChat(cleanedUser, pick);
      }
    }
  };

  const toggleBannedLetter = (letter: string) => {
    const exists = customRules.bannedLetters.includes(letter);
    const next = exists
      ? customRules.bannedLetters.filter((l) => l !== letter)
      : [...customRules.bannedLetters, letter].sort();
    onUpdateCustomRules({ ...customRules, bannedLetters: next });
  };

  const toggleRuleGroup = (group: PromptCategoryGroup) => {
    const currentlyEnabled = customRules.enabledRuleGroups[group] !== false;
    const nextGroups = {
      ...customRules.enabledRuleGroups,
      [group]: !currentlyEnabled,
    };
    // Ensure at least one rule group remains enabled
    const activeCount = (Object.keys(RULE_GROUP_LABELS) as PromptCategoryGroup[]).filter(
      (g) => nextGroups[g] !== false
    ).length;
    if (activeCount === 0) return;
    onUpdateCustomRules({ ...customRules, enabledRuleGroups: nextGroups });
  };

  const filteredCosmetics = COSMETIC_CATALOG.filter((c) => c.category === storeCategory);

  const isEquipped = (item: CosmeticItem) => {
    if (item.category === 'hat') return playerLoadout.hat === item.id;
    if (item.category === 'trail') return playerLoadout.trail === item.id;
    if (item.category === 'elimEffect') return playerLoadout.elimEffect === item.id;
    return (playerLoadout.tombstone || 'classic_stone') === item.id;
  };

  const hookSnippet = `window.onTikTokChatMessage({ nickname: "Luna Plays", avatarUrl: "", comment: "QUARTZ" });`;

  const handleCopySnippet = () => {
    navigator.clipboard?.writeText(hookSnippet).catch(() => {});
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 1800);
  };

  const tabs: Array<{ id: HostDrawerTab; label: string; icon: typeof MessageSquare }> = [
    { id: 'chat', label: 'Chat & Sim', icon: MessageSquare },
    { id: 'store', label: 'Avatar Store', icon: ShoppingBag },
    { id: 'rules', label: 'Game Rules', icon: SlidersHorizontal },
    { id: 'bridge', label: 'TikTok Live', icon: Plug },
  ];

  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end bg-black/60 backdrop-blur-[2px]">
      {/* Click backdrop to close */}
      <div className="flex-1" onClick={onClose} />

      {/* Slide-up panel occupying lower 68% of the 9:16 frame */}
      <div className="h-[68%] w-full bg-[#1A052B] border-t-2 border-[#F6C915]/50 rounded-t-2xl flex flex-col overflow-hidden shadow-[0_-16px_48px_rgba(0,0,0,0.85)]">
        {/* Drawer Header + Segmented Tabs */}
        <div className="px-3 pt-2.5 pb-2 border-b border-white/10 bg-[#140421] shrink-0">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="font-display font-black text-lg tracking-wide uppercase text-white">
                HOST STUDIO
              </span>
              <span className="text-[11px] font-mono font-bold text-[#F6C915] tabular-nums">
                · {coins} COINS
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Host Drawer"
              className="w-7 h-7 rounded-lg bg-[#2E0B4A] hover:bg-[#421268] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#24073A]">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeTab(tab.id)}
                  className={`py-1.5 px-1 rounded-md text-[10.5px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#F6C915] text-[#180424]'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Drawer Scrollable Content */}
        <div className="flex-1 overflow-y-auto wbr-thin-scroll p-3 space-y-3">
          {/* ==================== TAB 1: CHAT & SIMULATOR ==================== */}
          {activeTab === 'chat' && (
            <>
              {/* Manual Test Chat Input */}
              <div className="rounded-xl bg-[#26083B] border border-white/10 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                    Manual Test Chat Input
                  </h3>
                  <button
                    type="button"
                    onClick={handleQuickValidWord}
                    className="text-[11px] font-bold text-[#F6C915] hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{phase === 'LOBBY' ? 'Quick Join' : 'Auto-Submit Word'}</span>
                  </button>
                </div>

                <form onSubmit={handleChatSubmit} className="space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={testUsername}
                      onChange={(e) => onChangeTestUsername(e.target.value)}
                      placeholder="Nickname"
                      aria-label="Test nickname"
                      className="w-[38%] h-9 px-2.5 rounded-lg bg-[#140421] border border-white/12 text-xs font-semibold text-white placeholder-slate-500 focus:outline-none focus:border-[#F6C915]"
                    />
                    <input
                      type="text"
                      value={commentInput}
                      onChange={(e) => setCommentInput(e.target.value)}
                      placeholder={
                        phase === 'LOBBY'
                          ? 'Type JOIN or any word...'
                          : 'Type a word matching the rule...'
                      }
                      aria-label="Chat message"
                      className="flex-1 h-9 px-2.5 rounded-lg bg-[#140421] border border-white/12 text-xs font-semibold text-white placeholder-slate-500 focus:outline-none focus:border-[#F6C915]"
                    />
                    <button
                      type="submit"
                      className="h-9 px-3 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#180424] font-extrabold text-xs flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
                <p className="text-[10.5px] text-slate-400">
                  Your equipped Avatar Store cosmetics automatically appear on <strong className="text-slate-200">{testUsername.replace(/^@/, '') || 'You Live'}</strong>.
                </p>
              </div>

              {/* Bot Simulator Controls */}
              <div className="rounded-xl bg-[#26083B] border border-white/10 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Bot className="w-4 h-4 text-[#F6C915] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate">
                        Simulate Live TikTok Chat ({botCount} Bots)
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        Bots join organically &amp; type staggered dictionary words
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={simEnabled}
                    onClick={() => onToggleSim(!simEnabled)}
                    className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                      simEnabled ? 'bg-[#F6C915]' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-[#180424] transition-transform ${
                        simEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <label className="text-[11px] font-bold text-slate-300 shrink-0">
                    Bot Pool: <span className="font-mono text-[#F6C915] tabular-nums">{botCount}</span>
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={60}
                    step={5}
                    value={botCount}
                    onChange={(e) => onChangeBotCount(Number(e.target.value))}
                    className="flex-1 accent-[#F6C915] cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => onSpawnBotsNow(10)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#380E59] hover:bg-[#273558] text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#F6C915]" />
                    <span>+10 Bots</span>
                  </button>
                </div>
              </div>

              {/* Recent Processed Chat Feed */}
              <div className="rounded-xl bg-[#26083B] border border-white/10 p-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                  Live Chat Ingestion Feed
                </div>
                {chatLogs.length === 0 ? (
                  <p className="text-xs text-slate-500">No chat events processed yet.</p>
                ) : (
                  <div className="space-y-1.5 max-h-[140px] overflow-y-auto wbr-thin-scroll">
                    {chatLogs.slice(0, 12).map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between gap-2 text-[11px] border-b border-white/5 pb-1 last:border-0"
                      >
                        <div className="truncate min-w-0">
                          <span className="font-bold text-slate-200">{log.username.replace(/^@/, '')}</span>{' '}
                          <span className="font-mono text-slate-400">{log.comment}</span>
                        </div>
                        <span
                          className={`font-mono text-[10px] font-extrabold shrink-0 ${
                            log.result === 'SAFE'
                              ? 'text-[#F6C915]'
                              : log.result === 'JOINED'
                                ? 'text-[#38BDF8]'
                                : log.result === 'TAKEN'
                                  ? 'text-[#F6C915]'
                                  : log.result === 'INVALID' || log.result === 'BANNED'
                                    ? 'text-[#FF2A6D]'
                                    : 'text-slate-500'
                          }`}
                        >
                          {log.result}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* ==================== TAB 2: THEMED AVATAR STORE ==================== */}
          {activeTab === 'store' && (
            <>
              {/* Coin Balance & Equipped Preview */}
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-mono font-extrabold text-[#F6C915] tabular-nums">
                    <Coins className="w-4 h-4" />
                    <span>{coins.toLocaleString()} FUSE COINS</span>
                  </div>
                  <div className="text-[10.5px] text-purple-200/80 mt-0.5">
                    +25 Coins per safe word · +150 Coins per win (synced to linked @handle)
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {onSyncEarnedCoins && (
                    <button
                      type="button"
                      disabled={syncingCoins}
                      onClick={() => void onSyncEarnedCoins()}
                      className="px-2 py-1 rounded-lg bg-emerald-400/15 hover:bg-emerald-400/25 text-emerald-300 border border-emerald-400/35 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                      title="Claim Fuse Coins earned from Short Fuse LIVE chat"
                    >
                      <RefreshCw className={`w-3 h-3 ${syncingCoins ? 'animate-spin' : ''}`} />
                      <span>Sync</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onGrantBonusCoins}
                    className="px-2.5 py-1 rounded-lg bg-[#F6C915]/15 hover:bg-[#F6C915]/25 text-[#F6C915] border border-[#F6C915]/35 text-[11px] font-bold cursor-pointer"
                  >
                    +250 Demo
                  </button>
                </div>
              </div>

              <LoadoutPreviewHeader username={testUsername || 'streamer_test'} loadout={playerLoadout} />

              {/* Bot Cosmetics Toggle */}
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#26083B] border border-white/8">
                <span className="text-[11px] font-bold text-slate-300">
                  Show random store cosmetics on arena bots
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={botCosmeticsEnabled}
                  onClick={() => onToggleBotCosmetics(!botCosmeticsEnabled)}
                  className={`w-10 h-5.5 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                    botCosmeticsEnabled ? 'bg-[#F6C915]' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`block w-4.5 h-4.5 rounded-full bg-[#180424] transition-transform ${
                      botCosmeticsEnabled ? 'translate-x-4.5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Category Filter Tabs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-lg bg-[#24073A]">
                {(
                  [
                    { id: 'hat', label: 'Hats' },
                    { id: 'trail', label: 'Trails' },
                    { id: 'elimEffect', label: 'KO Effects' },
                    { id: 'tombstone', label: 'Tombstones' },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setStoreCategory(cat.id)}
                    className={`py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      storeCategory === cat.id
                        ? 'bg-[#F6C915] text-[#180424]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Cosmetic Catalog Grid */}
              <div className="grid grid-cols-2 gap-2">
                {filteredCosmetics.map((item) => {
                  const key = `${item.category}:${item.id}`;
                  const owned = item.price === 0 || unlockedCosmetics.has(key);
                  const equipped = isEquipped(item);
                  const canAfford = coins >= item.price;

                  return (
                    <div
                      key={key}
                      className={`rounded-xl p-2.5 border flex flex-col justify-between gap-2 transition-colors ${
                        equipped
                          ? 'bg-[#122531] border-[#F6C915]'
                          : 'bg-[#26083B] border-white/10'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <CosmeticIcon item={item} />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-extrabold text-white leading-tight truncate">
                            {item.name}
                          </div>
                          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                            <span
                              className="text-[9.5px] font-bold uppercase tracking-wider"
                              style={{ color: item.accentColor }}
                            >
                              {item.rarity}
                            </span>
                            {item.animated && (
                              <span className="text-[9px] font-extrabold uppercase tracking-wider text-cyan-300">
                                ✦ Animated
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <p className="text-[10.5px] text-slate-400 leading-snug">
                        {item.description}
                      </p>

                      <button
                        type="button"
                        disabled={!owned && !canAfford}
                        onClick={() => onBuyOrEquipCosmetic(item)}
                        className={`w-full py-1.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                          equipped
                            ? 'bg-[#F6C915] text-[#180424]'
                            : owned
                              ? 'bg-[#1F2C4A] hover:bg-[#2A3B63] text-white'
                              : canAfford
                                ? 'bg-[#F6C915] hover:bg-[#FFE08A] text-[#180424]'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {equipped ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Equipped</span>
                          </>
                        ) : owned ? (
                          <span>Equip</span>
                        ) : (
                          <>
                            <Coins className="w-3 h-3" />
                            <span>Unlock · {item.price}</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* ==================== TAB 3: CUSTOMIZABLE GAME RULES ==================== */}
          {activeTab === 'rules' && (
            <>
              {/* Game Mode Selector (Fight Arena vs Vertical Climb Race) */}
              <div className="rounded-xl bg-[#26083B] border border-[#F6C915]/35 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                      Game Mode
                    </h3>
                    <p className="text-[10.5px] text-slate-400">
                      Switch between Fight Arena and Vertical Climb Race
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onChangeGameMode('BATTLE')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col gap-1 ${
                      customRules.gameMode === 'BATTLE'
                        ? 'bg-[#F6C915]/15 border-[#F6C915] text-white'
                        : 'bg-[#140421] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase">
                      <Swords className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
                      <span>Fight Arena</span>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-snug">
                      Classic battle clash — submit a valid word or get knocked out.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onChangeGameMode('RACE')}
                    className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col gap-1 ${
                      customRules.gameMode === 'RACE'
                        ? 'bg-[#F6C915]/15 border-[#F6C915] text-white'
                        : 'bg-[#140421] border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase">
                      <Flag className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
                      <span>Climb Race</span>
                    </div>
                    <p className="text-[10px] text-slate-400 leading-snug">
                      No fighting — climb upwards with longer words; rear players drop each round.
                    </p>
                  </button>
                </div>

                {customRules.gameMode === 'RACE' && (
                  <div className="space-y-1 pt-1 border-t border-white/8">
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-slate-300">Rear Eliminated Per Round</span>
                      <span className="font-mono text-[#FF5C8D] tabular-nums">
                        {customRules.raceElimPercent}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={55}
                      step={5}
                      value={customRules.raceElimPercent}
                      onChange={(e) =>
                        onUpdateCustomRules({
                          ...customRules,
                          raceElimPercent: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#FF2A6D] cursor-pointer"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                    Match Timing &amp; Capacity
                  </h3>
                  <p className="text-[10.5px] text-slate-400">
                    Applies live to upcoming waves &amp; lobbies
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCustomRules({
                      ...DEFAULT_CUSTOM_RULES,
                      gameMode: customRules.gameMode,
                    })
                  }
                  className="px-2.5 py-1 rounded-lg bg-[#1B243B] hover:bg-[#263354] text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Numeric Sliders */}
              <div className="rounded-xl bg-[#26083B] border border-white/10 p-3 space-y-3">
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-slate-300">Base Wave Duration</span>
                    <span className="font-mono text-[#F6C915] tabular-nums">
                      {customRules.baseWaveDurationSec}s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={90}
                    step={1}
                    value={customRules.baseWaveDurationSec}
                    onChange={(e) =>
                      onUpdateCustomRules({
                        ...customRules,
                        baseWaveDurationSec: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#F6C915] cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-slate-300">Min Wave Timer</span>
                      <span className="font-mono text-[#F6C915] tabular-nums">
                        {customRules.minWaveDurationSec}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={30}
                      step={1}
                      value={customRules.minWaveDurationSec}
                      onChange={(e) =>
                        onUpdateCustomRules({
                          ...customRules,
                          minWaveDurationSec: Math.min(
                            Number(e.target.value),
                            customRules.baseWaveDurationSec
                          ),
                        })
                      }
                      className="w-full accent-[#F6C915] cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-bold">
                      <span className="text-slate-300">Lobby Timer</span>
                      <span className="font-mono text-[#38BDF8] tabular-nums">
                        {customRules.lobbyDurationSec}s
                      </span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={90}
                      step={1}
                      value={customRules.lobbyDurationSec}
                      onChange={(e) =>
                        onUpdateCustomRules({
                          ...customRules,
                          lobbyDurationSec: Number(e.target.value),
                        })
                      }
                      className="w-full accent-[#38BDF8] cursor-pointer"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-slate-300">Maximum Player Count</span>
                    <span className="font-mono text-white tabular-nums">
                      {customRules.maxPlayers} players
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={customRules.maxPlayers}
                    onChange={(e) =>
                      onUpdateCustomRules({
                        ...customRules,
                        maxPlayers: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#F6C915] cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-white/8">
                  <span className="text-[11px] font-bold text-slate-300">
                    Allow Late Join During Wave 1
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={customRules.allowWave1LateJoin}
                    onClick={() =>
                      onUpdateCustomRules({
                        ...customRules,
                        allowWave1LateJoin: !customRules.allowWave1LateJoin,
                      })
                    }
                    className={`w-10 h-5.5 rounded-full transition-colors p-0.5 cursor-pointer ${
                      customRules.allowWave1LateJoin ? 'bg-[#F6C915]' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`block w-4.5 h-4.5 rounded-full bg-[#180424] transition-transform ${
                        customRules.allowWave1LateJoin ? 'translate-x-4.5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Global Word Category Filter */}
              <div className="rounded-xl bg-[#26083B] border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-white">
                    Global Word Category Lock
                  </div>
                  <span className="text-[10px] font-bold text-slate-400">
                    {Object.keys(CATEGORY_LABELS).length} modes
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(CATEGORY_LABELS) as GlobalWordCategory[]).map((cat) => {
                    const active = customRules.globalCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() =>
                          onUpdateCustomRules({ ...customRules, globalCategory: cat })
                        }
                        className={`px-2.5 py-2 rounded-lg text-[11px] font-bold text-left truncate transition-colors cursor-pointer border ${
                          active
                            ? 'bg-[#F6C915]/15 border-[#F6C915] text-[#F6C915]'
                            : 'bg-[#140421] border-white/8 text-slate-300 hover:border-white/20'
                        }`}
                      >
                        {CATEGORY_LABELS[cat]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Globally Banned Letters A-Z Grid */}
              <div className="rounded-xl bg-[#26083B] border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
                    <Ban className="w-3.5 h-3.5 text-[#FF2A6D]" />
                    <span>Globally Banned Letters</span>
                  </div>
                  {customRules.bannedLetters.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCustomRules({ ...customRules, bannedLetters: [] })
                      }
                      className="text-[10.5px] font-bold text-[#FF2A6D] hover:underline cursor-pointer"
                    >
                      Clear ({customRules.bannedLetters.length})
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-9 gap-1">
                  {ALPHABET.map((letter) => {
                    const banned = customRules.bannedLetters.includes(letter);
                    return (
                      <button
                        key={letter}
                        type="button"
                        onClick={() => toggleBannedLetter(letter)}
                        className={`h-7 rounded-md font-mono text-xs font-extrabold transition-colors cursor-pointer ${
                          banned
                            ? 'bg-[#FF2A6D] text-white shadow-[0_0_8px_rgba(255,42,109,0.5)]'
                            : 'bg-[#140421] text-slate-300 hover:bg-[#380E59] border border-white/8'
                        }`}
                      >
                        {letter}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Enabled Prompt Rule Groups */}
              <div className="rounded-xl bg-[#26083B] border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-white">
                    Enabled Prompt Rule Categories
                  </div>
                  <span className="text-[10px] font-mono font-bold text-[#F6C915] tabular-nums">
                    {ALL_PROMPT_RULES.length} rules
                  </span>
                </div>
                <div className="space-y-1.5">
                  {(Object.keys(RULE_GROUP_LABELS) as PromptCategoryGroup[]).map((group) => {
                    const enabled = customRules.enabledRuleGroups[group] !== false;
                    const groupCount = ALL_PROMPT_RULES.filter((r) => r.categoryGroup === group).length;
                    return (
                      <button
                        key={group}
                        type="button"
                        onClick={() => toggleRuleGroup(group)}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#140421] border border-white/8 hover:border-white/20 text-left cursor-pointer"
                      >
                        <span className="text-[11px] font-semibold text-slate-200 truncate pr-2">
                          {RULE_GROUP_LABELS[group]}
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                            {groupCount}
                          </span>
                          <span
                            className={`text-[10px] font-extrabold uppercase ${
                              enabled ? 'text-[#F6C915]' : 'text-slate-500'
                            }`}
                          >
                            {enabled ? 'ON' : 'OFF'}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Special Rule Explanations (No Examples) */}
              <div className="rounded-xl bg-[#26083B] border border-[#F6C915]/30 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#F6C915]">
                  <BookOpen className="w-3.5 h-3.5 shrink-0" />
                  <span>Special Rule Explanations</span>
                </div>
                <RuleGuideCards compact />
              </div>
            </>
          )}

          {/* ==================== TAB 4: TIKTOK LIVE BRIDGE ==================== */}
          {activeTab === 'bridge' && (
            <>
              {/* Built-in Direct TikTok LIVE Connection */}
              <div className="rounded-xl bg-[#26083B] border border-[#F6C915]/45 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#F6C915] flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5" />
                    <span>Direct TikTok LIVE Connect</span>
                  </h3>
                  <span
                    className={`text-[10.5px] font-mono font-extrabold ${
                      isLiveConnected
                        ? 'text-emerald-300'
                        : isLiveConnecting
                          ? 'text-[#F6C915]'
                          : liveError
                            ? 'text-[#FF2A6D]'
                            : 'text-purple-200/70'
                    }`}
                  >
                    {isLiveConnected ? 'CONNECTED' : isLiveConnecting ? 'CONNECTING' : 'OFFLINE'}
                  </span>
                </div>

                <p className="text-[11px] text-purple-100/80 leading-relaxed">
                  Enter any live TikTok <code className="text-[#F6C915]">@username</code> to stream chat straight into the arena — no external software required.
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={liveHandle}
                    onChange={(e) => onChangeLiveHandle(e.target.value)}
                    placeholder="@mrdimpz"
                    aria-label="TikTok Live Username"
                    className="flex-1 h-9 px-2.5 rounded-lg bg-[#140421] border border-[#D4A437]/40 font-mono text-xs text-white focus:outline-none focus:border-[#F6C915]"
                  />
                  {isLiveConnected || isLiveConnecting ? (
                    <>
                      <button
                        type="button"
                        onClick={onForceReconnectLive}
                        title="Reconnect TikTok LIVE"
                        className="h-9 px-2.5 rounded-lg bg-[#2E0B4A] hover:bg-[#3A0E5B] border border-[#F6C915]/40 text-[#F6C915] font-bold text-xs flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onDisconnectLive}
                        className="h-9 px-3 rounded-lg bg-[#FF2A6D] text-white font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Unplug className="w-3.5 h-3.5" />
                        <span>Stop</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onConnectLive}
                      className="h-9 px-3 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#180424] font-extrabold text-xs flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>Go Live</span>
                    </button>
                  )}
                </div>

                {liveError && (
                  <p className="text-[11px] text-[#FF2A6D] font-medium">{liveError}</p>
                )}

                {/* Built-in Webhook Endpoint for TikFinity / BetterTok */}
                <div className="pt-2 border-t border-white/10 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-purple-200/75">
                    <span>TikFinity / BetterTok Webhook</span>
                    <button
                      type="button"
                      onClick={() => {
                        const origin =
                          typeof window !== 'undefined' ? window.location.origin : '';
                        const webhookUrl = `${origin}/api/tiktok/webhook?gameId=wbr&sessionId=${encodeURIComponent(liveSessionId)}`;
                        navigator.clipboard?.writeText(webhookUrl).catch(() => {});
                        setCopiedWebhook(true);
                        setTimeout(() => setCopiedWebhook(false), 1800);
                      }}
                      className="text-[#F6C915] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      {copiedWebhook ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedWebhook ? 'Copied' : 'Copy URL'}</span>
                    </button>
                  </div>
                  <p className="text-[10px] font-mono text-purple-200/70 truncate">
                    /api/tiktok/webhook?gameId=wbr&amp;sessionId={liveSessionId.slice(0, 12)}…
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#26083B] border border-white/10 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                    Local WebSocket Bridge (Optional)
                  </h3>
                  <span
                    className={`text-[10.5px] font-mono font-extrabold ${
                      wsState === 'CONNECTED'
                        ? 'text-[#F6C915]'
                        : wsState === 'CONNECTING'
                          ? 'text-[#F6C915]'
                          : wsState === 'ERROR'
                            ? 'text-[#FF2A6D]'
                            : 'text-slate-400'
                    }`}
                  >
                    {wsState}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Connect to a local TikFinity, EulerStream, or TikTok-Live-Connector WebSocket server. Parses standard <code className="text-slate-200">event: &quot;chat&quot;</code> payloads automatically.
                </p>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={wsUrl}
                    onChange={(e) => onChangeWsUrl(e.target.value)}
                    placeholder="ws://localhost:21213"
                    aria-label="WebSocket URL"
                    className="flex-1 h-9 px-2.5 rounded-lg bg-[#140421] border border-white/12 font-mono text-xs text-white focus:outline-none focus:border-[#F6C915]"
                  />
                  {wsState === 'CONNECTED' || wsState === 'CONNECTING' ? (
                    <button
                      type="button"
                      onClick={onDisconnectWs}
                      className="h-9 px-3 rounded-lg bg-[#FF2A6D] text-white font-bold text-xs flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Unplug className="w-3.5 h-3.5" />
                      <span>Disconnect</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onConnectWs}
                      className="h-9 px-3 rounded-lg bg-[#F6C915] text-[#180424] font-extrabold text-xs flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Plug className="w-3.5 h-3.5" />
                      <span>Connect</span>
                    </button>
                  )}
                </div>

                {wsError && (
                  <p className="text-[11px] text-[#FF2A6D] font-medium">{wsError}</p>
                )}

                <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                  Bridge messages received: <span className="text-white font-bold">{wsMessageCount}</span>
                </div>
              </div>

              {/* Global Window Hook Documentation */}
              <div className="rounded-xl bg-[#26083B] border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                    Global Browser Hook API
                  </h3>
                  <button
                    type="button"
                    onClick={handleCopySnippet}
                    className="text-[11px] font-bold text-[#F6C915] flex items-center gap-1 cursor-pointer"
                  >
                    {copiedSnippet ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedSnippet ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                <pre className="p-2.5 rounded-lg bg-[#140421] border border-white/8 text-[10.5px] font-mono text-[#F6C915] overflow-x-auto">
                  {hookSnippet}
                </pre>

                <button
                  type="button"
                  onClick={() => {
                    window.onTikTokChatMessage?.({
                      nickname: 'Live Viewer ' + Math.floor(10 + Math.random() * 89),
                      comment: phase === 'LOBBY' ? 'JOIN' : 'SPARK',
                    });
                  }}
                  className="w-full py-2 rounded-lg bg-[#380E59] hover:bg-[#481470] text-xs font-bold text-white cursor-pointer"
                >
                  Trigger Test Event via window.onTikTokChatMessage()
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
