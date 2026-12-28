import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { Flame, Sparkles, Tag, Timer } from 'lucide-react';
import { CATEGORY_LABELS } from '../wbr/data/dictionary';
import { CustomGameRules, GamePhase, PromptRule } from '../wbr/types/game';

interface SoloCommandDeckProps {
  phase: GamePhase;
  wave: number;
  currentRule: PromptRule | null;
  spinDisplayRule: PromptRule | null;
  timeRemaining: number;
  totalPhaseDuration: number;
  customRules: CustomGameRules;
  isPaused: boolean;
  wipeoutMessage: string | null;
  difficultyLabel: string;
}

export function SoloCommandDeck({
  phase,
  wave,
  currentRule,
  spinDisplayRule,
  timeRemaining,
  totalPhaseDuration,
  customRules,
  isPaused,
  wipeoutMessage,
  difficultyLabel,
}: SoloCommandDeckProps) {
  const fitBoxRef = useRef<HTMLDivElement | null>(null);
  const fitContentRef = useRef<HTMLDivElement | null>(null);

  const ratio =
    totalPhaseDuration > 0
      ? Math.max(0, Math.min(1, timeRemaining / totalPhaseDuration))
      : 0;

  const isActiveWave = phase === 'ACTIVE_WAVE';
  const isDanger = isActiveWave && timeRemaining <= 3.05 && timeRemaining > 0;
  const isWarning = isActiveWave && timeRemaining <= 6.0 && timeRemaining > 3.05;
  const isRuleLockedInIntro =
    phase === 'WAVE_INTRO' && !!currentRule && spinDisplayRule?.id === currentRule.id;

  let fuseBarColor = 'bg-[#F6C915]';
  let timerTextColor = 'text-[#F6C915]';
  let sparkColor = '#F6C915';

  if (phase === 'VICTORY') {
    fuseBarColor = 'bg-[#F6C915]';
    timerTextColor = 'text-[#F6C915]';
    sparkColor = '#F6C915';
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

  const tierLabel =
    wave >= 8
      ? `OVERDRIVE · WAVE ${wave}`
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

    const baseTitle = Math.min(40, Math.max(19, availW * 0.072));
    const baseSub = Math.min(23, Math.max(13, baseTitle * 0.58));
    const baseMod = Math.min(15, Math.max(10.5, baseTitle * 0.4));
    const baseGap = Math.max(3, Math.min(8, baseTitle * 0.14));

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

    applyScale(1);
    if (fits()) return;

    let lo = 0.25;
    let hi = 1;
    applyScale(lo);
    if (!fits()) return;

    for (let i = 0; i < 8; i++) {
      const mid = (lo + hi) / 2;
      applyScale(mid);
      if (fits()) lo = mid;
      else hi = mid;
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
    customRules.gameMode,
    customRules.globalCategory,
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
    <section className="h-[136px] sm:h-[152px] w-full shrink-0 px-2.5 sm:px-3 py-1.5 flex flex-col justify-between gap-1.5 relative z-20">
      <div
        className={`flex-1 min-h-0 w-full rounded-xl border px-3 py-1.5 flex flex-col items-center text-center relative overflow-hidden transition-colors duration-150 ${
          isDanger
            ? 'bg-[#360A1D] border-[#FF2A6D] wbr-danger-pulse'
            : phase === 'VICTORY'
              ? 'bg-[#2C1C08] border-[#F6C915]/90'
              : 'bg-[#0C261B]/95 border-[#D4A437]/45'
        }`}
      >
        {/* Top micro-meta row */}
        <div className="w-full shrink-0 flex items-center justify-between gap-2 text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-emerald-100/75 pb-0.5">
          <span className="min-w-0 truncate">
            {phase === 'LOBBY'
              ? `SOLO VS BOTS · ${difficultyLabel.toUpperCase()}`
              : phase === 'WAVE_INTRO'
                ? isRuleLockedInIntro
                  ? `${customRules.gameMode === 'RACE' ? 'ROUND' : 'WAVE'} ${wave} LOCKED · GET READY!`
                  : `ROLLING ${customRules.gameMode === 'RACE' ? 'ROUND' : 'WAVE'} ${wave} RULE...`
                : phase === 'ELIMINATION'
                  ? customRules.gameMode === 'RACE'
                    ? 'REAR CUTOFF · SLOWEST DROPPED!'
                    : 'ARENA CLASH · KNOCKOUT!'
                  : phase === 'MEMORIAL'
                    ? customRules.gameMode === 'RACE'
                      ? 'REAR PACK DROPPED'
                      : 'FALLEN CONTENDERS'
                    : phase === 'VICTORY'
                      ? customRules.gameMode === 'RACE'
                        ? 'RACE CHAMPION CROWNED'
                        : 'SOLE SURVIVOR CROWNED'
                      : tierLabel}
          </span>
          {isPaused ? (
            <span className="text-[#F6C915] shrink-0 whitespace-nowrap">PAUSED</span>
          ) : (
            <span className="font-mono tabular-nums text-amber-200/90 min-w-0 truncate text-right">
              {phase === 'ACTIVE_WAVE'
                ? customRules.gameMode === 'RACE'
                  ? 'LONGER WORDS CLIMB HIGHER'
                  : 'TYPE 1 UNIQUE WORD · BEAT THE FUSE'
                : `${difficultyLabel.toUpperCase()} BOTS`}
            </span>
          )}
        </div>

        {/* Auto-fitting prompt text */}
        <div
          ref={fitBoxRef}
          className="flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden"
        >
          <div
            ref={fitContentRef}
            className="w-full shrink-0 flex flex-col items-center justify-center text-center"
          >
            {wipeoutMessage ? (
              <div className="font-display font-black text-[length:var(--wbr-title-size,22px)] leading-[1.08] tracking-tight text-[#F6C915] uppercase w-full [text-wrap:balance] break-words">
                {wipeoutMessage}
              </div>
            ) : phase === 'LOBBY' ? (
              <div className="flex flex-col items-center w-full">
                <div className="font-display font-black text-[length:var(--wbr-title-size,22px)] leading-[1.08] tracking-tight text-white uppercase w-full [text-wrap:balance]">
                  OUTLAST THE <span className="text-[#F6C915]">BOTS</span>
                </div>
                <p className="text-[length:var(--wbr-sub-size,14px)] font-semibold text-emerald-100/90 mt-[var(--wbr-gap,4px)] leading-[1.22] w-full [text-wrap:balance]">
                  {customRules.gameMode === 'RACE'
                    ? 'Submit longer words to climb above the cutoff line each round'
                    : 'Type one valid unique word per wave before the fuse hits zero'}
                </p>
              </div>
            ) : phase === 'VICTORY' ? (
              <div className="flex flex-col items-center w-full">
                <div className="flex items-center justify-center gap-1.5 font-display font-black text-[length:var(--wbr-title-size,22px)] leading-[1.08] tracking-tight text-[#F6C915] uppercase w-full">
                  <Sparkles className="w-[0.85em] h-[0.85em] shrink-0" />
                  <span>MATCH COMPLETE!</span>
                </div>
              </div>
            ) : displayedRule ? (
              <div className="flex flex-col items-center w-full">
                <div
                  className={`font-display font-black text-[length:var(--wbr-title-size,24px)] leading-[1.08] tracking-tight uppercase w-full [text-wrap:balance] break-words transition-colors duration-75 ${
                    phase === 'WAVE_INTRO'
                      ? 'text-[#F6C915] drop-shadow-[0_0_12px_rgba(246,201,21,0.45)]'
                      : 'text-white'
                  }`}
                >
                  {formattedRuleLabel}
                </div>
                {cleanedRuleSublabel && (
                  <p className="text-[length:var(--wbr-sub-size,15px)] font-bold text-emerald-50/95 mt-[var(--wbr-gap,4px)] leading-[1.22] w-full [text-wrap:balance] break-words">
                    {cleanedRuleSublabel}
                  </p>
                )}
              </div>
            ) : null}

            {customRules.globalCategory !== 'ALL' && (
              <div className="mt-[var(--wbr-gap,4px)] flex items-center justify-center gap-1 text-[length:var(--wbr-mod-size,11px)] font-extrabold uppercase tracking-wide text-[#F6C915] leading-tight">
                <Tag className="w-[1em] h-[1em] shrink-0" />
                <span>{CATEGORY_LABELS[customRules.globalCategory]}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Fuse Countdown Bar */}
      <div className="flex items-center gap-2 px-0.5 shrink-0">
        <div className="flex items-center gap-1 shrink-0 min-w-[60px]">
          {isDanger ? (
            <Flame className="w-3.5 h-3.5 text-[#FF2A6D] shrink-0" />
          ) : (
            <Timer className={`w-3.5 h-3.5 shrink-0 ${timerTextColor}`} />
          )}
          <span
            className={`font-mono tabular-nums font-extrabold text-[15px] leading-none ${timerTextColor}`}
          >
            {Math.max(0, timeRemaining).toFixed(1)}s
          </span>
        </div>

        <div className="flex-1 h-2.5 rounded-full bg-[#091E15] border border-[#D4A437]/35 relative overflow-visible">
          <div
            className={`h-full rounded-full transition-[width,background-color] duration-75 ${fuseBarColor}`}
            style={{
              width: `${Math.max(0, Math.min(100, ratio * 100))}%`,
              boxShadow: `0 0 10px ${sparkColor}`,
            }}
          />
          {ratio > 0.01 && !isPaused && phase !== 'LOBBY' && (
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
