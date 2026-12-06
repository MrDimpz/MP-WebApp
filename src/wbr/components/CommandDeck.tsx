import { Ban, Flame, Sparkles, Tag, Timer } from 'lucide-react';
import { CATEGORY_LABELS } from '../data/dictionary';
import { CustomGameRules, GamePhase, PromptRule } from '../types/game';

interface CommandDeckProps {
  phase: GamePhase;
  wave: number;
  currentRule: PromptRule | null;
  spinDisplayRule: PromptRule | null;
  timeRemaining: number;
  totalPhaseDuration: number;
  customRules: CustomGameRules;
  isPaused: boolean;
  waitingForStart?: boolean;
  isOverlay?: boolean;
  wipeoutMessage: string | null;
}

export function CommandDeck({
  phase,
  wave,
  currentRule,
  spinDisplayRule,
  timeRemaining,
  totalPhaseDuration,
  customRules,
  isPaused,
  waitingForStart = false,
  isOverlay = false,
  wipeoutMessage,
}: CommandDeckProps) {
  const ratio =
    totalPhaseDuration > 0
      ? Math.max(0, Math.min(1, timeRemaining / totalPhaseDuration))
      : 0;

  const isActiveWave = phase === 'ACTIVE_WAVE';
  const isLagGrace = phase === 'LAG_GRACE';
  const isDanger = isActiveWave && timeRemaining <= 3.05 && timeRemaining > 0;
  const isWarning = isActiveWave && timeRemaining <= 6.0 && timeRemaining > 3.05;
  const isRuleLockedInIntro =
    phase === 'WAVE_INTRO' && !!currentRule && spinDisplayRule?.id === currentRule.id;

  // Fuse color shifts starlight gold -> warm amber -> flashing crimson
  let fuseBarColor = 'bg-[#F6C915]';
  let timerTextColor = 'text-[#F6C915]';
  let sparkColor = '#F6C915';

  if (phase === 'VICTORY') {
    fuseBarColor = 'bg-[#F6C915]';
    timerTextColor = 'text-[#F6C915]';
    sparkColor = '#F6C915';
  } else if (isLagGrace) {
    fuseBarColor = 'bg-amber-400';
    timerTextColor = 'text-amber-300';
    sparkColor = '#FBBF24';
  } else if (isDanger || phase === 'ELIMINATION' || phase === 'MEMORIAL') {
    fuseBarColor = 'bg-[#FF2A6D]';
    timerTextColor = 'text-[#FF2A6D]';
    sparkColor = '#FF2A6D';
  } else if (isWarning) {
    fuseBarColor = 'bg-amber-400';
    timerTextColor = 'text-amber-300';
    sparkColor = '#FBBF24';
  } else if (phase === 'LOBBY') {
    fuseBarColor = 'bg-emerald-400';
    timerTextColor = 'text-emerald-300';
    sparkColor = '#34D399';
  }

  const displayedRule = phase === 'WAVE_INTRO' ? spinDisplayRule ?? currentRule : currentRule;
  const cleanedRuleSublabel = displayedRule?.sublabel
    ? displayedRule.sublabel
        .replace(/\s*\(\s*e\.g\.[^)]*\)/gi, '')
        .replace(/\s*\([A-Z]{2}(?:,\s*[A-Z]{2})+\.{0,3}\)/g, '')
        .trim()
    : '';

  const hasModifiers =
    customRules.bannedLetters.length > 0 || customRules.globalCategory !== 'ALL';

  const tierLabel =
    displayedRule?.tier === 3
      ? 'TIER 3 · SUDDEN DEATH'
      : displayedRule?.tier === 2
        ? 'TIER 2 · MEDIUM'
        : 'TIER 1 · FAST';

  return (
    <section className="sm:h-[24%] sm:min-h-[154px] w-full shrink-0 px-2.5 sm:px-3 py-1 sm:py-2 flex flex-col justify-between gap-1 sm:gap-1.5 relative z-20">
      {/* Main Rule / Prompt Card */}
      <div
        className={`flex-1 rounded-xl border px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex flex-col justify-center items-center text-center relative overflow-hidden transition-colors duration-150 ${
          isLagGrace
            ? 'bg-[#34160A] border-amber-400 wbr-danger-pulse'
            : isDanger
              ? 'bg-[#340A24] border-[#FF2A6D] wbr-danger-pulse'
              : phase === 'VICTORY'
                ? 'bg-[#2E1B0A] border-[#F6C915]/85'
                : 'bg-[#26083B]/95 border-[#D4A437]/40'
        }`}
      >
        {/* Top micro-meta row */}
        <div className="w-full flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-purple-200/75 mb-0.5">
          <span className={`truncate ${isLagGrace ? 'text-amber-300' : ''}`}>
            {phase === 'LOBBY'
              ? customRules.gameMode === 'RACE'
                ? 'CHAT TO LINE UP AT START'
                : 'CHAT TO ENTER ARENA'
              : phase === 'WAVE_INTRO'
                ? isRuleLockedInIntro
                  ? `${customRules.gameMode === 'RACE' ? 'ROUND' : 'WAVE'} ${wave} LOCKED · GET READY!`
                  : `LOCKING ${customRules.gameMode === 'RACE' ? 'ROUND' : 'WAVE'} ${wave} RULE...`
                : isLagGrace
                  ? "TIME'S UP · STREAM LAG (+3S)"
                  : phase === 'ELIMINATION'
                    ? customRules.gameMode === 'RACE'
                      ? 'REAR CUTOFF · SLOWEST DROPPED!'
                      : 'BATTLE SEQUENCE · KNOCKOUT!'
                    : phase === 'MEMORIAL'
                      ? customRules.gameMode === 'RACE'
                        ? 'REAR PACK DROPPED'
                        : 'IN MEMORIAM · FALLEN PLAYERS'
                      : phase === 'VICTORY'
                        ? customRules.gameMode === 'RACE'
                          ? 'RACE CHAMPION CROWNED'
                          : 'SOLE SURVIVOR CROWNED'
                        : tierLabel}
          </span>
          {isPaused ? (
            <span className="text-[#F6C915] shrink-0">
              {waitingForStart ? 'READY · PRESS START' : 'PAUSED'}
            </span>
          ) : (
            <span className="font-mono tabular-nums text-amber-200/90 shrink-0">
              {phase === 'ACTIVE_WAVE'
                ? customRules.gameMode === 'RACE'
                  ? 'LONGER WORDS = CLIMB FURTHER'
                  : '1 SAFE WORD PER ROUND · NO REPEATS'
                : isLagGrace
                  ? 'LATE WORDS ACCEPTED'
                  : `MAX ${customRules.maxPlayers}`}
            </span>
          )}
        </div>

        {/* Giant Unmistakable Rule Prompt */}
        {wipeoutMessage ? (
          <div className="font-display font-black text-[20px] sm:text-[26px] leading-tight tracking-tight text-[#F6C915] uppercase">
            {wipeoutMessage}
          </div>
        ) : phase === 'LOBBY' ? (
          <div className="flex flex-col items-center">
            <div className="font-display font-black text-[20px] sm:text-[28px] leading-none tracking-tight text-white uppercase">
              TYPE <span className="text-[#F6C915]">&quot;JOIN&quot;</span> OR ANY WORD!
            </div>
            <p className="text-[12.5px] sm:text-[14.5px] font-semibold text-purple-100/92 mt-1 leading-snug">
              {waitingForStart
                ? 'Holding in Lobby — press Start when ready to begin the countdown'
                : customRules.gameMode === 'RACE'
                  ? 'Longer words rocket you higher — rear players drop each round!'
                  : 'Comment in TikTok LIVE chat to drop your avatar in the arena'}
            </p>
          </div>
        ) : phase === 'VICTORY' ? (
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-1.5 font-display font-black text-[22px] sm:text-[27px] leading-none tracking-tight text-[#F6C915] uppercase">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span>CHAMPION CROWNED!</span>
            </div>
            <p className="text-[12.5px] sm:text-[14.5px] font-semibold text-purple-100/92 mt-1 leading-snug">
              Next round lobby opens automatically
            </p>
          </div>
        ) : displayedRule ? (
          <div className="flex flex-col items-center w-full">
            <div
              className={`font-display font-black text-[21px] sm:text-[31px] leading-tight sm:leading-none tracking-tight uppercase transition-transform duration-75 ${
                phase === 'WAVE_INTRO'
                  ? 'text-[#F6C915] scale-[1.03]'
                  : 'text-white'
              }`}
            >
              {displayedRule.label}
            </div>
            {cleanedRuleSublabel && (
              <p className="text-[14px] sm:text-[17px] font-bold text-[#F5EAFF] mt-1 sm:mt-1.5 leading-snug max-w-full line-clamp-2">
                {cleanedRuleSublabel}
              </p>
            )}
          </div>
        ) : null}

        {/* Active Custom Rules Modifiers Strip */}
        {hasModifiers && (
          <div className="mt-1.5 flex items-center justify-center gap-3 text-[12px] sm:text-[13.5px] font-extrabold uppercase tracking-wide text-purple-100 flex-wrap">
            {customRules.globalCategory !== 'ALL' && (
              <span className="flex items-center gap-1 text-[#F6C915]">
                <Tag className="w-3.5 h-3.5 shrink-0" />
                {CATEGORY_LABELS[customRules.globalCategory]}
              </span>
            )}
            {customRules.bannedLetters.length > 0 && (
              <span className="flex items-center gap-1 text-[#FF2A6D]">
                <Ban className="w-3.5 h-3.5 shrink-0" />
                BANNED: {customRules.bannedLetters.join(', ')}
              </span>
            )}
          </div>
        )}
      </div>

      {/* High-Tension Fuse Countdown Bar */}
      <div className="flex items-center gap-2 sm:gap-2.5 px-0.5 sm:px-1">
        <div className="flex items-center gap-1 shrink-0 min-w-[58px] sm:min-w-[66px]">
          {isDanger ? (
            <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#FF2A6D] shrink-0" />
          ) : (
            <Timer className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${timerTextColor}`} />
          )}
          <span
            className={`font-mono tabular-nums font-extrabold text-[15px] sm:text-[17px] leading-none ${timerTextColor}`}
          >
            {Math.max(0, timeRemaining).toFixed(1)}s
          </span>
        </div>

        {/* Fuse track */}
        <div className="flex-1 h-2.5 sm:h-3 rounded-full bg-[#24073A] border border-[#D4A437]/30 relative overflow-visible">
          <div
            className={`h-full rounded-full transition-[width,background-color] duration-75 ${fuseBarColor}`}
            style={{
              width: `${Math.max(0, Math.min(100, ratio * 100))}%`,
              boxShadow: isOverlay ? undefined : `0 0 10px ${sparkColor}`,
            }}
          />
          {ratio > 0.01 && !isPaused && !isOverlay && (
            <span
              className="w-3.5 h-3.5 rounded-full absolute top-1/2 -ml-1.5 pointer-events-none wbr-fuse-spark"
              style={{
                left: `${Math.min(100, ratio * 100)}%`,
                backgroundColor: '#FFFFFF',
                boxShadow: `0 0 8px 2px ${sparkColor}`,
              }}
            />
          )}
        </div>
      </div>
    </section>
  );
}
