import { useEffect, useMemo, useRef } from 'react';
import { Coins, Crown, Eye, Flag, Play, RotateCcw, Settings2, Skull, Swords, Trophy } from 'lucide-react';
import { DecoratedAvatar } from '@/components/decorated-avatar';
import { SmoothMarquee } from '@/components/smooth-marquee';
import { AvatarHatOverlay, getTrailRingAccent } from '../wbr/components/CosmeticPreview';
import { generateProfilePicture } from '../wbr/data/avatarGenerator';
import { PhysicsArenaEngine } from '../wbr/engine/physicsArena';
import { soundEngine } from '../wbr/engine/soundEngine';
import { ArenaFeedbackEvent, GameMode, GamePhase, Player, WordFlashEvent } from '../wbr/types/game';
import { SoloMatchSummary } from './types';

interface SoloArenaCanvasProps {
  players: Player[];
  humanPlayerId: string;
  wave: number;
  phase: GamePhase;
  gameMode: GameMode;
  raceElimPercent: number;
  timeRemaining: number;
  feedbackEvent: ArenaFeedbackEvent | null;
  wordFlashes: WordFlashEvent[];
  waveEliminatedPlayers: Player[];
  champion: Player | null;
  wipeoutMessage: string | null;
  matchSummary: SoloMatchSummary | null;
  spectatingBots: boolean;
  onPlayAgain: () => void;
  onOpenSetup: () => void;
  onSpectateBots: () => void;
}

