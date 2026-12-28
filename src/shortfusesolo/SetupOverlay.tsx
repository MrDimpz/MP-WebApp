import { Bomb, Bot, Flag, Gauge, Play, Sparkles, Swords, Tag, Trophy, User, X } from 'lucide-react';
import { CATEGORY_LABELS } from '../wbr/data/dictionary';
import { GlobalWordCategory } from '../wbr/types/game';
import {
  BotDifficulty,
  DIFFICULTY_PRESETS,
  FUSE_PACE_PRESETS,
  FusePace,
  SOLO_VICTORY_COINS,
  SOLO_WORD_COINS,
  SoloMatchConfig,
  SoloStats,
} from './types';

interface SetupOverlayProps {
  config: SoloMatchConfig;
  defaultPlayerName: string;
  stats: SoloStats;
  canResume: boolean;
  onChangeConfig: (next: SoloMatchConfig) => void;
  onStartMatch: () => void;
  onResume?: () => void;
}

const BOT_PRESETS = [3, 7, 15, 24, 39];
const DIFFICULTY_ORDER: BotDifficulty[] = ['easy', 'medium', 'hard', 'expert'];
const PACE_ORDER: FusePace[] = ['relaxed', 'standard', 'fast', 'blitz'];

export function SetupOverlay({
  config,
  defaultPlayerName,
  stats,
  canResume,
  onChangeConfig,
  onStartMatch,
  onResume,
}: SetupOverlayProps) {
  const activeDiff = DIFFICULTY_PRESETS[config.difficulty];

  const update = <K extends keyof SoloMatchConfig>(key: K, value: SoloMatchConfig[K]) => {
    onChangeConfig({ ...config, [key]: value });
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center p-2.5 sm:p-4 bg-[#04110B]/88 backdrop-blur-md">
      <div className="w-full max-w-[460px] max-h-full rounded-2xl bg-[#092016] border-2 border-[#D4A437]/80 shadow-[0_24px_64px_rgba(0,0,0,0.72)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-[#0D2B1E] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#F6C915] via-[#F59E0B] to-[#D4A437] flex items-center justify-center shrink-0 shadow">
              <Bomb className="w-4.5 h-4.5 text-[#091F16] stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-black text-base sm:text-lg text-white uppercase tracking-tight leading-none">
                SHORT <span className="text-[#F6C915]">FUSE</span>{' '}
                <span className="text-emerald-300 text-xs font-extrabold">SOLO</span>
              </h2>
              <p className="text-[11px] text-emerald-100/75 mt-0.5 truncate">
                +{SOLO_WORD_COINS}c/word · +{SOLO_VICTORY_COINS}c win (50% solo rate)
              </p>
            </div>
          </div>
          {canResume && onResume && (
            <button
              type="button"
              onClick={onResume}
              aria-label="Close setup and resume match"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-50 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Scrollable Config Form */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 space-y-4 wbr-thin-scroll">
          {/* Compact Career Stats (if played) */}
          {stats.gamesPlayed > 0 && (
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-emerald-100/85 pb-3 border-b border-white/10">
              <span className="inline-flex items-center gap-1.5 text-[#F6C915] font-extrabold">
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                <span>{stats.wins} {stats.wins === 1 ? 'Win' : 'Wins'}</span>
              </span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span>Best Streak {stats.bestStreak}</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span>Best Wave {stats.bestWave}</span>
              <span className="text-white/30" aria-hidden="true">·</span>
              <span>{stats.wordsSolved} Words</span>
            </div>
          )}

          {/* Game Mode */}
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-200/80 mb-1.5">
              Game Mode
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => update('gameMode', 'BATTLE')}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                  config.gameMode === 'BATTLE'
                    ? 'bg-[#17422E] border-[#F6C915] text-white'
                    : 'bg-[#0D271C] border-white/12 text-emerald-100/75 hover:border-white/25'
                }`}
              >
                <Swords className="w-4 h-4 text-[#F6C915] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold leading-tight">Fight Arena</div>
                  <div className="text-[10px] text-emerald-100/65 truncate">1 safe word per wave</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => update('gameMode', 'RACE')}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                  config.gameMode === 'RACE'
                    ? 'bg-[#17422E] border-[#F6C915] text-white'
                    : 'bg-[#0D271C] border-white/12 text-emerald-100/75 hover:border-white/25'
                }`}
              >
                <Flag className="w-4 h-4 text-[#F6C915] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold leading-tight">Climb Race</div>
                  <div className="text-[10px] text-emerald-100/65 truncate">Longer words climb higher</div>
                </div>
              </button>
            </div>
          </div>

          {/* Number of Bots */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="solo-bot-count"
                className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-200/80"
              >
                <Bot className="w-3.5 h-3.5 text-[#F6C915]" />
                <span>Bot Opponents</span>
              </label>
              <span className="font-mono font-black text-sm text-[#F6C915] tabular-nums">
                {config.botCount} {config.botCount === 1 ? 'Bot' : 'Bots'}{' '}
                <span className="text-[10.5px] font-semibold text-emerald-100/65">
                  ({config.botCount + 1} total)
                </span>
              </span>
            </div>

            <input
              id="solo-bot-count"
              type="range"
              min={1}
              max={49}
              step={1}
              value={config.botCount}
              onChange={(e) => update('botCount', Number(e.target.value))}
              className="w-full accent-[#F6C915] cursor-pointer"
            />

            <div className="mt-1.5 grid grid-cols-5 gap-1.5">
              {BOT_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => update('botCount', n)}
                  className={`py-1 rounded-lg text-xs font-extrabold tabular-nums border transition-colors cursor-pointer ${
                    config.botCount === n
                      ? 'bg-[#F6C915] border-[#F6C915] text-[#081B12]'
                      : 'bg-[#0D271C] border-white/12 text-emerald-100/80 hover:border-[#F6C915]/50'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* Bot Difficulty */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-200/80">
                <Sparkles className="w-3.5 h-3.5 text-[#F6C915]" />
                <span>Bot Difficulty</span>
              </span>
              <span
                className="text-[11px] font-extrabold uppercase"
                style={{ color: activeDiff.accentColor }}
              >
                {activeDiff.label}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {DIFFICULTY_ORDER.map((diffId) => {
                const preset = DIFFICULTY_PRESETS[diffId];
                const selected = config.difficulty === diffId;
                return (
                  <button
                    key={diffId}
                    type="button"
                    onClick={() => update('difficulty', diffId)}
                    className={`py-2 px-1.5 rounded-xl border text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-[#17422E] text-white'
                        : 'bg-[#0D271C] border-white/12 text-emerald-100/75 hover:border-white/25'
                    }`}
                    style={
                      selected
                        ? {
                            borderColor: preset.accentColor,
                            boxShadow: `0 0 0 1px ${preset.accentColor}`,
                          }
                        : undefined
                    }
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-emerald-100/70 mt-1.5 leading-snug">
              {activeDiff.tagline}
            </p>
          </div>

          {/* Fuse Pace */}
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-200/80 mb-1.5">
              <Gauge className="w-3.5 h-3.5 text-[#F6C915]" />
              <span>Fuse Timer Speed</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {PACE_ORDER.map((paceId) => {
                const pace = FUSE_PACE_PRESETS[paceId];
                const selected = config.fusePace === paceId;
                return (
                  <button
                    key={paceId}
                    type="button"
                    onClick={() => update('fusePace', paceId)}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-[#F6C915] border-[#F6C915] text-[#081B12]'
                        : 'bg-[#0D271C] border-white/12 text-emerald-100/80 hover:border-[#F6C915]/50'
                    }`}
                  >
                    {pace.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Word Category */}
          <div>
            <label
              htmlFor="solo-word-category"
              className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-200/80 mb-1.5"
            >
              <Tag className="w-3.5 h-3.5 text-[#F6C915]" />
              <span>Word Category</span>
            </label>
            <select
              id="solo-word-category"
              value={config.globalCategory}
              onChange={(e) => update('globalCategory', e.target.value as GlobalWordCategory)}
              className="w-full rounded-xl bg-[#0D271C] border border-white/18 focus:border-[#F6C915] focus:outline-none px-3 py-2 text-xs font-bold text-white cursor-pointer"
            >
              {(Object.keys(CATEGORY_LABELS) as GlobalWordCategory[]).map((catKey) => (
                <option key={catKey} value={catKey} className="bg-[#092016] text-white">
                  {CATEGORY_LABELS[catKey]}
                </option>
              ))}
            </select>
          </div>

          {/* Player Name */}
          <div className="pt-1 border-t border-white/10">
            <label
              htmlFor="solo-player-name"
              className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-200/80 mb-1"
            >
              <User className="w-3.5 h-3.5 text-[#F6C915]" />
              <span>Your Name</span>
            </label>
            <input
              id="solo-player-name"
              type="text"
              maxLength={18}
              value={config.playerName}
              onChange={(e) => update('playerName', e.target.value)}
              placeholder={defaultPlayerName}
              className="w-full rounded-xl bg-[#0D271C] border border-white/18 focus:border-[#F6C915] focus:outline-none px-3 py-2 text-xs font-bold text-white placeholder:text-emerald-200/65"
            />
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-4 py-3 border-t border-white/10 bg-[#0D2B1E] flex items-center gap-2 shrink-0">
          {canResume && onResume && (
            <button
              type="button"
              onClick={onResume}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/18 text-emerald-50 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              Resume
            </button>
          )}
          <button
            type="button"
            onClick={onStartMatch}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] text-[#081A12] font-black text-sm py-2.5 px-4 transition-colors cursor-pointer shadow-lg"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {canResume ? 'Start New Match' : `Start Match vs ${config.botCount} ${config.botCount === 1 ? 'Bot' : 'Bots'}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
