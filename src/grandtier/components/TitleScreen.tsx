import React from 'react';
import { Link } from 'react-router';
import {
  ArrowLeft,
  LogIn,
  Moon,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DailyStreakBadge } from '@/components/daily-streak-badge';
import { UserProfileIcon } from '@/components/user-profile-icon';
import { getCleanDisplayName, type UnifiedPlayerUser, type User } from '@/lib/unified-game-auth';
import velvetBackdropUrl from '../assets/images/tabletop_velvet_backdrop_1796227276440.jpg';
import {
  computeTierDifficultyMetrics,
  DIFFICULTY_MODE_ORDER,
  DIFFICULTY_MODES,
  TIER_CONFIGS,
} from '../engine/difficultyEngine';
import { getTierSolvedCount, getTotalSolvedSegments } from '../engine/gameLogic';
import { DifficultyMode, GameState, TierNumber } from '../engine/types';
import { GrandTierStats } from '../utils/storage';
import { BirthdayCake } from './BirthdayCake';

interface TitleScreenProps {
  state: GameState;
  stats: GrandTierStats;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  muted: boolean;
  onToggleMute: () => void;
  user: UnifiedPlayerUser | User | null;
  dailyStreak: number;
  solvedToday: boolean;
  onOpenAuthModal: (tab: 'account' | 'leaderboards') => void;
  onSelectDifficulty: (mode: DifficultyMode) => void;
  onStartTier: (tier: TierNumber) => void;
  onOpenCakeView: () => void;
  onContinue: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  state,
  stats,
  darkMode,
  onToggleDarkMode,
  muted,
  onToggleMute,
  user,
  dailyStreak,
  solvedToday,
  onOpenAuthModal,
  onSelectDifficulty,
  onStartTier,
  onOpenCakeView,
  onContinue,
}) => {
  const modeCfg = DIFFICULTY_MODES[state.difficultyMode];
  const totalSolved = getTotalSolvedSegments(state);
  const hasProgress = totalSolved > 0;

  return (
    <div
      className={`relative w-full min-h-screen lg:h-screen lg:overflow-hidden flex flex-col transition-colors duration-300 ${
        darkMode ? 'bg-[#12031E] text-[#F5F1FA]' : 'bg-[#F8F3FC] text-[#2B0938]'
      }`}
    >
      {/* Velvet Tabletop Texture with Royal Purple Contrast Scrim */}
      <img
        src={velvetBackdropUrl}
        alt=""
        aria-hidden="true"
        className={`fixed inset-0 w-full h-full object-cover pointer-events-none ${
          darkMode ? 'opacity-25 saturate-0 mix-blend-luminosity' : 'opacity-[0.07] saturate-0'
        }`}
      />
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: darkMode
            ? 'radial-gradient(circle at 68% 48%, rgba(74, 18, 108, 0.45) 0%, rgba(18, 3, 30, 0.94) 72%)'
            : 'radial-gradient(circle at 68% 48%, rgba(246, 201, 21, 0.14) 0%, rgba(248, 243, 252, 0.94) 70%)',
        }}
      />

      {/* The Missing Piece Top Bar */}
      <header
        data-mobile-header-custom="true"
        className={`sticky top-0 lg:relative z-20 h-14 px-3 sm:px-6 flex items-center justify-between gap-2 border-b shrink-0 backdrop-blur-md ${
          darkMode
            ? 'bg-[#19052B]/90 border-[#D4A437]/25'
            : 'bg-white/90 border-[#D4A437]/40'
        }`}
      >
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <Link
            to="/solo-games"
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors shrink-0 ${
              darkMode
                ? 'bg-[#280A42] hover:bg-[#37105A] text-[#F1E8FA] border-[#D4A437]/30'
                : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#3B0F54] border-[#D4A437]/45'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Solo Games</span>
          </Link>

          <Link to="/" className="flex items-center gap-2 min-w-0 group">
            <img
              src="/brand-logo.png"
              alt="The Missing Piece"
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-contain border border-[#D4A437]/60 bg-[#1B062E] p-0.5 shrink-0"
            />
            <div className="hidden sm:flex flex-col leading-none min-w-0">
              <span
                className={`text-[10px] font-bold uppercase tracking-[0.16em] ${
                  darkMode ? 'text-[#F6C915]' : 'text-[#8C5F00]'
                }`}
              >
                The Missing Piece
              </span>
              <span
                className={`gt-font-display text-sm font-bold truncate ${
                  darkMode ? 'text-[#F7F2FC]' : 'text-[#2B0938]'
                }`}
              >
                Grand Tier
              </span>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <DailyStreakBadge
            streak={dailyStreak}
            solvedToday={solvedToday}
            variant={darkMode ? 'amber-dark' : 'amber-light'}
            compact
          />

          <button
            type="button"
            onClick={() => onOpenAuthModal('leaderboards')}
            title="Public Leaderboard"
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 sm:h-9 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              darkMode
                ? 'bg-[#280A42] hover:bg-[#37105A] text-[#F6C915] border-[#D4A437]/35'
                : 'bg-[#FEF9E6] hover:bg-[#FCEFB8] text-[#8C5F00] border-[#D4A437]/55'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Leaderboard</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            title={muted ? 'Unmute sound' : 'Mute sound'}
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              darkMode
                ? 'bg-[#280A42] hover:bg-[#37105A] text-[#E6DAF2] border-[#D4A437]/25'
                : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#3B0F54] border-[#D4A437]/40'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
              darkMode
                ? 'bg-[#280A42] hover:bg-[#37105A] text-[#F6C915] border-[#D4A437]/25'
                : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#4A1259] border-[#D4A437]/40'
            }`}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onOpenAuthModal('account')}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-8 sm:h-9 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              user
                ? darkMode
                  ? 'bg-[#280A42] hover:bg-[#37105A] text-[#F5F1FA] border-[#D4A437]/35'
                  : 'bg-[#F4ECFA] hover:bg-[#E7D8F5] text-[#2B0938] border-[#D4A437]/45'
                : 'bg-[#F6C915] hover:bg-[#FFE047] text-[#1D062E] border-[#D4A437] font-bold'
            }`}
          >
            {user ? (
              <>
                <UserProfileIcon
                  user={user}
                  size={20}
                />
                <span className="hidden sm:inline max-w-[96px] truncate">
                  {getCleanDisplayName(user)}
                </span>
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Split Stage: Title Lockup & Difficulty Selector Left, Live Cake Centerpiece Right */}
      <main className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 items-center max-w-[1400px] w-full mx-auto px-4 sm:px-10 lg:px-14 py-4 sm:py-5 gap-6 lg:gap-8 overflow-y-auto lg:overflow-hidden">
        {/* Left Column: Bespoke SVG Lockup + Difficulty Mode Switcher + Tier Ladder + CTA */}
        <div className="lg:col-span-6 flex flex-col justify-center max-w-xl">
          {/* Bespoke Inline SVG Title Lockup */}
          <div className="mb-3">
            <svg
              viewBox="0 0 460 100"
              className="w-full max-w-[380px] h-auto overflow-visible"
              aria-label="Grand Tier — XXL Radial Word Puzzle"
            >
              <g transform="translate(38, 50)">
                <circle
                  r="32"
                  fill="none"
                  stroke={darkMode ? '#D4A437' : '#A87400'}
                  strokeWidth="1.2"
                  strokeOpacity="0.45"
                />
                <circle
                  r="22"
                  fill="none"
                  stroke={darkMode ? '#F6C915' : '#9A6B00'}
                  strokeWidth="1.4"
                  strokeOpacity="0.78"
                />
                <circle
                  r="12"
                  fill={darkMode ? '#F6C915' : '#7B2CBF'}
                  fillOpacity="0.22"
                  stroke={darkMode ? '#FFE066' : '#8C5F00'}
                  strokeWidth="1.6"
                />
                <line
                  x1="0"
                  y1="-34"
                  x2="0"
                  y2="-12"
                  stroke={darkMode ? '#FFE066' : '#9A6B00'}
                  strokeWidth="1.5"
                />
                <line
                  x1="0"
                  y1="12"
                  x2="0"
                  y2="34"
                  stroke={darkMode ? '#D4A437' : '#8C5F00'}
                  strokeWidth="1"
                  strokeOpacity="0.6"
                />
                <line
                  x1="-34"
                  y1="0"
                  x2="-12"
                  y2="0"
                  stroke={darkMode ? '#D4A437' : '#8C5F00'}
                  strokeWidth="1"
                  strokeOpacity="0.6"
                />
                <line
                  x1="12"
                  y1="0"
                  x2="34"
                  y2="0"
                  stroke={darkMode ? '#D4A437' : '#8C5F00'}
                  strokeWidth="1"
                  strokeOpacity="0.6"
                />
                <polygon points="-4,-36 4,-36 0,-29" fill={darkMode ? '#F6C915' : '#9A6B00'} />
              </g>

              <text
                x="90"
                y="48"
                fill={darkMode ? '#F7F2FC' : '#2B0938'}
                fontSize="42"
                fontWeight="700"
                letterSpacing="-0.015em"
                className="gt-font-display"
              >
                Grand Tier
              </text>
              <text
                x="92"
                y="74"
                fill={darkMode ? '#F6C915' : '#8C5F00'}
                fontSize="12.5"
                fontWeight="700"
                letterSpacing="0.14em"
              >
                XXL RADIAL WORD PUZZLE · {modeCfg.totalSegments} SEGMENTS
              </text>
            </svg>
          </div>

          <p
            className={`text-[14px] leading-relaxed mb-4 max-w-lg ${
              darkMode ? 'text-[#D6C6E8]' : 'text-[#5A3A70]'
            }`}
          >
            Tap any decorated tier on the birthday cake to zoom into its radial word wheel. Seal
            every segment in a tier to return to the cake and climb to the next layer.
          </p>

          {/* Compact Career Stats Strip */}
          {stats.segmentsSolved > 0 && (
            <div
              className={`grid grid-cols-3 gap-2 mb-4 p-2.5 rounded-xl border ${
                darkMode
                  ? 'bg-[#200836]/85 border-[#D4A437]/25'
                  : 'bg-white/90 border-[#D4A437]/40 shadow-xs'
              }`}
            >
              <div className="text-center">
                <div
                  className={`text-[10px] uppercase tracking-wider font-semibold ${
                    darkMode ? 'text-[#B29BC8]' : 'text-[#74558C]'
                  }`}
                >
                  Best Score
                </div>
                <div
                  className={`gt-font-mono-num text-sm font-bold ${
                    darkMode ? 'text-[#F6C915]' : 'text-[#9A6B00]'
                  }`}
                >
                  {stats.bestScore.toLocaleString()}
                </div>
              </div>
              <div className="text-center">
                <div
                  className={`text-[10px] uppercase tracking-wider font-semibold ${
                    darkMode ? 'text-[#B29BC8]' : 'text-[#74558C]'
                  }`}
                >
                  Segments
                </div>
                <div className="gt-font-mono-num text-sm font-bold">
                  {stats.segmentsSolved.toLocaleString()}
                </div>
              </div>
              <div className="text-center">
                <div
                  className={`text-[10px] uppercase tracking-wider font-semibold ${
                    darkMode ? 'text-[#B29BC8]' : 'text-[#74558C]'
                  }`}
                >
                  Tiers Sealed
                </div>
                <div
                  className={`gt-font-mono-num text-sm font-bold ${
                    darkMode ? 'text-[#7CE0AD]' : 'text-[#0D7A48]'
                  }`}
                >
                  {stats.tiersCompleted}
                </div>
              </div>
            </div>
          )}

          {/* Difficulty Mode Selector: Easy (16), Medium (32), Hard (64) */}
          <div className="mb-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 text-xs mb-2">
              <span className={`font-bold ${darkMode ? 'text-[#F6C915]' : 'text-[#8C5F00]'}`}>
                Difficulty Mode
              </span>
              <span
                className={`text-[11px] sm:text-xs ${
                  darkMode ? 'text-[#B7A1CE]' : 'text-[#6A4A80]'
                }`}
              >
                {modeCfg.summary}
              </span>
            </div>
            <div
              role="radiogroup"
              aria-label="Difficulty mode"
              className={`grid grid-cols-3 gap-1.5 sm:gap-2 p-1 rounded-xl border ${
                darkMode
                  ? 'bg-[#200836]/90 border-[#D4A437]/30'
                  : 'bg-[#EFE4F8] border-[#D4A437]/45'
              }`}
            >
              {DIFFICULTY_MODE_ORDER.map((modeId) => {
                const cfg = DIFFICULTY_MODES[modeId];
                const isSelected = state.difficultyMode === modeId;
                return (
                  <button
                    key={modeId}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => onSelectDifficulty(modeId)}
                    className={`px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-lg text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#F6C915] text-[#1D062E] shadow-sm'
                        : darkMode
                          ? 'text-[#DFD1EE] hover:bg-[#2F0E4F]'
                          : 'text-[#4A1259] hover:bg-white/80'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-1">
                      <span className="text-xs sm:text-sm font-bold whitespace-nowrap">
                        {cfg.label}
                      </span>
                      <span
                        className={`gt-font-mono-num text-xs font-bold whitespace-nowrap ${
                          isSelected
                            ? 'text-[#1D062E]'
                            : darkMode
                              ? 'text-[#F6C915]'
                              : 'text-[#8C5F00]'
                        }`}
                      >
                        {cfg.topSegments}
                      </span>
                    </div>
                    <div
                      className={`text-[11px] mt-0.5 whitespace-nowrap ${
                        isSelected
                          ? 'text-[#310A47] font-semibold'
                          : darkMode
                            ? 'text-[#A891BF]'
                            : 'text-[#6D4D85]'
                      }`}
                    >
                      <span className="sm:hidden">{cfg.tierChain.length} tiers</span>
                      <span className="hidden sm:inline">
                        {cfg.tierChain.map((t) => TIER_CONFIGS[t].segmentCount).join(' · ')}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Mode Tier Scaling Ladder */}
          <div
            className={`mb-5 space-y-1 border-t border-b py-2 ${
              darkMode ? 'border-[#D4A437]/25' : 'border-[#D4A437]/40'
            }`}
          >
            {modeCfg.tierChain.map((tierNum) => {
              const cfg = TIER_CONFIGS[tierNum];
              const metrics = computeTierDifficultyMetrics(tierNum);
              const solved = getTierSolvedCount(state.tiers[tierNum]);
              const isSelected = state.activeTier === tierNum;

              return (
                <button
                  key={tierNum}
                  type="button"
                  onClick={() => onStartTier(tierNum)}
                  className={`w-full px-3.5 py-2 rounded-lg flex items-center justify-between gap-4 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? darkMode
                        ? 'bg-[#2E0E4D]/90 border border-[#D4A437]/55'
                        : 'bg-white border border-[#D4A437]/75 shadow-xs'
                      : darkMode
                        ? 'hover:bg-[#24093D]/80 border border-transparent'
                        : 'hover:bg-white/70 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`gt-font-mono-num text-sm font-bold w-7 shrink-0 ${
                        darkMode ? 'text-[#F6C915]' : 'text-[#8C5F00]'
                      }`}
                    >
                      {cfg.segmentCount}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-bold truncate ${
                          darkMode ? 'text-[#F5F1FA]' : 'text-[#2B0938]'
                        }`}
                      >
                        Tier {tierNum} · {cfg.name}
                      </div>
                      <div
                        className={`text-xs truncate ${
                          darkMode ? 'text-[#B5A0CB]' : 'text-[#6A4A80]'
                        }`}
                      >
                        {cfg.wordProfile} · {cfg.clueProfile}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <span
                      className={`hidden sm:inline gt-font-mono-num text-xs ${
                        darkMode ? 'text-[#A28AB9]' : 'text-[#775890]'
                      }`}
                    >
                      Diff {metrics.estimatedDifficultyIndex}/100
                    </span>
                    <span
                      className={`gt-font-mono-num text-xs font-bold w-12 text-right ${
                        solved === cfg.segmentCount
                          ? darkMode
                            ? 'text-[#7CE0AD]'
                            : 'text-[#0D7A48]'
                          : solved > 0
                            ? darkMode
                              ? 'text-[#F6C915]'
                              : 'text-[#9A6B00]'
                            : darkMode
                              ? 'text-[#8B74A3]'
                              : 'text-[#8B6CA1]'
                      }`}
                    >
                      {solved}/{cfg.segmentCount}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Primary Start CTA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={hasProgress ? onContinue : onOpenCakeView}
              className="w-full sm:w-auto px-6 py-3.5 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] active:scale-[0.99] text-[#1D062E] text-sm font-extrabold transition-all cursor-pointer whitespace-nowrap shrink-0 text-center shadow-md"
            >
              {hasProgress
                ? `Continue ${modeCfg.label} · Tier ${state.activeTier}`
                : `View ${modeCfg.label} Cake (${modeCfg.tierChain.length} Tiers)`}
            </button>

            <button
              type="button"
              onClick={hasProgress ? onOpenCakeView : () => onStartTier(1)}
              className={`w-full sm:w-auto px-4 py-3 text-sm font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 text-center ${
                darkMode
                  ? 'text-[#E3D6F2] hover:text-white bg-[#24093D]/85 hover:bg-[#310E52] border-[#D4A437]/30'
                  : 'text-[#4A1259] hover:text-[#2B0938] bg-white hover:bg-[#F3E9FA] border-[#D4A437]/50'
              }`}
            >
              {hasProgress ? 'View Full Cake' : 'Start Tier 1 (4 Segments)'}
            </button>
          </div>
        </div>

        {/* Right Column: Interactive Side-View Decorated Birthday Cake */}
        <div className="flex flex-col lg:col-span-6 items-center justify-center h-[350px] sm:h-[420px] lg:h-[540px]">
          <div className="flex-1 w-full min-h-0 flex items-center justify-center">
            <BirthdayCake
              tiers={state.tiers}
              visibleTiers={modeCfg.tierChain}
              activeTier={state.activeTier}
              darkMode={darkMode}
              onSelectTier={onStartTier}
              compact={true}
              interactive={true}
            />
          </div>
          <p
            className={`text-xs font-medium mt-1 ${
              darkMode ? 'text-[#C2AED6]' : 'text-[#6A4A80]'
            }`}
          >
            Tap or click any tier on the cake to zoom in and play
          </p>
        </div>
      </main>

      {/* Single Flat Control-Hint Footer Line */}
      <footer
        className={`relative z-10 px-6 py-3 text-center text-xs tracking-wide ${
          darkMode ? 'text-[#9F88B8]' : 'text-[#6E4E86]'
        }`}
      >
        Tap a Cake Tier to Zoom In · Type Letters · Enter Submit · Esc Pause
      </footer>
    </div>
  );
};
