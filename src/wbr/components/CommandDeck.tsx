import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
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
  const fitBoxRef = useRef<HTMLDivElement | null>(null);
  const fitContentRef = useRef<HTMLDivElement | null>(null);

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
  const formattedRuleLabel = displayedRule?.label
    ? displayedRule.label.replace(/\/(?!\s)/g, '/\u200B')
    : '';
  const cleanedRuleSublabel = displayedRule?.sublabel
    ? displayedRule.sublabel
        .replace(/\s*\(\s*e\.g\.[^)]*\)/gi, '')
        .replace(/\s*\([A-Z]{2}(?:,\s*[A-Z]{2})+\.{0,3}\)/g, '')
        .replace(/\/(?!\s)/g, '/\u200B')
        .trim()
    : '';

  const bannedLettersKey = customRules.bannedLetters.join(',');
  const hasModifiers =
    customRules.bannedLetters.length > 0 || customRules.globalCategory !== 'ALL';

  const tierLabel =
    wave >= 8
      ? `OVERDRIVE · WAVE ${wave} EXTREME`
      : displayedRule?.tier === 4
        ? 'TIER 4 · EXTREME'
        : displayedRule?.tier === 3
          ? 'TIER 3 · HARD'
          : displayedRule?.tier === 2
            ? 'TIER 2 · MEDIUM'
            : 'TIER 1 · WARMUP';

  const fitRuleContent = useCallback(() => {
    const box = fitBoxRef.current;
    const content = fitContentRef.current;
    if (!box || !content) return;

    const availW = box.clientWidth;
    const availH = box.clientHeight;
    if (availW <= 0 || availH <= 0) return;

    // Proportional base sizes that stay large and crisp while honoring the boosted sub-rule ratio
    const baseTitle = Math.min(44, Math.max(20, availW * 0.074));
    const baseSub = Math.min(27, Math.max(14, baseTitle * 0.62));
    const baseMod = Math.min(18, Math.max(11, baseTitle * 0.44));
    const baseGap = Math.max(3, Math.min(10, baseTitle * 0.16));

    const applyScale = (scale: number) => {
      const titlePx = Math.max(11, baseTitle * scale);
      const subPx = Math.max(9.5, baseSub * scale);
      const modPx = Math.max(8.5, baseMod * scale);
      const gapPx = Math.max(2, baseGap * scale);
      content.style.setProperty('--wbr-title-size', `${titlePx.toFixed(2)}px`);
      content.style.setProperty('--wbr-sub-size', `${subPx.toFixed(2)}px`);
      content.style.setProperty('--wbr-mod-size', `${modPx.toFixed(2)}px`);
      content.style.setProperty('--wbr-gap', `${gapPx.toFixed(2)}px`);
    };

    const fits = () => {
      const rect = content.getBoundingClientRect();
      return (
        content.scrollHeight <= availH - 1 &&
        rect.height <= availH - 1 &&
        content.scrollWidth <= availW + 0.5
      );
    };

    // Fast path: try full size first
    applyScale(1);
    if (fits()) return;

    // Binary search for the largest scale that keeps every line inside the box
    let lo = 0.25;
    let hi = 1;
    applyScale(lo);
    if (!fits()) {
      return;
    }

    for (let i = 0; i < 8; i++) {
      const mid = (lo + hi) / 2;
      applyScale(mid);
      if (fits()) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    applyScale(lo);
  }, []);

  useLayoutEffect(() => {
    fitRuleContent();
  }, [
    fitRuleContent,
    phase,
    displayedRule?.id,
    formattedRuleLabel,
    cleanedRuleSublabel,
    wipeoutMessage,
    waitingForStart,
    customRules.gameMode,
    customRules.globalCategory,
    bannedLettersKey,
  ]);

  useEffect(() => {
    const box = fitBoxRef.current;
    if (!box) return;

    let rafId = 0;
    const scheduleFit = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => fitRuleContent());
    };

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleFit) : null;
    observer?.observe(box);

    let active = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) scheduleFit();
      });
    }

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [fitRuleContent]);

  return (
    <section className="h-[23%] min-h-[144px] sm:h-[24%] sm:min-h-[160px] w-full shrink-0 px-2.5 sm:px-3 py-1 sm:py-2 flex flex-col justify-between gap-1 sm:gap-1.5 relative z-20">
      {/* Main Rule / Prompt Card */}
      <div
        className={`flex-1 min-h-0 w-full rounded-xl border px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex flex-col items-center text-center relative overflow-hidden transition-colors duration-150 ${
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
        <div className="w-full shrink-0 flex items-center justify-between gap-2 text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-purple-200/75 pb-0.5">
          <span className={`min-w-0 truncate ${isLagGrace ? 'text-amber-300' : ''}`}>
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
            <span className="text-[#F6C915] shrink-0 whitespace-nowrap">
              {waitingForStart ? 'READY · PRESS START' : 'PAUSED'}
            </span>
          ) : (
            <span className="font-mono tabular-nums text-amber-200/90 min-w-0 truncate text-right">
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

        {/* Auto-Fitting Rule, Sub-Rule & Modifiers Zone */}
        <div
          ref={fitBoxRef}
          className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden"
        >
          <div
            ref={fitContentRef}
            className="w-full shrink-0 flex flex-col items-center justify-center text-center"
          >
            {/* Giant Unmistakable Rule Prompt */}
            {wipeoutMessage ? (
              <div className="font-display font-black text-[length:var(--wbr-title-size,24px)] leading-[1.08] tracking-tight text-[#F6C915] uppercase w-full [text-wrap:balance] break-words">
                {wipeoutMessage}
              </div>
            ) : phase === 'LOBBY' ? (
              <div className="flex flex-col items-center w-full">
                <div className="font-display font-black text-[length:var(--wbr-title-size,24px)] leading-[1.08] tracking-tight text-white uppercase w-full [text-wrap:balance] break-words">
                  TYPE <span className="text-[#F6C915]">&quot;JOIN&quot;</span> OR ANY WORD!
                </div>
                <p className="text-[length:var(--wbr-sub-size,15px)] font-semibold text-purple-100/92 mt-[var(--wbr-gap,4px)] leading-[1.22] w-full [text-wrap:balance] break-words">
                  {waitingForStart
                    ? 'Holding in Lobby — press Start when ready to begin the countdown'
                    : customRules.gameMode === 'RACE'
                      ? 'Longer words rocket you higher — rear players drop each round!'
                      : 'Comment in TikTok LIVE chat to drop your avatar in the arena'}
                </p>
              </div>
            ) : phase === 'VICTORY' ? (
              <div className="flex flex-col items-center w-full">
                <div className="flex items-center justify-center gap-1.5 font-display font-black text-[length:var(--wbr-title-size,24px)] leading-[1.08] tracking-tight text-[#F6C915] uppercase w-full [text-wrap:balance] break-words">
                  <Sparkles className="w-[0.85em] h-[0.85em] shrink-0" />
                  <span>CHAMPION CROWNED!</span>
                </div>
                <p className="text-[length:var(--wbr-sub-size,15px)] font-semibold text-purple-100/92 mt-[var(--wbr-gap,4px)] leading-[1.22] w-full [text-wrap:balance] break-words">
                  Next round lobby opens automatically
                </p>
              </div>
            ) : displayedRule ? (
              <div className="flex flex-col items-center w-full">
                <div
                  className={`font-display font-black text-[length:var(--wbr-title-size,26px)] leading-[1.08] tracking-tight uppercase w-full [text-wrap:balance] break-words transition-colors duration-75 ${
                    phase === 'WAVE_INTRO'
                      ? 'text-[#F6C915] drop-shadow-[0_0_12px_rgba(246,201,21,0.45)]'
                      : 'text-white'
                  }`}
                >
                  {formattedRuleLabel}
                </div>
                {cleanedRuleSublabel && (
                  <p className="text-[length:var(--wbr-sub-size,16px)] font-bold text-[#F5EAFF] mt-[var(--wbr-gap,4px)] leading-[1.22] w-full [text-wrap:balance] break-words">
                    {cleanedRuleSublabel}
                  </p>
                )}
              </div>
            ) : null}

            {/* Active Custom Rules Modifiers Strip */}
            {hasModifiers && (
              <div className="mt-[var(--wbr-gap,4px)] flex items-center justify-center gap-x-2.5 gap-y-0.5 text-[length:var(--wbr-mod-size,12px)] font-extrabold uppercase tracking-wide text-purple-100 flex-wrap w-full leading-tight">
                {customRules.globalCategory !== 'ALL' && (
                  <span className="flex items-center gap-1 text-[#F6C915]">
                    <Tag className="w-[1em] h-[1em] shrink-0" />
                    {CATEGORY_LABELS[customRules.globalCategory]}
                  </span>
                )}
                {customRules.bannedLetters.length > 0 && (
                  <span className="flex items-center gap-1 text-[#FF2A6D] break-words max-w-full">
                    <Ban className="w-[1em] h-[1em] shrink-0" />
                    BANNED: {customRules.bannedLetters.join(', ')}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* High-Tension Fuse Countdown Bar */}
      <div className="flex items-center gap-2 sm:gap-2.5 px-0.5 sm:px-1 shrink-0">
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
