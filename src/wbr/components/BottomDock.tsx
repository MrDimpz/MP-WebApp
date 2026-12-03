import { Link } from 'react-router';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Flag,
  Moon,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  ShoppingBag,
  SkipForward,
  SlidersHorizontal,
  Sun,
  Swords,
  Terminal,
  Trash2,
  User,
} from 'lucide-react';
import { LiveOverlayButton } from '@/components/interactive-games/live-overlay-button';
import { GameMode } from '../types/game';

export type HostDrawerTab = 'chat' | 'store' | 'rules' | 'bridge';

interface BottomDockProps {
  gameMode: GameMode;
  onChangeGameMode: (mode: GameMode) => void;
  isPaused: boolean;
  waitingForStart?: boolean;
  controlsCollapsed: boolean;
  coins: number;
  simEnabled: boolean;
  isLiveConnected?: boolean;
  isOverlay?: boolean;
  darkMode?: boolean;
  streamerHandle?: string;
  onToggleDarkMode?: () => void;
  onOpenAccount?: () => void;
  onTogglePause: () => void;
  onResetToLobby: () => void;
  onSkipPhase: () => void;
  onForceNewPrompt: () => void;
  onClearLeaderboard: () => void;
  onToggleCollapse: () => void;
  onOpenDrawer: (tab: HostDrawerTab) => void;
}

