import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  LocateFixed,
  Lock,
  MessageSquare,
  Palette,
  PanelRightClose,
  Search,
  Users,
  X,
} from 'lucide-react';
import {
  isPopCultureCategory,
  type CollabCrosswordPuzzle,
} from '../utils/collabGenerator';
import type { PlacedWord } from '../../mpcolossal/utils/crosswordGenerator';
import { COLLAB_MAX_PLAYERS, getCollabColor } from '../data/colorPalette';
import type { CollabChatMessage, CollabPlayerSeat } from '../lib/collabSync';
import type { LiveCollabPresence } from '../../../server/collabcrossword/mountCollabCrossword';
import { CollabChatPanel } from './CollabChatPanel';
import { UserProfileIcon } from '../../components/user-profile-icon';

const ESTIMATED_CLUE_ROW_HEIGHT = 76;
const VIRTUAL_OVERSCAN = 12;
const VIRTUALIZE_THRESHOLD = 200;

export type CollabSidebarTab = 'chat' | 'clues' | 'players';

interface CollabSidebarProps {
  puzzle: CollabCrosswordPuzzle;
  activeTab: CollabSidebarTab;
  onChangeTab: (tab: CollabSidebarTab) => void;
  activeWord: PlacedWord | null;
  solvedWordIds: Set<string>;
  selectedSectorFilter: number | 'all';
  onChangeSectorFilter: (sectorId: number | 'all') => void;
  onSelectWord: (word: PlacedWord) => void;
  messages: CollabChatMessage[];
  unreadChatCount: number;
  seats: CollabPlayerSeat[];
  remotePlayers: LiveCollabPresence[];
  lockedClueOwners: Map<string, LiveCollabPresence>;
  currentUserId: string | null;
  mySeat: CollabPlayerSeat | null;
  isSignedIn: boolean;
  darkMode: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onJumpToClueRef: (clueNumber: number, dir?: 'across' | 'down') => void;
  onJumpToCoords: (row: number, col: number) => void;
  onOpenColorPicker: () => void;
  onOpenSignIn: () => void;
  isDesktopOpen: boolean;
  onToggleDesktop?: () => void;
  isOpenOnMobile: boolean;
  onCloseMobile?: () => void;
  readOnlyArchive?: boolean;
}