export function SoloArenaCanvas({
  players,
  humanPlayerId,
  wave,
  phase,
  gameMode,
  raceElimPercent,
  timeRemaining,
  feedbackEvent,
  wordFlashes,
  waveEliminatedPlayers,
  champion,
  wipeoutMessage,
  matchSummary,
  spectatingBots,
  onPlayAgain,
  onOpenSetup,
  onSpectateBots,
}: SoloArenaCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PhysicsArenaEngine | null>(null);
  const lastFeedbackTsRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = new PhysicsArenaEngine(canvas, false, () => {
      soundEngine.playExplosion();
    });
    engineRef.current = engine;
    engine.start();

    let resizeRafId = 0;
    const resizeObserver = new ResizeObserver(() => {
      if (resizeRafId) return;
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = 0;
        engine.resize();
      });
    });
    resizeObserver.observe(container);

    return () => {
      if (resizeRafId) {
        cancelAnimationFrame(resizeRafId);
        resizeRafId = 0;
      }
      resizeObserver.disconnect();
      engine.stop();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setGameMode(gameMode, raceElimPercent);
  }, [gameMode, raceElimPercent]);

  useEffect(() => {
    engineRef.current?.setPhaseState(phase, timeRemaining);
  }, [phase, timeRemaining]);

  useEffect(() => {
    engineRef.current?.syncPlayers(players);
  }, [players]);

  useEffect(() => {
    if (!feedbackEvent || !engineRef.current) return;
    if (feedbackEvent.timestamp === lastFeedbackTsRef.current) return;
    lastFeedbackTsRef.current = feedbackEvent.timestamp;
    const engine = engineRef.current;

    switch (feedbackEvent.type) {
      case 'SAFE':
        if (feedbackEvent.playerId && feedbackEvent.text) {
          engine.triggerSafeWord(feedbackEvent.playerId, feedbackEvent.text);
        }
        break;
      case 'RACE_CLIMB':
        if (feedbackEvent.playerId && feedbackEvent.text) {
          engine.triggerRaceClimb(
            feedbackEvent.playerId,
            feedbackEvent.text,
            feedbackEvent.distanceDelta ?? 0
          );
        }
        break;
      case 'TAKEN':
        if (feedbackEvent.playerId) {
          engine.triggerFeedback(feedbackEvent.playerId, 'TAKEN!', '#F6C915');
        }
        break;
      case 'INVALID':
        if (feedbackEvent.playerId) {
          engine.triggerFeedback(feedbackEvent.playerId, 'INVALID!', '#FF2A6D');
        }
        break;
      case 'BANNED':
        if (feedbackEvent.playerId) {
          engine.triggerFeedback(
            feedbackEvent.playerId,
            feedbackEvent.text || 'BANNED!',
            '#FF2A6D'
          );
        }
        break;
      case 'BATTLE':
        if (feedbackEvent.playerIds && feedbackEvent.playerIds.length > 0) {
          engine.startBattleSequence(feedbackEvent.playerIds, 2.2);
        }
        break;
      case 'RACE_ELIM':
        if (feedbackEvent.playerIds && feedbackEvent.playerIds.length > 0) {
          engine.startRaceEliminationSequence(feedbackEvent.playerIds, 1.6);
        }
        break;
      case 'ELIMINATE':
        if (feedbackEvent.playerIds && feedbackEvent.playerIds.length > 0) {
          engine.triggerEliminations(feedbackEvent.playerIds);
        }
        break;
      case 'REVIVE':
        engine.triggerReviveFlash();
        break;
      case 'VICTORY':
        engine.triggerVictoryBurst();
        break;
      default:
        break;
    }
  }, [feedbackEvent]);

  const aliveCount = players.filter((p) => p.alive).length;
  const knockedOutPlayers = useMemo(
    () =>
      players
        .filter((p) => !p.alive)
        .sort((a, b) => (b.eliminatedAt || 0) - (a.eliminatedAt || 0)),
    [players]
  );

  const flashBySlot = useMemo(() => {
    const slots: Array<WordFlashEvent | null> = Array(10).fill(null);
    for (const item of wordFlashes) {
      if (item.slot >= 0 && item.slot < 10) {
        slots[item.slot] = item;
      }
    }
    return slots;
  }, [wordFlashes]);

  const memorialLayout = useMemo(() => {
    const count = waveEliminatedPlayers.length;
    if (count <= 1) {
      return {
        compactRow: false,
        gridClass: 'grid-cols-1 max-w-[180px] gap-1.5',
        cardClass: 'px-2.5 py-2 rounded-xl',
        avatarClass: 'w-11 h-11 border-2',
        nameClass: 'mt-1.5 text-xs',
      };
    }
    if (count <= 4) {
      return {
        compactRow: false,
        gridClass: 'grid-cols-2 gap-1.5',
        cardClass: 'px-2 py-1.5 rounded-xl',
        avatarClass: 'w-9 h-9 border-2',
        nameClass: 'mt-1 text-[11px]',
      };
    }
    if (count <= 9) {
      return {
        compactRow: false,
        gridClass: 'grid-cols-3 gap-1.5',
        cardClass: 'px-1.5 py-1 rounded-xl',
        avatarClass: 'w-7 h-7 border-2',
        nameClass: 'mt-1 text-[9.5px]',
      };
    }
    return {
      compactRow: true,
      gridClass: 'grid-cols-3 gap-1',
      cardClass: 'px-1.5 py-0.5 rounded-lg gap-1.5',
      avatarClass: 'w-4 h-4 border',
      nameClass: 'text-[9.5px] leading-tight',
    };
  }, [waveEliminatedPlayers.length]);

  const showSummaryModal = Boolean(matchSummary && !spectatingBots);

  return (
    <div
      ref={containerRef}
      className="flex-1 min-h-0 w-full px-1.5 sm:px-2 py-0.5 relative overflow-hidden"
    >
      <div className="relative w-full h-full overflow-hidden">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />
      </div>

      {/* Race mode flashed words */}
      {gameMode === 'RACE' &&
        phase === 'ACTIVE_WAVE' &&
        wordFlashes.length > 0 &&
        !showSummaryModal && (
          <div
            className={`absolute inset-x-2 top-1.5 ${
              knockedOutPlayers.length > 0 ? 'bottom-9' : 'bottom-1.5'
            } z-20 grid grid-cols-2 grid-rows-5 gap-1 items-center pointer-events-none`}
          >
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((slotIndex) => {
              const flash = flashBySlot[slotIndex];
              if (!flash) return <div key={`empty-${slotIndex}`} className="min-w-0" />;
              return (
                <div
                  key={flash.id}
                  className="flex items-center gap-1.5 min-w-0 rounded-xl bg-[#091D14]/88 border border-[#F6C915]/85 px-2 py-0.5 shadow-md overflow-hidden"
                >
                  <img
                    src={flash.avatarUrl || generateProfilePicture(flash.username)}
                    alt={flash.username}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover border-2 shrink-0"
                    style={{ borderColor: flash.color || '#F6C915' }}
                  />
                  <div className="min-w-0 text-left leading-tight flex-1">
                    <div className="text-[9px] font-bold text-emerald-100/85 truncate">
                      {flash.username}
                    </div>
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="font-display font-black text-xs leading-tight tracking-wide text-[#F6C915] uppercase truncate">
                        {flash.word}
                      </span>
                      {typeof flash.distanceDelta === 'number' && flash.distanceDelta > 0 && (
                        <span className="font-mono text-[9.5px] font-extrabold text-emerald-300 shrink-0 tabular-nums">
                          +{flash.distanceDelta}m
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      {/* Elimination phase banner */}
      {phase === 'ELIMINATION' &&
        !wipeoutMessage &&
        waveEliminatedPlayers.length > 0 &&
        !showSummaryModal && (
          <div className="absolute inset-x-3 top-2 z-20 flex justify-center pointer-events-none">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#290814]/92 border border-[#FF2A6D] px-3 py-1 shadow-lg">
              {gameMode === 'RACE' ? (
                <Flag className="w-3.5 h-3.5 text-[#FF2A6D] shrink-0" />
              ) : (
                <Swords className="w-3.5 h-3.5 text-[#FF2A6D] shrink-0" />
              )}
              <span className="font-display font-black text-xs tracking-wider uppercase text-white">
                {gameMode === 'RACE'
                  ? `REAR CUTOFF · ${waveEliminatedPlayers.length} DROPPED`
                  : `ARENA CLASH · ${waveEliminatedPlayers.length} KNOCKED OUT`}
              </span>
            </div>
          </div>
        )}

      {/* Brief In Memoriam card between waves */}
      {phase === 'MEMORIAL' && waveEliminatedPlayers.length > 0 && !showSummaryModal && (
        <div
          className={`absolute inset-x-2 top-1.5 ${
            knockedOutPlayers.length > 0 ? 'bottom-9' : 'bottom-1.5'
          } z-20 flex items-center justify-center pointer-events-none`}
        >
          <div className="w-full max-h-full rounded-2xl bg-[#0A1F16]/96 border-2 border-[#FF2A6D]/80 px-2.5 py-2 shadow-2xl flex flex-col items-center overflow-hidden">
            <div className="flex items-center justify-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#FF2A6D] shrink-0">
              <Skull className="w-3.5 h-3.5 shrink-0" />
              <span>
                {gameMode === 'RACE'
                  ? `REAR PACK DROPPED · ROUND ${wave}`
                  : `KNOCKED OUT · WAVE ${wave}`}
              </span>
            </div>
            <div className="font-display font-black text-base leading-tight text-white uppercase tracking-tight mt-0.5 shrink-0">
              {waveEliminatedPlayers.length}{' '}
              {waveEliminatedPlayers.length === 1 ? 'PLAYER' : 'PLAYERS'} OUT
            </div>

            <div
              className={`mt-1.5 w-full flex-1 min-h-0 grid content-center overflow-hidden ${memorialLayout.gridClass}`}
            >
              {waveEliminatedPlayers.map((p) => {
                const isMe = p.id === humanPlayerId;
                return memorialLayout.compactRow ? (
                  <div
                    key={p.id}
                    className={`flex items-center border min-w-0 ${memorialLayout.cardClass} ${
                      isMe
                        ? 'bg-[#3D0D1D] border-[#F6C915]'
                        : 'bg-[#122D21]/90 border-[#FF2A6D]/45'
                    }`}
                  >
                    <DecoratedAvatar
                      src={p.avatarUrl}
                      fallbackSrc={generateProfilePicture(p.username)}
                      handle={p.username}
                      displayName={p.username}
                      alt={p.username}
                      sizeClass={memorialLayout.avatarClass}
                      borderClass="border-[#FF2A6D]/80"
                      imgClassName="grayscale opacity-90"
                      hatScale={1.08}
                    />
                    <span className={`font-bold text-rose-100 truncate min-w-0 ${memorialLayout.nameClass}`}>
                      {isMe ? `${p.username} (You)` : p.username}
                    </span>
                  </div>
                ) : (
                  <div
                    key={p.id}
                    className={`flex flex-col items-center justify-center border text-center min-w-0 ${memorialLayout.cardClass} ${
                      isMe
                        ? 'bg-[#3D0D1D] border-[#F6C915]'
                        : 'bg-[#122D21]/90 border-[#FF2A6D]/45'
                    }`}
                  >
                    <DecoratedAvatar
                      src={p.avatarUrl}
                      fallbackSrc={generateProfilePicture(p.username)}
                      handle={p.username}
                      displayName={p.username}
                      alt={p.username}
                      sizeClass={memorialLayout.avatarClass}
                      borderClass="border-[#FF2A6D]/80"
                      imgClassName="grayscale opacity-90"
                      hatScale={1.06}
                    />
                    <span className={`font-bold text-rose-100 truncate max-w-full ${memorialLayout.nameClass}`}>
                      {isMe ? `${p.username} (You)` : p.username}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-1.5 text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-100/75 shrink-0">
              {aliveCount <= 1
                ? 'Crowning champion...'
                : `Next wave in ${Math.max(1, Math.ceil(timeRemaining))}s...`}
            </div>
          </div>
        </div>
      )}

      {/* Wipeout revive overlay */}
      {wipeoutMessage && !showSummaryModal && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-4 z-20">
          <div className="bg-[#0B2218]/95 border-2 border-[#F6C915] rounded-2xl px-5 py-3.5 text-center shadow-lg">
            <div className="flex items-center justify-center gap-1.5 text-[#F6C915] text-xs font-extrabold uppercase tracking-widest">
              <RotateCcw className="w-4 h-4" />
              <span>EMERGENCY SAVE</span>
            </div>
            <p className="font-display font-black text-xl text-white uppercase tracking-tight mt-0.5">
              {wipeoutMessage}
            </p>
          </div>
        </div>
      )}

      {/* Spectator Mode Victory Banner (when player watched bots finish) */}
      {phase === 'VICTORY' && champion && spectatingBots && (
        <div className="absolute inset-x-4 bottom-11 flex flex-col items-center z-30">
          <div className="bg-[#0A2218]/96 border-2 border-[#F6C915] rounded-2xl px-4 py-3 text-center shadow-2xl flex flex-col items-center max-w-[320px] w-full">
            <div className="flex items-center justify-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#F6C915]">
              <Crown className="w-3.5 h-3.5" />
              <span>BOT CHAMPION</span>
            </div>
            <div className="flex items-center justify-center gap-2.5 mt-1.5">
              {(() => {
                const champTrail = getTrailRingAccent(champion.loadout?.trail);
                return (
                  <div
                    className="relative w-9 h-9 rounded-full border-2 shrink-0"
                    style={{
                      borderColor: champTrail ? champTrail.ringColor : '#F6C915',
                      boxShadow: champTrail ? `0 0 10px ${champTrail.glowColor}` : undefined,
                    }}
                  >
                    <img
                      src={champion.avatarUrl || generateProfilePicture(champion.username)}
                      alt={champion.username}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-full object-cover"
                    />
                    <AvatarHatOverlay hat={champion.loadout?.hat} />
                  </div>
                );
              })()}
              <div className="font-display font-black text-xl leading-tight text-white">
                {champion.username}
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 w-full">
              <button
                type="button"
                onClick={onPlayAgain}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] text-[#081A12] font-extrabold text-xs py-2 px-3 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={onOpenSetup}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#133827] hover:bg-[#1B4A35] border border-[#F6C915]/40 text-emerald-50 font-bold text-xs py-2 px-3 transition-colors cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Setup</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Match Result Summary Modal (Victory or Player Eliminated) */}
      {showSummaryModal && matchSummary && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-3 bg-[#05120C]/78 backdrop-blur-[3px]">
          <div className="w-full max-w-[350px] rounded-2xl bg-[#0A2218]/98 border-2 border-[#F6C915]/85 p-4 text-center shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
            <div
              className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[0.18em] ${
                matchSummary.outcome === 'VICTORY' ? 'text-[#F6C915]' : 'text-[#FF2A6D]'
              }`}
            >
              {matchSummary.outcome === 'VICTORY' ? (
                <>
                  <Trophy className="w-4 h-4" />
                  <span>SOLE SURVIVOR</span>
                </>
              ) : (
                <>
                  <Skull className="w-4 h-4" />
                  <span>KNOCKED OUT</span>
                </>
              )}
            </div>

            <h2 className="font-display font-black text-2xl sm:text-[26px] text-white uppercase tracking-tight mt-1">
              {matchSummary.outcome === 'VICTORY'
                ? 'You Won!'
                : `Finished #${matchSummary.placement} of ${matchSummary.totalPlayers}`}
            </h2>

            <p className="text-xs text-emerald-100/80 mt-1">
              {matchSummary.outcome === 'VICTORY'
                ? `Outlasted ${matchSummary.totalPlayers - 1} ${
                    matchSummary.totalPlayers - 1 === 1 ? 'bot' : 'bots'
                  } across ${matchSummary.wavesSurvived} ${
                    matchSummary.wavesSurvived === 1 ? 'wave' : 'waves'
                  }.`
                : matchSummary.championName
                  ? `${matchSummary.championName} took the crown on wave ${matchSummary.wavesSurvived}.`
                  : `Eliminated on wave ${matchSummary.wavesSurvived}.`}
            </p>

            {/* Clean unboxed summary stats */}
            <div className="mt-3.5 pt-3 border-t border-white/10 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="font-mono font-black text-lg text-[#F6C915] tabular-nums">
                  #{matchSummary.placement}
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/65">
                  Place
                </div>
              </div>
              <div>
                <div className="font-mono font-black text-lg text-white tabular-nums">
                  {matchSummary.wordsSubmitted.length}
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/65">
                  Words
                </div>
              </div>
              <div>
                <div className="font-mono font-black text-lg text-emerald-300 tabular-nums">
                  {matchSummary.wavesSurvived}
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/65">
                  Waves
                </div>
              </div>
            </div>

            {matchSummary.coinsEarned > 0 && (
              <div className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F6C915]/14 border border-[#F6C915]/45 px-3 py-1.5 text-xs font-extrabold text-[#F6C915]">
                <Coins className="w-3.5 h-3.5 shrink-0" />
                <span className="tabular-nums">+{matchSummary.coinsEarned.toLocaleString()} Fuse Coins</span>
                {matchSummary.victoryBonusCoins > 0 && (
                  <span className="text-[10.5px] font-bold text-emerald-200/90">
                    (incl. +{matchSummary.victoryBonusCoins}c win)
                  </span>
                )}
              </div>
            )}

            {matchSummary.longestWord && (
              <div className="mt-2.5 text-[11px] font-semibold text-emerald-100/80">
                Best Word:{' '}
                <span className="font-mono font-extrabold text-[#F6C915] uppercase">
                  {matchSummary.longestWord}
                </span>
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={onPlayAgain}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] text-[#081A12] font-black text-sm py-2.5 px-4 transition-colors cursor-pointer shadow-md"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play Again</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenSetup}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#133827] hover:bg-[#1B4A35] border border-[#F6C915]/35 text-emerald-50 font-bold text-xs py-2 px-3 transition-colors cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>Bot Options</span>
                </button>

                {matchSummary.outcome === 'ELIMINATED' && aliveCount > 1 && (
                  <button
                    type="button"
                    onClick={onSpectateBots}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#133827] hover:bg-[#1B4A35] border border-emerald-400/35 text-emerald-200 font-bold text-xs py-2 px-3 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Watch Bots</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Knocked-Out Marquee */}
      {knockedOutPlayers.length > 0 && (
        <div className="absolute inset-x-2 bottom-1 z-20 pointer-events-none">
          <div className="flex items-center gap-1.5 rounded-lg bg-[#081912]/92 border border-[#FF2A6D]/45 px-2 py-1 overflow-hidden">
            <span className="inline-flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider text-[#FF2A6D] shrink-0 whitespace-nowrap pr-1 border-r border-white/10">
              <Skull className="w-3 h-3 shrink-0" />
              <span>OUT ({knockedOutPlayers.length})</span>
            </span>
            <div className="flex-1 min-w-0 overflow-hidden">
              <SmoothMarquee
                items={knockedOutPlayers}
                getItemKey={(p) => `${p.id}-${p.eliminatedAt || 0}`}
                speedPxPerSec={42}
                gapPx={12}
                heightClassName="h-[22px]"
                order="newest-first"
                ariaLabel="Knocked out players marquee"
                renderItem={(p) => (
                  <span className="inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                    <DecoratedAvatar
                      src={p.avatarUrl}
                      fallbackSrc={generateProfilePicture(p.username)}
                      handle={p.username}
                      displayName={p.username}
                      alt={p.username}
                      sizeClass="w-4 h-4"
                      borderClass="border border-[#FF2A6D]/60"
                      imgClassName="grayscale opacity-80"
                      hatScale={1.15}
                    />
                    <span className="text-[10.5px] font-bold text-rose-200/85 line-through decoration-[#FF2A6D]/80">
                      {p.id === humanPlayerId ? `${p.username} (You)` : p.username}
                    </span>
                    {p.eliminatedWave && (
                      <span className="font-mono text-[9px] font-bold text-[#FF2A6D]/80">
                        W{p.eliminatedWave}
                      </span>
                    )}
                    <span className="text-emerald-400/40 text-[10px]">·</span>
                  </span>
                )}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