export function BottomDock({
  gameMode,
  onChangeGameMode,
  isPaused,
  waitingForStart = false,
  controlsCollapsed,
  coins,
  simEnabled,
  isLiveConnected = false,
  isOverlay = false,
  darkMode = true,
  streamerHandle = '',
  onToggleDarkMode,
  onOpenAccount,
  onTogglePause,
  onResetToLobby,
  onSkipPhase,
  onForceNewPrompt,
  onClearLeaderboard,
  onToggleCollapse,
  onOpenDrawer,
}: BottomDockProps) {
  if (isOverlay) {
    return null;
  }

  return (
    <footer className="w-full shrink-0 px-2.5 sm:px-3 py-1.5 sm:pt-1.5 sm:pb-2 flex flex-col gap-1.5 border-t border-[#F6C915]/25 bg-[#180424]/96 relative z-20">
      {/* Compact Coins, Mode Switcher & Host Collapse Strip */}
      <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-purple-200/75">
        <span className="font-mono tabular-nums text-[#F6C915] shrink-0">
          {coins} COINS
        </span>

        {/* Quick Switchable Game Mode Toggle (Fight vs Race) */}
        <div
          role="group"
          aria-label="Game mode"
          className="inline-flex items-center rounded-md bg-[#28083F] border border-[#F6C915]/30 p-0.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => onChangeGameMode('BATTLE')}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9.5px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              gameMode === 'BATTLE'
                ? 'bg-[#F6C915] text-[#180424]'
                : 'text-purple-200/80 hover:text-white'
            }`}
            title="Switch to Fight Arena mode"
          >
            <Swords className="w-2.5 h-2.5 shrink-0" />
            <span>Fight</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeGameMode('RACE')}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9.5px] font-extrabold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
              gameMode === 'RACE'
                ? 'bg-[#F6C915] text-[#180424]'
                : 'text-purple-200/80 hover:text-white'
            }`}
            title="Switch to Vertical Climb Race mode"
          >
            <Flag className="w-2.5 h-2.5 shrink-0" />
            <span>Race</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="flex items-center gap-0.5 text-purple-200/85 hover:text-[#F6C915] transition-colors cursor-pointer py-0.5 shrink-0"
          title={controlsCollapsed ? 'Expand host controls' : 'Collapse host controls'}
        >
          <span>HOST</span>
          {controlsCollapsed ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Streamer Host Controls */}
      {!controlsCollapsed && (
        <div className="flex flex-col gap-1.5 w-full">
          {/* Layer 1: Round & Flow Controls */}
          <div className="grid grid-cols-4 gap-1.5 w-full">
            <button
              type="button"
              onClick={onTogglePause}
              title={
                waitingForStart
                  ? 'Start Game from Lobby'
                  : isPaused
                    ? 'Resume Auto-Loop'
                    : 'Pause Auto-Loop'
              }
              className={`h-8 px-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                isPaused
                  ? 'bg-[#F6C915] text-[#180424]'
                  : 'bg-[#2B0938] hover:bg-[#3A0E4D] text-purple-100 border border-[#D4A437]/30'
              }`}
            >
              {isPaused ? (
                <Play className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Pause className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {waitingForStart ? 'Start' : isPaused ? 'Play' : 'Pause'}
              </span>
            </button>

            <button
              type="button"
              onClick={onResetToLobby}
              title="Reset to Lobby & Hold Until Start"
              className="h-8 px-1.5 rounded-lg text-[11px] font-bold bg-[#2B0938] hover:bg-[#3A0E4D] text-purple-100 border border-[#D4A437]/30 flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
              <span className="truncate">Reset</span>
            </button>

            <button
              type="button"
              onClick={onSkipPhase}
              title="Skip Current Wave / Phase"
              className="h-8 px-1.5 rounded-lg text-[11px] font-bold bg-[#2B0938] hover:bg-[#3A0E4D] text-purple-100 border border-[#D4A437]/30 flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SkipForward className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
              <span className="truncate">Skip</span>
            </button>

            <button
              type="button"
              onClick={onForceNewPrompt}
              title="Force New Prompt"
              className="h-8 px-1.5 rounded-lg text-[11px] font-bold bg-[#2B0938] hover:bg-[#3A0E4D] text-purple-100 border border-[#D4A437]/30 flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
              <span className="truncate">Prompt</span>
            </button>
          </div>

          {/* Layer 2: Studio, Rules, Leaderboard & Bridge Controls */}
          <div className="grid grid-cols-4 gap-1.5 w-full">
            <button
              type="button"
              onClick={() => onOpenDrawer('store')}
              title="Themed Avatar Store"
              className="h-8 px-1.5 rounded-lg text-[11px] font-bold bg-[#2B0938] hover:bg-[#3A0E4D] text-[#F6C915] border border-[#F6C915]/40 flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Store</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenDrawer('rules')}
              title="Customize Game Rules"
              className="h-8 px-1.5 rounded-lg text-[11px] font-bold bg-[#2B0938] hover:bg-[#3A0E4D] text-purple-100 border border-[#D4A437]/30 flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#F6C915] shrink-0" />
              <span className="truncate">Rules</span>
            </button>

            <button
              type="button"
              onClick={onClearLeaderboard}
              title="Clear Session Hall of Fame"
              className="h-8 px-1.5 rounded-lg text-[11px] font-bold bg-[#2B0938] hover:bg-[#431032] text-purple-200 hover:text-[#FF2A6D] border border-[#D4A437]/30 flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Clear</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenDrawer(isLiveConnected ? 'bridge' : 'chat')}
              title="Open Chat Simulator & TikTok LIVE Bridge"
              className={`h-8 px-1.5 rounded-lg text-[11px] font-extrabold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                isLiveConnected
                  ? 'bg-emerald-400 hover:bg-emerald-300 text-[#180424]'
                  : 'bg-[#F6C915] hover:bg-[#FFE047] text-[#180424]'
              }`}
            >
              {isLiveConnected ? (
                <Radio className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Terminal className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {isLiveConnected ? 'LIVE' : simEnabled ? 'Chat' : 'Bridge'}
              </span>
            </button>
          </div>

          {/* Layer 3 (Mobile Only): Moved Studio Utility Bar (Back, TikTok, LIVE Overlay, Theme, Account) */}
          <div className="sm:hidden flex items-center gap-1.5 w-full pt-1 border-t border-[#F6C915]/15">
            <Link
              to="/interactive-games"
              className="h-8 px-2 rounded-lg bg-[#2B0938] hover:bg-[#3A0E4D] border border-[#F6C915]/30 text-[#F6C915] text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors shrink-0 whitespace-nowrap"
              title="Back to Interactive Games"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Back</span>
            </Link>

            <button
              type="button"
              onClick={() => onOpenDrawer('bridge')}
              className={`h-8 px-2 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                isLiveConnected
                  ? 'bg-[#00F59B]/15 border-[#00F59B]/55 text-[#00F59B]'
                  : 'bg-[#2B0938] hover:bg-[#3A0E4D] border-[#F6C915]/35 text-[#F6C915]'
              }`}
              title="Connect your TikTok LIVE chat"
            >
              <Radio className={`w-3.5 h-3.5 shrink-0 ${isLiveConnected ? 'animate-pulse' : ''}`} />
              <span>{isLiveConnected ? 'LIVE' : 'TikTok'}</span>
            </button>

            <LiveOverlayButton
              gameTitle="Short Fuse"
              gameSlug="short-fuse"
              streamerHandle={streamerHandle}
              recommendedSize="540 × 960 or 1080 × 1920 (9:16)"
              label="LIVE Overlay"
              className="flex-1 min-w-0 h-8 px-2 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/45 text-amber-300 text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
            />

            {onToggleDarkMode && (
              <button
                type="button"
                onClick={onToggleDarkMode}
                title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                className="h-8 w-8 rounded-lg bg-[#2B0938] hover:bg-[#3A0E4D] border border-[#F6C915]/30 text-[#F6C915] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            )}

            {onOpenAccount && (
              <button
                type="button"
                onClick={onOpenAccount}
                title="Account & Interactive Scores"
                aria-label="Account & Interactive Scores"
                className="h-8 w-8 rounded-lg bg-[#2B0938] hover:bg-[#3A0E4D] border border-[#F6C915]/30 text-[#F6C915] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <User className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </footer>
  );
}