export const CollabSidebar: React.FC<CollabSidebarProps> = ({
  puzzle,
  activeTab,
  onChangeTab,
  activeWord,
  solvedWordIds,
  selectedSectorFilter,
  onChangeSectorFilter,
  onSelectWord,
  messages,
  unreadChatCount,
  seats,
  remotePlayers,
  lockedClueOwners,
  currentUserId,
  mySeat,
  isSignedIn,
  darkMode,
  onSendMessage,
  onJumpToClueRef,
  onJumpToCoords,
  onOpenColorPicker,
  onOpenSignIn,
  isDesktopOpen,
  onToggleDesktop,
  isOpenOnMobile,
  onCloseMobile,
  readOnlyArchive = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [clueFilter, setClueFilter] = useState<
    'all' | 'pop' | 'cryptic' | 'across' | 'down' | 'unsolved'
  >('all');

  const clueScrollRef = useRef<HTMLDivElement | null>(null);
  const rowHeightsRef = useRef<Map<string, number>>(new Map());
  const measureRafRef = useRef<number | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(600);
  const [measureVersion, setMeasureVersion] = useState(0);

  const onlineByUserId = useMemo(() => {
    const map = new Map<string, LiveCollabPresence>();
    for (const p of remotePlayers) {
      map.set(p.userId, p);
    }
    return map;
  }, [remotePlayers]);

  const filteredWords = useMemo(() => {
    const q = deferredSearchQuery.trim().toLowerCase();
    return puzzle.words.filter((w) => {
      if (selectedSectorFilter !== 'all' && w.sectorId !== selectedSectorFilter) return false;
      if (clueFilter === 'pop' && !isPopCultureCategory(w.category)) return false;
      if (clueFilter === 'cryptic' && !w.isCryptic) return false;
      if (clueFilter === 'across' && w.direction !== 'across') return false;
      if (clueFilter === 'down' && w.direction !== 'down') return false;
      if (clueFilter === 'unsolved' && solvedWordIds.has(w.id)) return false;

      if (q) {
        return (
          String(w.number).includes(q) ||
          w.clue.toLowerCase().includes(q) ||
          w.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [puzzle.words, selectedSectorFilter, clueFilter, solvedWordIds, deferredSearchQuery]);

  useEffect(() => {
    if (clueScrollRef.current) {
      clueScrollRef.current.scrollTop = 0;
    }
    setScrollTop(0);
  }, [selectedSectorFilter, clueFilter, deferredSearchQuery]);

  useEffect(() => {
    const el = clueScrollRef.current;
    if (!el || activeTab !== 'clues') return;
    let rafId = 0;
    const updateHeight = () => {
      if (el.clientHeight > 0) {
        const next = el.clientHeight;
        setViewportHeight((prev) => (prev === next ? prev : next));
      }
    };
    updateHeight();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          updateHeight();
        });
      });
      ro.observe(el);
      return () => {
        if (rafId) cancelAnimationFrame(rafId);
        ro.disconnect();
      };
    }
  }, [activeTab, isDesktopOpen, isOpenOnMobile]);

  useEffect(() => {
    return () => {
      if (measureRafRef.current !== null) cancelAnimationFrame(measureRafRef.current);
    };
  }, []);

  const handleClueScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const measureRowHeight = useCallback((wordId: string, node: HTMLButtonElement | null) => {
    if (!node) return;
    const h = node.offsetHeight;
    if (h <= 0) return;
    const prev = rowHeightsRef.current.get(wordId);
    if (prev === undefined || Math.abs(prev - h) > 1) {
      rowHeightsRef.current.set(wordId, h);
      if (measureRafRef.current === null) {
        measureRafRef.current = requestAnimationFrame(() => {
          measureRafRef.current = null;
          setMeasureVersion((v) => v + 1);
        });
      }
    }
  }, []);

  const shouldVirtualize = filteredWords.length > VIRTUALIZE_THRESHOLD;

  const prefixOffsets = useMemo(() => {
    if (!shouldVirtualize) return null;
    const count = filteredWords.length;
    const offsets = new Float64Array(count + 1);
    const heights = rowHeightsRef.current;
    for (let i = 0; i < count; i++) {
      offsets[i + 1] =
        offsets[i] + (heights.get(filteredWords[i].id) ?? ESTIMATED_CLUE_ROW_HEIGHT);
    }
    return offsets;
  }, [filteredWords, shouldVirtualize, measureVersion]);

  const { visibleClueList, topSpacerHeight, bottomSpacerHeight } = useMemo(() => {
    if (!shouldVirtualize || !prefixOffsets) {
      return {
        visibleClueList: filteredWords,
        topSpacerHeight: 0,
        bottomSpacerHeight: 0,
      };
    }
    const count = filteredWords.length;
    const totalHeight = prefixOffsets[count];

    let lo = 0;
    let hi = count;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (prefixOffsets[mid + 1] < scrollTop) lo = mid + 1;
      else hi = mid;
    }
    const startIdx = Math.max(0, lo - VIRTUAL_OVERSCAN);

    const viewBottom = scrollTop + viewportHeight;
    lo = startIdx;
    hi = count;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (prefixOffsets[mid] <= viewBottom) lo = mid + 1;
      else hi = mid;
    }
    const endIdx = Math.min(count, lo + VIRTUAL_OVERSCAN);

    return {
      visibleClueList: filteredWords.slice(startIdx, endIdx),
      topSpacerHeight: prefixOffsets[startIdx],
      bottomSpacerHeight: Math.max(0, totalHeight - prefixOffsets[endIdx]),
    };
  }, [filteredWords, shouldVirtualize, prefixOffsets, scrollTop, viewportHeight]);

  const sortedSeats = useMemo(() => {
    return [...seats].sort((a, b) => {
      const aOnline = onlineByUserId.has(a.userId) ? 1 : 0;
      const bOnline = onlineByUserId.has(b.userId) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      if (b.wordsSolved !== a.wordsSolved) return b.wordsSolved - a.wordsSolved;
      return b.lettersPlaced - a.lettersPlaced;
    });
  }, [seats, onlineByUserId]);

  const handleWordClick = (w: PlacedWord) => {
    const isLockedByOther = lockedClueOwners.has(w.id);
    onSelectWord(w);
    if (!isLockedByOther && onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {isOpenOnMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/75 z-40 lg:hidden"
        />
      )}

      <aside
        className={`${
          isOpenOnMobile
            ? 'fixed inset-y-0 right-0 z-50 flex w-full max-w-sm shadow-2xl'
            : isDesktopOpen
            ? 'hidden lg:flex lg:w-80 xl:w-96'
            : 'hidden'
        } h-full bg-white/95 dark:bg-[#190529] border-l border-purple-200 dark:border-purple-900/60 flex-col shrink-0 text-[#2B0938] dark:text-[#F5F3F7]`}
      >
        {/* Top Tab Switcher */}
        <div className="p-2.5 border-b border-purple-200/80 dark:border-purple-900/60 flex items-center gap-1.5 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 bg-purple-100/80 dark:bg-[#11031A] rounded-lg border border-purple-200 dark:border-purple-800/70 flex-1">
            <button
              type="button"
              onClick={() => onChangeTab('chat')}
              className={`relative inline-flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'chat'
                  ? 'bg-[#F6C915] text-[#1D0830] shadow-xs'
                  : 'text-[#4a1259] dark:text-purple-200 hover:bg-white/60 dark:hover:bg-purple-900/40'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>Chat</span>
              {unreadChatCount > 0 && activeTab !== 'chat' && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-extrabold leading-tight">
                  {unreadChatCount > 99 ? '99+' : unreadChatCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('clues')}
              className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'clues'
                  ? 'bg-[#F6C915] text-[#1D0830] shadow-xs'
                  : 'text-[#4a1259] dark:text-purple-200 hover:bg-white/60 dark:hover:bg-purple-900/40'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Clues</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeTab('players')}
              className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 text-xs font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'players'
                  ? 'bg-[#F6C915] text-[#1D0830] shadow-xs'
                  : 'text-[#4a1259] dark:text-purple-200 hover:bg-white/60 dark:hover:bg-purple-900/40'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>{seats.length}/{COLLAB_MAX_PLAYERS}</span>
            </button>
          </div>

          {onToggleDesktop && (
            <button
              type="button"
              onClick={onToggleDesktop}
              aria-label="Hide Sidebar"
              title="Hide Sidebar"
              className="hidden lg:inline-flex p-2 text-[#4a1259] dark:text-purple-300 hover:text-[#2B0938] dark:hover:text-white bg-purple-100/70 dark:bg-[#240938] hover:bg-purple-200/80 dark:hover:bg-purple-900/70 border border-purple-200 dark:border-purple-800/70 rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          )}

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close Sidebar"
              className="lg:hidden p-2 text-[#4a1259] dark:text-purple-300 bg-purple-100/70 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* TAB 1: REAL-TIME PERSISTENT CHAT */}
        {activeTab === 'chat' && (
          <div className="flex-1 min-h-0 flex flex-col">
            <CollabChatPanel
              messages={messages}
              darkMode={darkMode}
              isSignedIn={isSignedIn}
              currentUserId={currentUserId}
              activeWord={activeWord}
              onlineCount={remotePlayers.length}
              seatedCount={seats.length}
              onSendMessage={onSendMessage}
              onJumpToClueRef={(num, dir) => {
                onJumpToClueRef(num, dir);
                if (onCloseMobile) onCloseMobile();
              }}
              onOpenSignIn={onOpenSignIn}
              readOnlyArchive={readOnlyArchive}
            />
          </div>
        )}

        {/* TAB 2: VIRTUALIZED CLUES EXPLORER */}
        {activeTab === 'clues' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="p-3 border-b border-purple-200/80 dark:border-purple-900/60 space-y-2.5 bg-purple-50/70 dark:bg-[#220735]/60 shrink-0">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.stopPropagation()}
                  placeholder="Search clue #, keyword, or topic..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#11031A] border border-purple-300 dark:border-purple-700/70 rounded-lg text-[#2B0938] dark:text-white placeholder-slate-400 dark:placeholder-purple-400/70 focus:outline-none focus:border-[#F6C915]"
                />
              </div>

              <select
                aria-label="Filter by Sector"
                value={selectedSectorFilter}
                onChange={(e) =>
                  onChangeSectorFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#11031A] border border-purple-300 dark:border-purple-700/70 rounded-lg text-[#2B0938] dark:text-white focus:outline-none focus:border-[#F6C915] cursor-pointer"
              >
                <option value="all">
                  All {puzzle.sectors.length} Sectors ({puzzle.words.length.toLocaleString()} Clues)
                </option>
                {puzzle.sectors.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    {sec.name}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1 p-1 bg-purple-100/80 dark:bg-[#11031A] rounded-lg border border-purple-200 dark:border-purple-800/70 overflow-x-auto">
                {(
                  [
                    ['all', 'All'],
                    ['pop', 'Pop Culture'],
                    ['cryptic', 'Cryptic'],
                    ['unsolved', 'Unsolved'],
                    ['across', 'Across'],
                    ['down', 'Down'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setClueFilter(val)}
                    className={`px-2 py-1 text-[11px] font-bold rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      clueFilter === val
                        ? 'bg-[#3b0d47] dark:bg-[#F6C915] text-white dark:text-[#1D0830]'
                        : 'text-[#581c6b] dark:text-purple-300 hover:bg-white/60 dark:hover:bg-purple-900/40'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-purple-300/80 px-0.5">
                <span>{filteredWords.length.toLocaleString()} clues</span>
                <span>
                  {puzzle.popCultureCount.toLocaleString()} Pop · {puzzle.crypticCount.toLocaleString()} Cryptic
                </span>
              </div>
            </div>

            <div
              ref={clueScrollRef}
              onScroll={handleClueScroll}
              className="flex-1 overflow-y-auto custom-scrollbar"
            >
              {filteredWords.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-purple-300/70 space-y-2">
                  <Compass className="w-6 h-6 mx-auto opacity-60" />
                  <p>No clues match your current filter.</p>
                </div>
              ) : (
                <div>
                  {topSpacerHeight > 0 && (
                    <div aria-hidden="true" style={{ height: topSpacerHeight }} />
                  )}
                  {visibleClueList.map((w) => {
                    const isSolved = solvedWordIds.has(w.id);
                    const isCurrent = activeWord?.id === w.id;
                    const lockedBy = lockedClueOwners.get(w.id);
                    return (
                      <button
                        key={w.id}
                        ref={shouldVirtualize ? (node) => measureRowHeight(w.id, node) : undefined}
                        type="button"
                        onClick={() => handleWordClick(w)}
                        aria-disabled={Boolean(lockedBy)}
                        className={`w-full text-left px-3.5 py-2.5 border-b border-purple-200/50 dark:border-purple-900/50 transition-colors flex items-start gap-2.5 ${
                          lockedBy
                            ? 'bg-slate-100/80 dark:bg-[#130320] text-slate-500 dark:text-purple-300/60 cursor-not-allowed opacity-80'
                            : isCurrent
                            ? 'bg-amber-400/20 dark:bg-[#F6C915]/15 text-[#2B0938] dark:text-white cursor-pointer'
                            : isSolved
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/20 text-slate-500 dark:text-purple-300/60 hover:bg-purple-50 dark:hover:bg-purple-900/30 cursor-pointer'
                            : 'hover:bg-purple-50/80 dark:hover:bg-purple-900/30 text-[#2B0938] dark:text-purple-100 cursor-pointer'
                        }`}
                      >
                        <div className="shrink-0 w-12 flex items-center gap-1">
                          {lockedBy ? (
                            <Lock
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: lockedBy.colorHex }}
                            />
                          ) : isSolved ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : null}
                          <span className="font-mono text-xs font-bold text-amber-600 dark:text-[#F6C915]">
                            {w.number}
                            {w.direction === 'across' ? 'A' : 'D'}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={`text-xs leading-snug ${isSolved ? 'line-through opacity-70' : 'font-medium'}`}>
                            {w.clue}
                          </p>
                          <div className="mt-1 flex items-center flex-wrap gap-1.5 text-[10px] text-slate-500 dark:text-purple-300/75 font-mono">
                            <span className="truncate">{w.category}</span>
                            {w.isCryptic && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-600 dark:text-[#F6C915] font-semibold">
                                  Cryptic
                                </span>
                              </>
                            )}
                            {lockedBy && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  style={{ color: darkMode ? lockedBy.darkHex || lockedBy.colorHex : lockedBy.colorHex }}
                                  className="font-bold truncate"
                                >
                                  In use by {lockedBy.displayName}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                  {bottomSpacerHeight > 0 && (
                    <div aria-hidden="true" style={{ height: bottomSpacerHeight }} />
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: 30-PLAYER INK ROSTER */}
        {activeTab === 'players' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="p-3 border-b border-purple-200/80 dark:border-purple-900/60 bg-purple-50/70 dark:bg-[#220735]/60 flex items-center justify-between gap-2 shrink-0">
              <div>
                <div className="text-xs font-extrabold text-[#2B0938] dark:text-white">
                  Seated Solvers ({seats.length} / {COLLAB_MAX_PLAYERS})
                </div>
                <div className="text-[11px] font-mono text-slate-500 dark:text-purple-300/80">
                  {remotePlayers.length} active online now
                </div>
              </div>
              {!readOnlyArchive && (
                <button
                  type="button"
                  onClick={onOpenColorPicker}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0 ${
                    mySeat?.colorChanged
                      ? 'bg-purple-100 dark:bg-[#2a0c42] text-[#4a1259] dark:text-purple-200 border border-purple-300 dark:border-purple-700/70'
                      : 'bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830]'
                  }`}
                >
                  {mySeat?.colorChanged ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>Colour Locked</span>
                    </>
                  ) : (
                    <>
                      <Palette className="w-3.5 h-3.5" />
                      <span>{mySeat ? 'Change Colour (1 Left)' : 'Pick Colour'}</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-purple-200/60 dark:divide-purple-900/50">
              {sortedSeats.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-purple-300/75 space-y-2">
                  <Users className="w-6 h-6 mx-auto opacity-60" />
                  <p className="font-semibold">No players seated yet.</p>
                  <p>Pick one of the {COLLAB_MAX_PLAYERS} exclusive ink colours to start solving!</p>
                </div>
              ) : (
                sortedSeats.map((seat) => {
                  const palette = getCollabColor(seat.colorId);
                  const live = onlineByUserId.get(seat.userId);
                  const isMe = currentUserId === seat.userId;

                  return (
                    <div
                      key={seat.colorId}
                      className={`px-3.5 py-2.5 flex items-center justify-between gap-2.5 ${
                        isMe ? 'bg-amber-50/60 dark:bg-[#2a0c42]/70' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {/* Ink Tile Sample */}
                        <div className="w-9 h-9 rounded-lg bg-[#FAF7F0] border border-[#2B0938]/25 flex items-center justify-center shrink-0 relative">
                          <span
                            style={{ color: seat.colorHex }}
                            className="text-base font-black select-none"
                          >
                            A
                          </span>
                          {live && (
                            <span
                              title="Online right now"
                              className="absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white dark:border-[#190529]"
                            />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <UserProfileIcon
                              user={{
                                uid: seat.userId,
                                displayName: seat.displayName,
                                photoURL: seat.avatarUrl || null,
                              }}
                              className="w-4 h-4 shrink-0"
                            />
                            <span
                              style={{
                                color: darkMode
                                  ? palette?.darkHex || '#F6C915'
                                  : seat.colorHex,
                              }}
                              className="text-xs font-extrabold truncate"
                            >
                              {seat.displayName}
                              {isMe ? ' (You)' : ''}
                            </span>
                          </div>
                          <div className="text-[10px] font-mono text-slate-500 dark:text-purple-300/80 truncate mt-0.5">
                            {palette?.name || seat.colorId} · {seat.lettersPlaced.toLocaleString()} letters
                            {live?.activeWordId && puzzle.wordMap[live.activeWordId] ? (
                              <>
                                {' · '}
                                On {puzzle.wordMap[live.activeWordId].number}
                                {puzzle.wordMap[live.activeWordId].direction === 'across' ? 'A' : 'D'}
                              </>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {live && !isMe && (
                        <button
                          type="button"
                          onClick={() => {
                            onJumpToCoords(live.row, live.col);
                            if (onCloseMobile) onCloseMobile();
                          }}
                          title={`Jump to ${seat.displayName}'s square (R${live.row + 1}:C${live.col + 1})`}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold text-[#4a1259] dark:text-[#F6C915] bg-purple-100/80 dark:bg-[#2b0c42] hover:bg-purple-200 dark:hover:bg-purple-900/70 border border-purple-200 dark:border-purple-800/70 cursor-pointer shrink-0"
                        >
                          <LocateFixed className="w-3 h-3" />
                          <span>Find</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
};
