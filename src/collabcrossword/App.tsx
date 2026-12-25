import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { io, type Socket } from 'socket.io-client';
import {
  Archive,
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  HelpCircle,
  LayoutGrid,
  LocateFixed,
  Lock,
  LogIn,
  Menu,
  MessageSquare,
  Monitor,
  Moon,
  Palette,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Trophy,
  UploadCloud,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  generateCollabCrossword,
  type CollabCrosswordPuzzle,
  type CollabEditionId,
} from './utils/collabGenerator';
import type { Direction, PlacedWord } from '../mpcolossal/utils/crosswordGenerator';
import { sound } from '../mpcolossal/utils/sound';
import { COLLAB_MAX_PLAYERS, getCollabColor } from './data/colorPalette';
import {
  adminResetCollabBoard,
  adminRestoreCollabFromFirestore,
  claimCollabColorSeat,
  CollabCellWriteError,
  fetchCollabEditionStatus,
  fetchCollabState,
  isBareClueNumberMessage,
  sendCollabChatMessage,
  updateCollabSeatStats,
  writeCollabSectorCells,
  type CollabCellEditPayload,
  type CollabCellEntry,
  type CollabChatMessage,
  type CollabEditionStatus,
  type CollabPlayerSeat,
} from './lib/collabSync';
import colossalCoopV2Thumb from '../assets/images/colossal_coop_v2_graffiti_1797036956922.jpg';
import { CollabCrosswordBoard } from './components/CollabCrosswordBoard';
import { ColorPaletteModal } from './components/ColorPaletteModal';
import { CollabSidebar, type CollabSidebarTab } from './components/CollabSidebar';
import { CollabMiniMap } from './components/CollabMiniMap';
import type {
  ClueLockDeniedPayload,
  LiveCollabPresence,
} from '../../server/collabcrossword/mountCollabCrossword';
import {
  getCleanDisplayName,
  useUnifiedAuth,
} from '../lib/unified-game-auth';
import { UnifiedAuthModal } from '../components/solo-games/unified-auth-modal';
import { UserProfileIcon } from '../components/user-profile-icon';

const DARK_MODE_KEY = 'collab_crossword_dark_mode_v1';
const STREAM_MODE_KEY = 'collab_crossword_stream_mode_v1';

/** Dynamically maximizes clue font size in Stream Mode without overflowing its container */
const StreamClueText: React.FC<{ text: string }> = ({ text }) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);
  const [fontPx, setFontPx] = useState(28);

  useEffect(() => {
    const box = boxRef.current;
    const node = textRef.current;
    if (!box || !node) return;
    let rafId = 0;

    const fit = () => {
      const availW = box.clientWidth;
      const availH = box.clientHeight;
      if (availW <= 0 || availH <= 0) return;

      let lo = 12;
      let hi = 72;
      let best = lo;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        node.style.fontSize = `${mid}px`;
        if (node.scrollHeight <= availH && node.scrollWidth <= availW) {
          best = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      node.style.fontSize = `${best}px`;
      setFontPx(best);
    };

    fit();
    const ro = new ResizeObserver(() => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        fit();
      });
    });
    ro.observe(box);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [text]);

  return (
    <div ref={boxRef} className="w-full h-full flex items-center justify-center overflow-hidden">
      <div
        ref={textRef}
        style={{ fontSize: `${fontPx}px`, lineHeight: 1.15 }}
        className="w-full font-bold text-[#2B0938] dark:text-white text-center break-words"
      >
        {text}
      </div>
    </div>
  );
};

interface CollabWorkspaceProps {
  viewingEdition: CollabEditionId;
  v1Completed: boolean;
  isReadOnlyArchive: boolean;
  onOpenArchive: () => void;
  onOpenLiveV2: () => void;
  onEditionStatusUpdate: (status: CollabEditionStatus, triggeredLiveCompletion: boolean) => void;
}

export default function CollabCrosswordApp() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [editionStatus, setEditionStatus] = useState<CollabEditionStatus>({
    activeEdition: 'v1',
    v1Completed: false,
    v1CompletedAtMs: null,
    v1TotalWords: 4535,
    v1TotalWhiteCells: 22849,
    v1SolvedWhiteCells: 0,
  });
  const [showV2UnlockModal, setShowV2UnlockModal] = useState(false);

  useEffect(() => {
    let active = true;
    fetchCollabEditionStatus()
      .then((status) => {
        if (!active) return;
        setEditionStatus(status);
        setStatusLoaded(true);
      })
      .catch(() => {
        if (active) setStatusLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const wantsArchive = searchParams.get('edition') === 'archive';
  const viewingEdition: CollabEditionId =
    editionStatus.v1Completed && !wantsArchive ? 'v2' : 'v1';
  const isReadOnlyArchive = editionStatus.v1Completed && viewingEdition === 'v1';

  const handleOpenArchive = useCallback(() => {
    setShowV2UnlockModal(false);
    setSearchParams({ edition: 'archive' });
  }, [setSearchParams]);

  const handleOpenLiveV2 = useCallback(() => {
    setShowV2UnlockModal(false);
    setSearchParams({});
  }, [setSearchParams]);

  const handleEditionStatusUpdate = useCallback(
    (nextStatus: CollabEditionStatus, triggeredLiveCompletion: boolean) => {
      setEditionStatus((prev) => {
        if (!prev.v1Completed && nextStatus.v1Completed && triggeredLiveCompletion) {
          // Keep the player admiring their finished Vol. 1 board behind the celebratory modal
          setSearchParams({ edition: 'archive' }, { replace: true });
          setShowV2UnlockModal(true);
        }
        return nextStatus;
      });
    },
    [setSearchParams]
  );

  if (!statusLoaded) {
    return (
      <div className="min-h-screen w-full bg-[#11031A] text-[#F5F3F7] flex flex-col items-center justify-center gap-4 px-6 text-center">
        <img
          src="/assets/aistudio/3d_logo_944e5372.png"
          alt="Colossal Co-Op"
          referrerPolicy="no-referrer"
          className="w-20 h-20 object-contain drop-shadow-[0_12px_28px_rgba(246,201,21,0.35)]"
        />
        <div className="space-y-1">
          <h1 className="text-xl font-extrabold tracking-tight text-[#F6C915]">
            Loading Colossal Co-Op...
          </h1>
          <p className="text-sm text-purple-200/80">
            Syncing the live collaborative crossword atlas, ink colour palette, and team chat.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <CollabCrosswordWorkspace
        key={viewingEdition}
        viewingEdition={viewingEdition}
        v1Completed={editionStatus.v1Completed}
        isReadOnlyArchive={isReadOnlyArchive}
        onOpenArchive={handleOpenArchive}
        onOpenLiveV2={handleOpenLiveV2}
        onEditionStatusUpdate={handleEditionStatusUpdate}
      />

      {showV2UnlockModal && editionStatus.v1Completed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Volume 1 Complete — All-New Colossal Co-Op Edition 2 Unlocked"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border-2 border-[#F6C915] bg-[#190529] text-white shadow-2xl">
            <div className="relative aspect-video w-full overflow-hidden bg-[#11031A]">
              <img
                src={colossalCoopV2Thumb}
                alt="All new, bigger and better — Colossal Co-Op Edition 2"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-amber-300">
                <Trophy className="w-4 h-4 text-[#F6C915]" />
                <span>Volume 1 Completed &amp; Archived!</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Colossal <span className="text-[#F6C915]">Co-Op Edition 2</span> Is Live!
              </h2>
              <p className="text-sm text-purple-100/90 leading-relaxed">
                Every single square of the original 4,535-clue Volume 1 atlas has been solved and
                preserved in the Archive. Jump straight into the all-new, bigger and better{' '}
                <strong className="text-[#F6C915]">344×344 · 64-Sector · 10,173-Clue</strong>{' '}
                collaborative crossword with 100% brand-new clues!
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleOpenLiveV2}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] text-sm font-extrabold cursor-pointer transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Play New 10,173-Clue Atlas</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenArchive}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-purple-400/40 text-purple-100 text-xs font-bold cursor-pointer transition-colors"
                >
                  <Archive className="w-3.5 h-3.5 text-amber-300" />
                  <span>Stay on Vol. 1 Archive</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function CollabCrosswordWorkspace({
  viewingEdition,
  v1Completed,
  isReadOnlyArchive,
  onOpenArchive,
  onOpenLiveV2,
  onEditionStatusUpdate,
}: CollabWorkspaceProps) {
  const { user: currentUser } = useUnifiedAuth();

  // Deterministic Pop-Culture & Cryptic prioritized puzzle for the active edition
  const puzzle: CollabCrosswordPuzzle = useMemo(
    () => generateCollabCrossword(viewingEdition),
    [viewingEdition]
  );

  // Theme & view mode
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(DARK_MODE_KEY);
      if (saved !== null) return saved === '1';
      return document.documentElement.classList.contains('dark');
    } catch {
      return false;
    }
  });

  const [streamLayout, setStreamLayout] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STREAM_MODE_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      window.localStorage.setItem(DARK_MODE_KEY, darkMode ? '1' : '0');
    } catch {
      // ignore
    }
  }, [darkMode]);

  const handleToggleStreamLayout = useCallback((next: boolean) => {
    setStreamLayout(next);
    setShowStreamMenu(false);
    if (next) {
      setShowRadarPopup(true);
    }
    try {
      window.localStorage.setItem(STREAM_MODE_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
  }, []);

  // Real-time collaborative state from Hostinger MySQL / server API + Socket.IO
  const [relaySeats, setRelaySeats] = useState<CollabPlayerSeat[]>([]);
  const [relayCells, setRelayCells] = useState<Record<string, CollabCellEntry>>({});
  // Sub-50ms previews from OTHER online players (superseded by collab:cells-patch)
  const [remoteOptimisticCells, setRemoteOptimisticCells] = useState<
    Record<string, { entry: CollabCellEntry | null; ts: number }>
  >({});
  // THIS player's unsaved / in-flight edits — never expire on a timer until server confirms or rejects
  const [localPendingCells, setLocalPendingCells] = useState<
    Record<string, { entry: CollabCellEntry | null; seq: number }>
  >({});
  const [relayChat, setRelayChat] = useState<CollabChatMessage[]>([]);
  const [remotePlayers, setRemotePlayers] = useState<LiveCollabPresence[]>([]);
  const [seatsLoaded, setSeatsLoaded] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [clueLockNotice, setClueLockNotice] = useState<{
    message: string;
    colorHex: string;
  } | null>(null);
  const clueLockNoticeTimerRef = useRef<number | null>(null);

  const seats = useMemo(
    () => [...relaySeats].sort((a, b) => a.colorId.localeCompare(b.colorId)),
    [relaySeats]
  );

  const chatMessages = useMemo(
    () =>
      [...relayChat]
        .filter((m) => m && typeof m.text === 'string' && !isBareClueNumberMessage(m.text))
        .sort((a, b) => a.createdAtMs - b.createdAtMs)
        .slice(-150),
    [relayChat]
  );

  // Merge authoritative server cells, fresh remote previews (<10s), and local unsaved/in-flight edits (always preserved)
  const collabCells = useMemo(() => {
    const merged: Record<string, CollabCellEntry> = { ...relayCells };
    const now = Date.now();
    for (const [k, opt] of Object.entries(remoteOptimisticCells)) {
      if (now - opt.ts > 10000) continue;
      if (opt.entry) merged[k] = opt.entry;
      else delete merged[k];
    }
    for (const [k, pending] of Object.entries(localPendingCells)) {
      if (pending.entry) merged[k] = pending.entry;
      else delete merged[k];
    }
    return merged;
  }, [relayCells, remoteOptimisticCells, localPendingCells]);

  // Identify current signed-in player's claimed color seat
  const mySeat = useMemo(() => {
    if (!currentUser) return null;
    return seats.find((s) => s.userId === currentUser.uid) || null;
  }, [seats, currentUser]);

  const myPalette = useMemo(
    () => (mySeat ? getCollabColor(mySeat.colorId) : null),
    [mySeat]
  );

  // Board selection & navigation state
  const initialWord = puzzle.words[Math.floor(puzzle.words.length / 2)] || puzzle.words[0];
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number }>(() => ({
    row: initialWord ? initialWord.row : Math.floor(puzzle.rows / 2),
    col: initialWord ? initialWord.col : Math.floor(puzzle.cols / 2),
  }));
  const [direction, setDirection] = useState<Direction>(
    initialWord ? initialWord.direction : 'across'
  );
  const [cellSize, setCellSize] = useState<number>(48);
  const [showErrors, setShowErrors] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(() => sound.isMuted());
  const [panTarget, setPanTarget] = useState<{
    row: number;
    col: number;
    timestamp: number;
  } | null>(() => ({
    row: initialWord ? initialWord.row : Math.floor(puzzle.rows / 2),
    col: initialWord ? initialWord.col : Math.floor(puzzle.cols / 2),
    timestamp: Date.now(),
  }));
  const [viewportRect, setViewportRect] = useState({
    startRow: 0,
    endRow: 30,
    startCol: 0,
    endCol: 30,
  });
  const [streamGridWidthPx, setStreamGridWidthPx] = useState<number>(0);

  // UI panels & modals
  const [sidebarTab, setSidebarTab] = useState<CollabSidebarTab>('chat');
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState<boolean>(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [selectedSectorFilter, setSelectedSectorFilter] = useState<number | 'all'>('all');
  const [showRadarPopup, setShowRadarPopup] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(STREAM_MODE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [showStreamMenu, setShowStreamMenu] = useState<boolean>(false);
  const [paletteModalOpen, setPaletteModalOpen] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [resetBusy, setResetBusy] = useState<boolean>(false);
  const [restoreBusy, setRestoreBusy] = useState<boolean>(false);
  const [solvedBursts, setSolvedBursts] = useState<
    Array<{
      id: string;
      wordId: string;
      cells: Array<{ row: number; col: number }>;
      centerRow: number;
      centerCol: number;
      colorHex: string;
      createdAt: number;
    }>
  >([]);

  const prevSolvedWordIdsRef = useRef<Set<string> | null>(null);
  const lastReadChatCountRef = useRef<number>(0);
  const didAutoPromptPaletteRef = useRef<boolean>(false);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const lastMobileBackspaceAtRef = useRef<number>(0);
  const socketRef = useRef<Socket | null>(null);

  // Serialized, sequence-tracked pending cell write queue (atomic across sectors with automatic retries)
  const editSeqRef = useRef<number>(0);
  const pendingWritesRef = useRef<
    Map<string, { row: number; col: number; letter: string; wordId: string | null; seq: number }>
  >(new Map());
  const flushTimerRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const firstQueuedAtRef = useRef<number | null>(null);
  const flushInFlightRef = useRef<boolean>(false);
  const retryAttemptRef = useRef<number>(0);
  const flushPendingWritesRef = useRef<((options?: { keepalive?: boolean }) => Promise<void>) | null>(
    null
  );
  const mySeatRef = useRef<CollabPlayerSeat | null>(null);
  const currentUserRef = useRef(currentUser);
  mySeatRef.current = mySeat;
  currentUserRef.current = currentUser;

  // Derived solved words & locked squares (completed correct words lock automatically while preserving player ink colors)
  const { solvedWordIds, lockedCells } = useMemo(() => {
    const solved = new Set<string>();
    const locked = new Set<string>();

    for (const w of puzzle.words) {
      const dr = w.direction === 'down' ? 1 : 0;
      const dc = w.direction === 'across' ? 1 : 0;
      let allCorrect = true;
      for (let i = 0; i < w.length; i++) {
        const entry = collabCells[`${w.row + dr * i},${w.col + dc * i}`];
        if (!entry || entry.letter !== w.word[i]) {
          allCorrect = false;
          break;
        }
      }
      if (allCorrect) {
        solved.add(w.id);
        for (let i = 0; i < w.length; i++) {
          locked.add(`${w.row + dr * i},${w.col + dc * i}`);
        }
      }
    }
    return { solvedWordIds: solved, lockedCells: locked };
  }, [puzzle.words, collabCells]);

  // Trigger a crisp celebratory visual burst over newly solved words (both local and remote solves)
  useEffect(() => {
    const prev = prevSolvedWordIdsRef.current;
    prevSolvedWordIdsRef.current = new Set(solvedWordIds);
    if (prev === null) {
      // Initial mount/hydration — do not burst already-solved clues
      return;
    }

    const newlySolved: PlacedWord[] = [];
    for (const wordId of solvedWordIds) {
      if (!prev.has(wordId)) {
        const w = puzzle.wordMap[wordId];
        if (w) newlySolved.push(w);
      }
    }

    // Ignore large bulk hydration/restore jumps (> 4 words at once)
    if (newlySolved.length === 0 || newlySolved.length > 4) return;

    const now = Date.now();
    const createdBursts = newlySolved.map((w) => {
      const dr = w.direction === 'down' ? 1 : 0;
      const dc = w.direction === 'across' ? 1 : 0;
      const cells: Array<{ row: number; col: number }> = [];
      let colorHex = '#F6C915';
      for (let i = 0; i < w.length; i++) {
        const r = w.row + dr * i;
        const c = w.col + dc * i;
        cells.push({ row: r, col: c });
        const cellEntry = collabCells[`${r},${c}`];
        if (cellEntry?.colorHex) {
          colorHex = cellEntry.colorHex;
        }
      }
      return {
        id: `${w.id}_${now}_${Math.random().toString(36).slice(2, 6)}`,
        wordId: w.id,
        cells,
        centerRow: w.row + (dr * (w.length - 1)) / 2,
        centerCol: w.col + (dc * (w.length - 1)) / 2,
        colorHex,
        createdAt: now,
      };
    });

    setSolvedBursts((existing) => [...existing, ...createdBursts].slice(-8));

    const timer = window.setTimeout(() => {
      const removeIds = new Set(createdBursts.map((b) => b.id));
      setSolvedBursts((existing) => existing.filter((b) => !removeIds.has(b.id)));
    }, 1050);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [solvedWordIds, puzzle.wordMap]);

  // Active word & sector
  const activeWord: PlacedWord | null = useMemo(() => {
    const cell = puzzle.cells[selectedCell.row]?.[selectedCell.col];
    if (!cell || !cell.solution) return null;
    if (direction === 'across') {
      if (cell.acrossWordId) return puzzle.wordMap[cell.acrossWordId] || null;
      if (cell.downWordId) return puzzle.wordMap[cell.downWordId] || null;
    } else {
      if (cell.downWordId) return puzzle.wordMap[cell.downWordId] || null;
      if (cell.acrossWordId) return puzzle.wordMap[cell.acrossWordId] || null;
    }
    return null;
  }, [puzzle, selectedCell, direction]);

  const currentSector = useMemo(() => {
    const cell = puzzle.cells[selectedCell.row]?.[selectedCell.col];
    const sId = cell ? cell.sectorId : 0;
    return puzzle.sectors[sId] || puzzle.sectors[0];
  }, [puzzle, selectedCell]);

  const selectedCellEntry = collabCells[`${selectedCell.row},${selectedCell.col}`] || null;

  // Map of wordId -> active remote player currently working on that clue
  const lockedClueOwners = useMemo(() => {
    const map = new Map<string, LiveCollabPresence>();
    for (const p of remotePlayers) {
      if (currentUser?.uid && p.userId === currentUser.uid) continue;
      if (p.activeWordId) {
        map.set(p.activeWordId, p);
      }
    }
    return map;
  }, [remotePlayers, currentUser?.uid]);

  const showClueLockedNotice = useCallback(
    (
      word: PlacedWord | null | undefined,
      owner: { displayName: string; colorHex: string }
    ) => {
      const label = word
        ? `${word.number} ${word.direction === 'across' ? 'ACROSS' : 'DOWN'}`
        : 'That clue';
      setClueLockNotice({
        message: `${label} is currently being used by ${owner.displayName}.`,
        colorHex: owner.colorHex || '#F6C915',
      });
      sound.playBackspace();
      if (clueLockNoticeTimerRef.current !== null) {
        window.clearTimeout(clueLockNoticeTimerRef.current);
      }
      clueLockNoticeTimerRef.current = window.setTimeout(() => {
        clueLockNoticeTimerRef.current = null;
        setClueLockNotice(null);
      }, 3200);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (clueLockNoticeTimerRef.current !== null) {
        window.clearTimeout(clueLockNoticeTimerRef.current);
      }
    };
  }, []);

  const findFirstUnlockedWord = useCallback(
    (
      startAfterWordId: string | null | undefined,
      owners: Map<string, LiveCollabPresence>,
      preferUnsolved = true
    ): PlacedWord | null => {
      const total = puzzle.words.length;
      if (total === 0) return null;
      const startIdx = startAfterWordId
        ? puzzle.words.findIndex((w) => w.id === startAfterWordId)
        : -1;
      if (preferUnsolved) {
        for (let offset = 1; offset <= total; offset++) {
          const candidate = puzzle.words[(startIdx + offset + total) % total];
          if (!solvedWordIds.has(candidate.id) && !owners.has(candidate.id)) {
            return candidate;
          }
        }
      }
      for (let offset = 1; offset <= total; offset++) {
        const candidate = puzzle.words[(startIdx + offset + total) % total];
        if (!owners.has(candidate.id)) {
          return candidate;
        }
      }
      return null;
    },
    [puzzle.words, solvedWordIds]
  );

  const selectedCellRef = useRef(selectedCell);
  const directionRef = useRef(direction);
  const activeWordRef = useRef<PlacedWord | null>(activeWord);
  const lockedClueOwnersRef = useRef(lockedClueOwners);
  const findFirstUnlockedWordRef = useRef(findFirstUnlockedWord);
  selectedCellRef.current = selectedCell;
  directionRef.current = direction;
  activeWordRef.current = activeWord;
  lockedClueOwnersRef.current = lockedClueOwners;
  findFirstUnlockedWordRef.current = findFirstUnlockedWord;

  // If our current clue is already owned by another player (e.g. on initial load), move to an open clue
  useEffect(() => {
    if (!activeWord) return;
    if (!lockedClueOwners.has(activeWord.id)) return;
    const openWord = findFirstUnlockedWord(activeWord.id, lockedClueOwners, true);
    if (openWord) {
      setSelectedCell({ row: openWord.row, col: openWord.col });
      setDirection(openWord.direction);
      setPanTarget({ row: openWord.row, col: openWord.col, timestamp: Date.now() });
    }
  }, [activeWord, lockedClueOwners, findFirstUnlockedWord]);

  // Hydrate authoritative board state from Hostinger MySQL / server API (live deltas arrive via Socket.IO)
  useEffect(() => {
    let active = true;
    let retryTimer: number | null = null;
    const retryDelays = [1500, 3000, 5000, 8000];

    const hydrate = (attempt: number) => {
      fetchCollabState(viewingEdition)
        .then((snap) => {
          if (!active) return;
          if (snap) {
            setRelaySeats(snap.seats);
            setRelayCells(snap.cells);
            setRelayChat(snap.chat);
            setSeatsLoaded(true);
            return;
          }
          if (attempt < retryDelays.length) {
            retryTimer = window.setTimeout(() => hydrate(attempt + 1), retryDelays[attempt]);
          } else {
            setSeatsLoaded(true);
          }
        })
        .catch(() => {
          if (!active) return;
          if (attempt < retryDelays.length) {
            retryTimer = window.setTimeout(() => hydrate(attempt + 1), retryDelays[attempt]);
          } else {
            setSeatsLoaded(true);
          }
        });
    };

    hydrate(0);

    return () => {
      active = false;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
    };
  }, [viewingEdition]);

  // Track unread chat messages when chat tab/drawer is not currently visible
  const isChatVisible =
    sidebarTab === 'chat' &&
    (isMobileSidebarOpen || (typeof window !== 'undefined' && window.innerWidth >= 1024 && isDesktopSidebarOpen));

  useEffect(() => {
    if (isChatVisible) {
      lastReadChatCountRef.current = chatMessages.length;
      setUnreadChatCount(0);
    } else if (chatMessages.length > lastReadChatCountRef.current) {
      setUnreadChatCount(chatMessages.length - lastReadChatCountRef.current);
    }
  }, [chatMessages.length, isChatVisible]);

  // Gently prompt signed-in users without a claimed ink color to pick one once seats finish loading
  useEffect(() => {
    if (isReadOnlyArchive) return;
    if (!currentUser) {
      didAutoPromptPaletteRef.current = false;
      return;
    }
    if (!seatsLoaded) return;
    if (mySeat) {
      didAutoPromptPaletteRef.current = true;
      return;
    }
    if (!didAutoPromptPaletteRef.current) {
      const timer = window.setTimeout(() => {
        if (!mySeatRef.current && currentUserRef.current) {
          didAutoPromptPaletteRef.current = true;
          setPaletteModalOpen(true);
        }
      }, 350);
      return () => window.clearTimeout(timer);
    }
  }, [currentUser, mySeat, seatsLoaded, isReadOnlyArchive]);

  // Socket.IO connection for live online presence, remote cursors, and instant cell relay
  useEffect(() => {
    const socket = io('/collab-crossword', {
      query: { edition: viewingEdition },
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('edition:switch', { edition: viewingEdition });
      if (isReadOnlyArchive) return;
      const user = currentUserRef.current;
      const seat = mySeatRef.current;
      const palette = seat ? getCollabColor(seat.colorId) : null;
      if (user && seat && palette) {
        const currentWordId = activeWordRef.current?.id || null;
        const safeWordId =
          currentWordId && !lockedClueOwnersRef.current.has(currentWordId) ? currentWordId : null;
        socket.emit('presence:join', {
          userId: user.uid,
          displayName: getCleanDisplayName(user),
          avatarUrl: user.photoURL || '',
          colorId: seat.colorId,
          colorHex: palette.inkHex,
          darkHex: palette.darkHex,
          row: selectedCellRef.current.row,
          col: selectedCellRef.current.col,
          direction: directionRef.current,
          activeWordId: safeWordId,
        });
      }
    });

    socket.on('collab:edition-status', (status: CollabEditionStatus) => {
      if (status && typeof status.v1Completed === 'boolean') {
        onEditionStatusUpdate(status, false);
      }
    });

    socket.on('collab:v1-completed', (status: CollabEditionStatus) => {
      if (status && status.v1Completed) {
        onEditionStatusUpdate(status, true);
      }
    });

    socket.on('presence:snapshot', (payload: { edition?: CollabEditionId; players?: LiveCollabPresence[] }) => {
      if (payload?.edition && payload.edition !== viewingEdition) return;
      if (Array.isArray(payload?.players)) {
        setRemotePlayers(payload.players);
      }
    });

    socket.on('presence:cursor-update', (updated: LiveCollabPresence) => {
      if (!updated || !updated.userId) return;
      if (updated.edition && updated.edition !== viewingEdition) return;
      setRemotePlayers((prev) => {
        const idx = prev.findIndex((p) => p.userId === updated.userId);
        if (idx === -1) return [...prev, updated];
        const copy = [...prev];
        copy[idx] = updated;
        return copy;
      });
    });

    socket.on('clue:denied', (payload: ClueLockDeniedPayload) => {
      if (!payload?.wordId || !payload.lockedBy) return;
      const deniedWord = puzzle.wordMap[payload.wordId] || null;
      showClueLockedNotice(deniedWord, payload.lockedBy);

      const fallbackWordId = payload.fallbackWordId || null;
      if (
        fallbackWordId &&
        fallbackWordId !== payload.wordId &&
        !lockedClueOwnersRef.current.has(fallbackWordId) &&
        typeof payload.fallbackRow === 'number' &&
        typeof payload.fallbackCol === 'number'
      ) {
        setSelectedCell({ row: payload.fallbackRow, col: payload.fallbackCol });
        setDirection(payload.fallbackDirection === 'down' ? 'down' : 'across');
        return;
      }

      const openWord = findFirstUnlockedWordRef.current(
        payload.wordId,
        lockedClueOwnersRef.current,
        true
      );
      if (openWord) {
        setSelectedCell({ row: openWord.row, col: openWord.col });
        setDirection(openWord.direction);
        setPanTarget({ row: openWord.row, col: openWord.col, timestamp: Date.now() });
      }
    });

    socket.on(
      'cell:remote',
      (payload: {
        edition?: CollabEditionId;
        row: number;
        col: number;
        letter: string;
        userId: string;
        displayName: string;
        colorId: string;
        colorHex: string;
      }) => {
        if (payload?.edition && payload.edition !== viewingEdition) return;
        if (!payload || typeof payload.row !== 'number' || typeof payload.col !== 'number') return;
        const key = `${payload.row},${payload.col}`;
        setRemoteOptimisticCells((prev) => ({
          ...prev,
          [key]: {
            entry: payload.letter
              ? {
                  letter: payload.letter,
                  colorId: payload.colorId,
                  colorHex: payload.colorHex,
                  userId: payload.userId,
                  displayName: payload.displayName,
                }
              : null,
            ts: Date.now(),
          },
        }));
      }
    );

    socket.on('collab:seats', (payload: { edition?: CollabEditionId; seats?: CollabPlayerSeat[] }) => {
      if (payload?.edition && payload.edition !== viewingEdition) return;
      if (Array.isArray(payload?.seats)) {
        setRelaySeats(payload.seats);
      }
    });

    socket.on(
      'collab:cells-patch',
      (payload: { edition?: CollabEditionId; patch?: Record<string, CollabCellEntry | null> }) => {
        if (payload?.edition && payload.edition !== viewingEdition) return;
        if (!payload?.patch || typeof payload.patch !== 'object') return;
        const patchEntries = Object.entries(payload.patch);
        if (patchEntries.length === 0) return;

        setRelayCells((prev) => {
          const next = { ...prev };
          for (const [k, v] of patchEntries) {
            if (v) next[k] = v;
            else delete next[k];
          }
          return next;
        });

        setRemoteOptimisticCells((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const [k] of patchEntries) {
            if (k in next) {
              delete next[k];
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
    );

    socket.on('collab:chat-message', (payload: { edition?: CollabEditionId; message?: CollabChatMessage }) => {
      if (payload?.edition && payload.edition !== viewingEdition) return;
      if (!payload?.message || !payload.message.messageId) return;
      if (isBareClueNumberMessage(payload.message.text || '')) return;
      setRelayChat((prev) => {
        if (prev.some((m) => m.messageId === payload.message!.messageId)) return prev;
        return [...prev, payload.message!].slice(-150);
      });
    });

    socket.on(
      'collab:chat-recolor',
      (payload: { edition?: CollabEditionId; userId?: string; colorId?: string; colorHex?: string }) => {
        if (payload?.edition && payload.edition !== viewingEdition) return;
        if (!payload?.userId || !payload.colorId || !payload.colorHex) return;
        setRelayChat((prev) =>
          prev.map((m) =>
            m.userId === payload.userId
              ? { ...m, colorId: payload.colorId!, colorHex: payload.colorHex! }
              : m
          )
        );
      }
    );

    socket.on('collab:board-reset', (payload?: { edition?: CollabEditionId }) => {
      if (payload?.edition && payload.edition !== viewingEdition) return;
      pendingWritesRef.current.clear();
      firstQueuedAtRef.current = null;
      setRelayCells({});
      setRemoteOptimisticCells({});
      setLocalPendingCells({});
    });

    socket.io.on('reconnect', () => {
      socket.emit('edition:switch', { edition: viewingEdition });
      fetchCollabState(viewingEdition)
        .then((snap) => {
          if (!snap) return;
          setRelaySeats(snap.seats);
          setRelayCells(snap.cells);
          setRelayChat(snap.chat);
        })
        .catch(() => {});
      // Flush any letters queued while offline/disconnected
      if (pendingWritesRef.current.size > 0 && flushPendingWritesRef.current) {
        void flushPendingWritesRef.current();
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [puzzle.wordMap, showClueLockedNotice, viewingEdition, isReadOnlyArchive, onEditionStatusUpdate]);

  // Announce presence whenever signed-in player claims or switches ink color
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;
    if (!isReadOnlyArchive && currentUser && mySeat && myPalette) {
      const currentWordId = activeWord?.id || null;
      const safeWordId =
        currentWordId && !lockedClueOwnersRef.current.has(currentWordId) ? currentWordId : null;
      socket.emit('presence:join', {
        userId: currentUser.uid,
        displayName: getCleanDisplayName(currentUser),
        avatarUrl: currentUser.photoURL || '',
        colorId: mySeat.colorId,
        colorHex: myPalette.inkHex,
        darkHex: myPalette.darkHex,
        row: selectedCell.row,
        col: selectedCell.col,
        direction,
        activeWordId: safeWordId,
      });
    } else {
      socket.emit('presence:leave');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.uid, mySeat?.colorId, isReadOnlyArchive]);

  // Emit cursor movement smoothly via Socket.IO (never emit a clue already locked by someone else)
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || isReadOnlyArchive || !currentUser || !mySeat) return;
    if (activeWord?.id && lockedClueOwners.has(activeWord.id)) return;
    socket.emit('presence:cursor', {
      row: selectedCell.row,
      col: selectedCell.col,
      direction,
      activeWordId: activeWord?.id || null,
    });
  }, [
    selectedCell.row,
    selectedCell.col,
    direction,
    activeWord?.id,
    currentUser,
    mySeat,
    lockedClueOwners,
    isReadOnlyArchive,
  ]);

  // Serialized, atomic, retry-safe cell write flush (prevents out-of-order HTTP races & silent drops)
  const flushPendingWrites = useCallback(
    async (options?: { keepalive?: boolean }) => {
      if (isReadOnlyArchive) return;
      const user = currentUserRef.current;
      const seat = mySeatRef.current;
      if (!user || !seat) return;

      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }

      if (flushInFlightRef.current && !options?.keepalive) {
        return;
      }

      const queued = pendingWritesRef.current;
      if (queued.size === 0) return;

      const batchEntries = Array.from(queued.entries());
      queued.clear();
      firstQueuedAtRef.current = null;

      const editsPayload: CollabCellEditPayload[] = batchEntries.map(([, item]) => ({
        row: item.row,
        col: item.col,
        letter: item.letter,
        wordId: item.wordId,
      }));
      const fallbackWordId =
        batchEntries[batchEntries.length - 1]?.[1].wordId ?? activeWordRef.current?.id ?? null;

      flushInFlightRef.current = true;
      let scheduledRetry = false;

      try {
        const result = await writeCollabSectorCells(
          0,
          editsPayload,
          user,
          seat.colorId,
          fallbackWordId,
          viewingEdition,
          options
        );

        retryAttemptRef.current = 0;

        // Immediately merge authoritative server patch into relayCells so saved letters
        // never depend on Socket.IO bounce-back or expire from an optimistic cache
        const patchEntries = Object.entries(result.appliedPatch || {});
        if (patchEntries.length > 0) {
          setRelayCells((prev) => {
            const next = { ...prev };
            for (const [k, v] of patchEntries) {
              if (v) next[k] = v;
              else delete next[k];
            }
            return next;
          });
        }

        // Clear confirmed edits from localPendingCells ONLY if no newer local edit replaced them
        setLocalPendingCells((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const [key, item] of batchEntries) {
            if (next[key] && next[key].seq === item.seq) {
              delete next[key];
              changed = true;
            }
          }
          return changed ? next : prev;
        });

        setRemoteOptimisticCells((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const [key] of batchEntries) {
            if (key in next) {
              delete next[key];
              changed = true;
            }
          }
          return changed ? next : prev;
        });

        setSyncNotice((prev) =>
          prev && (prev.includes('retrying') || prev.includes('Could not save') || prev.includes('Connection'))
            ? null
            : prev
        );

        const totalLettersAdded = batchEntries.filter(([, item]) => item.letter !== '').length;
        if (totalLettersAdded > 0 && !options?.keepalive) {
          updateCollabSeatStats(
            user,
            seat.colorId,
            seat.lettersPlaced + totalLettersAdded,
            seat.wordsSolved,
            viewingEdition
          ).catch(() => {});
        }
      } catch (err) {
        const isTypedErr = err instanceof CollabCellWriteError;
        const appliedPatch = isTypedErr ? err.appliedPatch : undefined;
        if (appliedPatch && Object.keys(appliedPatch).length > 0) {
          setRelayCells((prev) => {
            const next = { ...prev };
            for (const [k, v] of Object.entries(appliedPatch)) {
              if (v) next[k] = v;
              else delete next[k];
            }
            return next;
          });
        }

        const shouldRetry = !isTypedErr || err.retryable;
        if (shouldRetry) {
          // Re-queue unsuperseded edits so no player answers are ever lost on transient errors
          for (const [key, item] of batchEntries) {
            const newer = pendingWritesRef.current.get(key);
            if (!newer || newer.seq < item.seq) {
              pendingWritesRef.current.set(key, item);
            }
          }
          retryAttemptRef.current = Math.min(6, retryAttemptRef.current + 1);
          const delayMs = Math.min(15000, 900 * Math.pow(2, retryAttemptRef.current - 1));
          scheduledRetry = true;
          if (!options?.keepalive) {
            setSyncNotice('Connection hiccup — retrying your saved letters automatically...');
            retryTimerRef.current = window.setTimeout(() => {
              retryTimerRef.current = null;
              void flushPendingWritesRef.current?.();
            }, delayMs);
          }
        } else if (isTypedErr && err.reason === 'AUTH_REQUIRED') {
          // Preserve typed letters in the queue and prompt sign-in refresh so nothing is silently dropped
          for (const [key, item] of batchEntries) {
            const newer = pendingWritesRef.current.get(key);
            if (!newer || newer.seq < item.seq) {
              pendingWritesRef.current.set(key, item);
            }
          }
          setSyncNotice(err.message || 'Please sign in again to save your letters.');
          setAuthModalOpen(true);
        } else {
          // Non-retryable rejection (e.g., clue locked by another player or archived board):
          // remove rejected local pending edits so UI reconciles cleanly with server state
          setLocalPendingCells((prev) => {
            let changed = false;
            const next = { ...prev };
            for (const [key, item] of batchEntries) {
              if (next[key] && next[key].seq === item.seq) {
                delete next[key];
                changed = true;
              }
            }
            return changed ? next : prev;
          });
          setSyncNotice(
            isTypedErr
              ? err.message
              : 'Could not save a letter edit — please check your connection.'
          );
        }
      } finally {
        flushInFlightRef.current = false;
        // Drain any new edits typed while this POST was in flight
        if (!scheduledRetry && !options?.keepalive && pendingWritesRef.current.size > 0) {
          void flushPendingWritesRef.current?.();
        }
      }
    },
    [viewingEdition, isReadOnlyArchive]
  );

  flushPendingWritesRef.current = flushPendingWrites;

  const scheduleSectorCellWrite = useCallback(
    (row: number, col: number, letter: string, flushImmediately = false) => {
      const user = currentUserRef.current;
      const seat = mySeatRef.current;
      const palette = seat ? getCollabColor(seat.colorId) : null;
      if (!user || !seat || !palette) return;

      const cell = puzzle.cells[row]?.[col];
      if (!cell || !cell.solution) return;

      const key = `${row},${col}`;
      const displayName = getCleanDisplayName(user);
      const seq = ++editSeqRef.current;
      const wordIdAtEdit = activeWordRef.current?.id || null;

      // Pin local pending state (never expires until server confirms or rejects this exact seq)
      setLocalPendingCells((prev) => ({
        ...prev,
        [key]: {
          entry: letter
            ? {
                letter,
                colorId: seat.colorId,
                colorHex: palette.inkHex,
                userId: user.uid,
                displayName,
              }
            : null,
          seq,
        },
      }));

      // Sub-50ms Socket.IO relay to other online browsers
      socketRef.current?.emit('cell:update', {
        row,
        col,
        letter,
        wordId: wordIdAtEdit,
      });

      // Queue atomic server persistence with per-cell wordId captured at keystroke time
      pendingWritesRef.current.set(key, { row, col, letter, wordId: wordIdAtEdit, seq });
      const now = Date.now();
      if (firstQueuedAtRef.current === null) {
        firstQueuedAtRef.current = now;
      }

      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }

      // Flush right away when completing a word or when continuous typing exceeds max-wait (550ms)
      if (flushImmediately || now - firstQueuedAtRef.current >= 550) {
        void flushPendingWrites();
      } else {
        flushTimerRef.current = window.setTimeout(() => {
          flushTimerRef.current = null;
          void flushPendingWrites();
        }, 160);
      }
    },
    [puzzle.cells, flushPendingWrites]
  );

  // Flush pending edits automatically on reconnect, online event, auth recovery, tab hide, pagehide, and unmount
  useEffect(() => {
    const handleOnline = () => {
      if (pendingWritesRef.current.size > 0) {
        void flushPendingWrites();
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && pendingWritesRef.current.size > 0) {
        void flushPendingWrites({ keepalive: true });
      }
    };
    const handlePageHide = () => {
      if (pendingWritesRef.current.size > 0) {
        void flushPendingWrites({ keepalive: true });
      }
    };

    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      if (pendingWritesRef.current.size > 0) {
        void flushPendingWrites({ keepalive: true });
      }
    };
  }, [flushPendingWrites]);

  // If user re-authenticated or claimed a seat while edits were queued, flush them right away
  useEffect(() => {
    if (currentUser && mySeat && pendingWritesRef.current.size > 0) {
      void flushPendingWrites();
    }
  }, [currentUser?.uid, mySeat?.colorId, flushPendingWrites]);

  // Require sign-in, claimed color, and an unlocked clue before editing cells
  const ensureCanType = useCallback((): boolean => {
    if (isReadOnlyArchive) return false;
    if (!currentUser) {
      setAuthModalOpen(true);
      return false;
    }
    if (!mySeat) {
      setPaletteModalOpen(true);
      return false;
    }
    if (activeWord) {
      const owner = lockedClueOwners.get(activeWord.id);
      if (owner) {
        showClueLockedNotice(activeWord, owner);
        return false;
      }
    }
    return true;
  }, [isReadOnlyArchive, currentUser, mySeat, activeWord, lockedClueOwners, showClueLockedNotice]);

  const handleSelectCell = useCallback(
    (row: number, col: number) => {
      const cell = puzzle.cells[row]?.[col];
      if (!cell || !cell.solution) return;

      const acrossWord = cell.acrossWordId ? puzzle.wordMap[cell.acrossWordId] || null : null;
      const downWord = cell.downWordId ? puzzle.wordMap[cell.downWordId] || null : null;
      const acrossOwner = acrossWord ? lockedClueOwners.get(acrossWord.id) || null : null;
      const downOwner = downWord ? lockedClueOwners.get(downWord.id) || null : null;

      if (selectedCell.row === row && selectedCell.col === col) {
        if (acrossWord && downWord) {
          const nextDir: Direction = direction === 'across' ? 'down' : 'across';
          const targetWord = nextDir === 'across' ? acrossWord : downWord;
          const targetOwner = nextDir === 'across' ? acrossOwner : downOwner;
          if (targetOwner) {
            showClueLockedNotice(targetWord, targetOwner);
            return;
          }
          setDirection(nextDir);
        }
      } else {
        const preferredDir: Direction =
          direction === 'across'
            ? acrossWord
              ? 'across'
              : 'down'
            : downWord
            ? 'down'
            : 'across';
        const alternateDir: Direction = preferredDir === 'across' ? 'down' : 'across';
        const preferredWord = preferredDir === 'across' ? acrossWord : downWord;
        const preferredOwner = preferredDir === 'across' ? acrossOwner : downOwner;
        const alternateWord = alternateDir === 'across' ? acrossWord : downWord;
        const alternateOwner = alternateDir === 'across' ? acrossOwner : downOwner;

        if (preferredWord && !preferredOwner) {
          setSelectedCell({ row, col });
          setDirection(preferredDir);
        } else if (alternateWord && !alternateOwner) {
          setSelectedCell({ row, col });
          setDirection(alternateDir);
        } else {
          const blockingWord = preferredWord || alternateWord;
          const blockingOwner = preferredOwner || alternateOwner;
          if (blockingOwner) {
            showClueLockedNotice(blockingWord, blockingOwner);
          }
          return;
        }
      }

      // Clear any previous clue pan target so viewport resize (mobile keyboard) never jumps back
      setPanTarget(null);

      if (window.innerWidth < 1024 && mobileInputRef.current) {
        const inputEl = mobileInputRef.current;
        inputEl.value = ' ';
        inputEl.focus({ preventScroll: true });
        try {
          inputEl.setSelectionRange(1, 1);
        } catch {
          // Ignore selection range errors on unsupported mobile browsers
        }
      }
    },
    [
      puzzle.cells,
      puzzle.wordMap,
      selectedCell.row,
      selectedCell.col,
      direction,
      lockedClueOwners,
      showClueLockedNotice,
    ]
  );

  const handleSelectWord = useCallback(
    (w: PlacedWord) => {
      const owner = lockedClueOwners.get(w.id);
      if (owner) {
        showClueLockedNotice(w, owner);
        return;
      }
      setSelectedCell({ row: w.row, col: w.col });
      setDirection(w.direction);
      setPanTarget({ row: w.row, col: w.col, timestamp: Date.now() });
    },
    [lockedClueOwners, showClueLockedNotice]
  );

  const handleJumpToClueRef = useCallback(
    (clueNumber: number, dir?: Direction) => {
      const exact = dir
        ? puzzle.words.find((w) => w.number === clueNumber && w.direction === dir)
        : undefined;
      const fallback = puzzle.words.find((w) => w.number === clueNumber);
      const target = exact || fallback;
      if (target) {
        handleSelectWord(target);
      }
    },
    [puzzle.words, handleSelectWord]
  );

  const handleJumpToCoords = useCallback(
    (row: number, col: number) => {
      const clampedR = Math.max(0, Math.min(puzzle.rows - 1, row));
      const clampedC = Math.max(0, Math.min(puzzle.cols - 1, col));
      const cell = puzzle.cells[clampedR]?.[clampedC];
      if (cell && cell.solution) {
        const acrossUnlocked = Boolean(cell.acrossWordId && !lockedClueOwners.has(cell.acrossWordId));
        const downUnlocked = Boolean(cell.downWordId && !lockedClueOwners.has(cell.downWordId));
        if (acrossUnlocked) {
          setSelectedCell({ row: clampedR, col: clampedC });
          setDirection('across');
        } else if (downUnlocked) {
          setSelectedCell({ row: clampedR, col: clampedC });
          setDirection('down');
        }
      }
      setPanTarget({ row: clampedR, col: clampedC, timestamp: Date.now() });
    },
    [puzzle, lockedClueOwners]
  );

  const toggleActiveDirection = useCallback(() => {
    const cell = puzzle.cells[selectedCell.row]?.[selectedCell.col];
    if (!cell) return;
    if (cell.acrossWordId && cell.downWordId) {
      const nextDir: Direction = direction === 'across' ? 'down' : 'across';
      const targetWordId = nextDir === 'across' ? cell.acrossWordId : cell.downWordId;
      const owner = lockedClueOwners.get(targetWordId);
      if (owner) {
        showClueLockedNotice(puzzle.wordMap[targetWordId], owner);
        return;
      }
      setDirection(nextDir);
    }
  }, [puzzle.cells, puzzle.wordMap, selectedCell, direction, lockedClueOwners, showClueLockedNotice]);

  const stepToAdjacentWord = useCallback(
    (delta: 1 | -1) => {
      const total = puzzle.words.length;
      if (total === 0) return;
      const idx = activeWord ? puzzle.words.findIndex((w) => w.id === activeWord.id) : -1;
      // First pass: skip completed/correct words AND clues currently locked by another player
      for (let step = 1; step <= total; step++) {
        const nextIdx =
          idx === -1
            ? delta > 0
              ? (step - 1) % total
              : (total - step) % total
            : (idx + delta * step + total * 2) % total;
        const candidate = puzzle.words[nextIdx];
        if (!solvedWordIds.has(candidate.id) && !lockedClueOwners.has(candidate.id)) {
          handleSelectWord(candidate);
          return;
        }
      }
      // Fallback if all clues are solved: move to any unlocked clue
      for (let step = 1; step <= total; step++) {
        const nextIdx =
          idx === -1
            ? (step - 1) % total
            : (idx + delta * step + total * 2) % total;
        const candidate = puzzle.words[nextIdx];
        if (!lockedClueOwners.has(candidate.id)) {
          handleSelectWord(candidate);
          return;
        }
      }
    },
    [puzzle.words, activeWord, solvedWordIds, lockedClueOwners, handleSelectWord]
  );

  const handleFindUnsolved = useCallback(() => {
    const startIdx = activeWord ? puzzle.words.findIndex((w) => w.id === activeWord.id) : -1;
    const total = puzzle.words.length;
    for (let offset = 1; offset <= total; offset++) {
      const candidate = puzzle.words[(startIdx + offset + total) % total];
      if (!solvedWordIds.has(candidate.id) && !lockedClueOwners.has(candidate.id)) {
        handleSelectWord(candidate);
        return;
      }
    }
  }, [puzzle.words, activeWord, solvedWordIds, lockedClueOwners, handleSelectWord]);

  // Handle letter typing
  const handleLetterInput = useCallback(
    (rawChar: string) => {
      const ch = rawChar.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 1);
      if (!ch) return;
      if (!ensureCanType()) return;

      const { row, col } = selectedCell;
      const cell = puzzle.cells[row]?.[col];
      if (!cell || !cell.solution) return;

      const key = `${row},${col}`;
      if (!lockedCells.has(key)) {
        // Check if this letter completes the active word cleanly so we flush immediately
        let completesActiveWord = false;
        if (activeWord) {
          const dr = activeWord.direction === 'down' ? 1 : 0;
          const dc = activeWord.direction === 'across' ? 1 : 0;
          let completesWord = true;
          for (let i = 0; i < activeWord.length; i++) {
            const rr = activeWord.row + dr * i;
            const cc = activeWord.col + dc * i;
            const letterAt = rr === row && cc === col ? ch : collabCells[`${rr},${cc}`]?.letter;
            if (letterAt !== activeWord.word[i]) {
              completesWord = false;
              break;
            }
          }
          completesActiveWord = completesWord;
        }

        scheduleSectorCellWrite(row, col, ch, completesActiveWord);
        sound.playKeyPress(ch.charCodeAt(0));

        if (activeWord && completesActiveWord && !solvedWordIds.has(activeWord.id)) {
          sound.playWordSolved();
          if (currentUser && mySeat) {
            updateCollabSeatStats(
              currentUser,
              mySeat.colorId,
              mySeat.lettersPlaced + 1,
              mySeat.wordsSolved + 1,
              viewingEdition
            ).catch(() => {});
          }
        }
      }

      // Advance cursor along active word
      if (activeWord) {
        const dr = activeWord.direction === 'down' ? 1 : 0;
        const dc = activeWord.direction === 'across' ? 1 : 0;
        const curPos = activeWord.direction === 'down' ? row - activeWord.row : col - activeWord.col;
        for (let step = curPos + 1; step < activeWord.length; step++) {
          const nr = activeWord.row + dr * step;
          const nc = activeWord.col + dc * step;
          if (!lockedCells.has(`${nr},${nc}`)) {
            setSelectedCell({ row: nr, col: nc });
            return;
          }
        }
        if (curPos + 1 < activeWord.length) {
          setSelectedCell({
            row: activeWord.row + dr * (curPos + 1),
            col: activeWord.col + dc * (curPos + 1),
          });
        }
      }
    },
    [
      ensureCanType,
      selectedCell,
      puzzle.cells,
      lockedCells,
      scheduleSectorCellWrite,
      activeWord,
      collabCells,
      solvedWordIds,
      currentUser,
      mySeat,
      viewingEdition,
    ]
  );

  const handleBackspace = useCallback(() => {
    if (!ensureCanType()) return;
    const { row, col } = selectedCell;
    const key = `${row},${col}`;

    if (collabCells[key] && !lockedCells.has(key)) {
      scheduleSectorCellWrite(row, col, '');
      return;
    }

    if (activeWord) {
      const dr = activeWord.direction === 'down' ? 1 : 0;
      const dc = activeWord.direction === 'across' ? 1 : 0;
      const curPos = activeWord.direction === 'down' ? row - activeWord.row : col - activeWord.col;
      if (curPos > 0) {
        const pr = activeWord.row + dr * (curPos - 1);
        const pc = activeWord.col + dc * (curPos - 1);
        setSelectedCell({ row: pr, col: pc });
        if (!lockedCells.has(`${pr},${pc}`)) {
          scheduleSectorCellWrite(pr, pc, '');
        }
      }
    }
  }, [ensureCanType, selectedCell, collabCells, lockedCells, scheduleSectorCellWrite, activeWord]);

  // Hints (reveals stamped with the requesting player's ink color)
  const handleHintEdgeLetter = useCallback(() => {
    if (!activeWord || !ensureCanType()) return;
    const dr = activeWord.direction === 'down' ? 1 : 0;
    const dc = activeWord.direction === 'across' ? 1 : 0;
    const firstR = activeWord.row;
    const firstC = activeWord.col;
    const lastR = activeWord.row + dr * (activeWord.length - 1);
    const lastC = activeWord.col + dc * (activeWord.length - 1);

    if (collabCells[`${firstR},${firstC}`]?.letter !== activeWord.word[0]) {
      scheduleSectorCellWrite(firstR, firstC, activeWord.word[0]);
      sound.playHint();
    } else if (
      collabCells[`${lastR},${lastC}`]?.letter !== activeWord.word[activeWord.length - 1]
    ) {
      scheduleSectorCellWrite(lastR, lastC, activeWord.word[activeWord.length - 1]);
      sound.playHint();
    }
  }, [activeWord, ensureCanType, collabCells, scheduleSectorCellWrite]);

  const handleHintRevealSquare = useCallback(() => {
    if (!ensureCanType()) return;
    const cell = puzzle.cells[selectedCell.row]?.[selectedCell.col];
    if (!cell || !cell.solution) return;
    if (lockedCells.has(`${cell.row},${cell.col}`)) return;
    scheduleSectorCellWrite(cell.row, cell.col, cell.solution);
    sound.playHint();
  }, [ensureCanType, puzzle.cells, selectedCell, lockedCells, scheduleSectorCellWrite]);

  // Global keyboard handler (safely ignores inputs/textareas/selects so Chat & Search type cleanly)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paletteModalOpen || authModalOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleLetterInput(e.key);
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        handleBackspace();
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        toggleActiveDirection();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        stepToAdjacentWord(e.shiftKey ? -1 : 1);
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const dr = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        const dc = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        let nr = selectedCell.row + dr;
        let nc = selectedCell.col + dc;
        while (nr >= 0 && nr < puzzle.rows && nc >= 0 && nc < puzzle.cols) {
          const nextCell = puzzle.cells[nr][nc];
          if (nextCell?.solution) {
            const preferredDir: Direction =
              dr !== 0
                ? nextCell.downWordId
                  ? 'down'
                  : 'across'
                : nextCell.acrossWordId
                ? 'across'
                : 'down';
            const alternateDir: Direction = preferredDir === 'across' ? 'down' : 'across';
            const preferredWordId =
              preferredDir === 'across' ? nextCell.acrossWordId : nextCell.downWordId;
            const alternateWordId =
              alternateDir === 'across' ? nextCell.acrossWordId : nextCell.downWordId;

            if (preferredWordId && !lockedClueOwners.has(preferredWordId)) {
              setSelectedCell({ row: nr, col: nc });
              setDirection(preferredDir);
              return;
            }
            if (alternateWordId && !lockedClueOwners.has(alternateWordId)) {
              setSelectedCell({ row: nr, col: nc });
              setDirection(alternateDir);
              return;
            }
            const lockedId = preferredWordId || alternateWordId;
            const owner = lockedId ? lockedClueOwners.get(lockedId) : undefined;
            if (owner) {
              showClueLockedNotice(lockedId ? puzzle.wordMap[lockedId] : null, owner);
            }
            return;
          }
          nr += dr;
          nc += dc;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    paletteModalOpen,
    authModalOpen,
    handleLetterInput,
    handleBackspace,
    toggleActiveDirection,
    stepToAdjacentWord,
    selectedCell,
    puzzle,
    lockedClueOwners,
    showClueLockedNotice,
  ]);

  // Color seat actions (initial claim & one-time colour change with instant board recoloring)
  const handleClaimColor = useCallback(
    async (colorId: string) => {
      if (isReadOnlyArchive) {
        return { ok: false, message: 'Volume 1 is complete and archived in read-only mode.' };
      }
      if (!currentUser) {
        setAuthModalOpen(true);
        return { ok: false, message: 'Sign in required.' };
      }
      const res = await claimCollabColorSeat(currentUser, colorId, mySeat?.colorId, viewingEdition);
      if (!res.ok) {
        if (res.reason === 'AUTH_REQUIRED') {
          setAuthModalOpen(true);
        }
        return { ok: false, message: res.message };
      }

      // Immediately reflect the claimed/updated seat in local state so UI never lags
      setRelaySeats((prev) => {
        const filtered = prev.filter(
          (s) => s.userId !== res.seat.userId && s.colorId !== res.seat.colorId
        );
        return [...filtered, res.seat].sort((a, b) => a.colorId.localeCompare(b.colorId));
      });

      if (res.changedColor) {
        const newColorId = res.seat.colorId;
        const newColorHex = res.seat.colorHex;
        if (Object.keys(res.recoloredPatch).length > 0) {
          setRelayCells((prev) => ({ ...prev, ...res.recoloredPatch }));
        } else {
          setRelayCells((prev) => {
            let changed = false;
            const next = { ...prev };
            for (const [k, cell] of Object.entries(prev)) {
              if (cell.userId === currentUser.uid) {
                next[k] = { ...cell, colorId: newColorId, colorHex: newColorHex };
                changed = true;
              }
            }
            return changed ? next : prev;
          });
        }
        setLocalPendingCells((prev) => {
          if (Object.keys(prev).length === 0) return prev;
          const next = { ...prev };
          for (const [k, item] of Object.entries(prev)) {
            if (item.entry && item.entry.userId === currentUser.uid) {
              next[k] = {
                ...item,
                entry: { ...item.entry, colorId: newColorId, colorHex: newColorHex },
              };
            }
          }
          return next;
        });
        setRemoteOptimisticCells((prev) => {
          if (Object.keys(prev).length === 0) return prev;
          const next = { ...prev };
          for (const [k, item] of Object.entries(prev)) {
            if (item.entry && item.entry.userId === currentUser.uid) {
              next[k] = {
                ...item,
                entry: { ...item.entry, colorId: newColorId, colorHex: newColorHex },
              };
            }
          }
          return next;
        });
        setRelayChat((prev) =>
          prev.map((m) =>
            m.userId === currentUser.uid
              ? { ...m, colorId: newColorId, colorHex: newColorHex }
              : m
          )
        );
        const pickedName = getCollabColor(newColorId)?.name || newColorId;
        setSyncNotice(
          res.recoloredCellsCount > 0
            ? `Colour changed to ${pickedName} — ${res.recoloredCellsCount.toLocaleString()} of your answers recoloured!`
            : `Colour changed to ${pickedName} (one-time change used).`
        );
      }

      return { ok: true };
    },
    [currentUser, mySeat?.colorId, viewingEdition, isReadOnlyArchive]
  );

  const handleSendChat = useCallback(
    async (text: string) => {
      if (isReadOnlyArchive) return;
      if (!currentUser) {
        setAuthModalOpen(true);
        return;
      }
      const res = await sendCollabChatMessage(
        currentUser,
        mySeat?.colorId || '',
        text,
        viewingEdition
      );
      if (!res.ok) {
        if (res.authRequired) {
          setAuthModalOpen(true);
          return;
        }
        throw new Error(res.message);
      }
    },
    [currentUser, mySeat?.colorId, viewingEdition, isReadOnlyArchive]
  );

  const isAdminUser =
    currentUser?.email?.toLowerCase() === 'phreakfrog@gmail.com';

  const handleAdminReset = async () => {
    if (!isAdminUser || resetBusy) return;
    setResetBusy(true);
    try {
      await adminResetCollabBoard(viewingEdition);
      pendingWritesRef.current.clear();
      firstQueuedAtRef.current = null;
      setRemoteOptimisticCells({});
      setLocalPendingCells({});
      setSyncNotice('Shared board has been reset.');
    } catch {
      setSyncNotice('Unable to reset board right now.');
    } finally {
      setResetBusy(false);
    }
  };

  const handleAdminRestoreFromFirestore = async () => {
    if (!isAdminUser || restoreBusy) return;
    setRestoreBusy(true);
    setSyncNotice('Reading previous Colossal Co-Op progress from Firestore...');
    try {
      const res = await adminRestoreCollabFromFirestore(viewingEdition);
      if (res.state) {
        setRelaySeats(res.state.seats);
        setRelayCells(res.state.cells);
        setRelayChat(res.state.chat);
        setRemoteOptimisticCells({});
      }
      setSyncNotice(res.message);
    } catch {
      setSyncNotice('Unable to restore Colossal Co-Op progress right now.');
    } finally {
      setRestoreBusy(false);
    }
  };

  const openChatPanel = () => {
    setSidebarTab('chat');
    if (window.innerWidth >= 1024) setIsDesktopSidebarOpen(true);
    else setIsMobileSidebarOpen(true);
  };

  const openCluesPanel = () => {
    setSidebarTab('clues');
    if (window.innerWidth >= 1024) setIsDesktopSidebarOpen(true);
    else setIsMobileSidebarOpen(true);
  };

  const openPlayersPanel = () => {
    setSidebarTab('players');
    if (window.innerWidth >= 1024) setIsDesktopSidebarOpen(true);
    else setIsMobileSidebarOpen(true);
  };

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden flex flex-col bg-[#FBF8F1] dark:bg-[#11031A] text-[#2B0938] dark:text-[#F5F3F7] select-none transition-colors">
      {/* Hidden touch-friendly input so mobile soft keyboards type straight onto the grid */}
      <input
        ref={mobileInputRef}
        type="text"
        inputMode="text"
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        aria-label="Crossword letter input"
        tabIndex={-1}
        defaultValue=" "
        onKeyDown={(e) => {
          if (e.key === 'Backspace') {
            e.preventDefault();
            lastMobileBackspaceAtRef.current = Date.now();
            handleBackspace();
          }
        }}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === '') {
            // Prevent Android/iOS soft keyboards from double-firing Backspace on both keydown & change
            if (Date.now() - lastMobileBackspaceAtRef.current > 60) {
              lastMobileBackspaceAtRef.current = Date.now();
              handleBackspace();
            }
          } else {
            const val = raw.replace(/[^a-zA-Z]/g, '');
            if (val) handleLetterInput(val.slice(-1).toUpperCase());
          }
          e.target.value = ' ';
          try {
            e.target.setSelectionRange(1, 1);
          } catch {
            // Ignore selection range errors
          }
        }}
        className="fixed top-0 left-0 w-px h-px opacity-0 pointer-events-none text-[16px] leading-none caret-transparent border-0 p-0 m-0"
      />

      {/* TOP HUD BAR (Full Atlas Mode — hidden in Stream Mode where controls live in Stream Menu) */}
      {!streamLayout && (
        <header className="min-h-12 sm:min-h-14 py-1.5 px-2 sm:px-4 gap-1.5 sm:gap-2.5 bg-white/95 dark:bg-[#1a0624]/95 border-b border-purple-200 dark:border-purple-900/60 flex flex-wrap items-center justify-between shrink-0 z-30 backdrop-blur-md">
          {/* Left: Back + Brand + Coordinates */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <Link
              to="/solo-games"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-bold text-[#4a1259] dark:text-amber-300 bg-purple-100/80 dark:bg-purple-900/50 hover:bg-purple-200/80 dark:hover:bg-purple-800/60 border border-purple-200/80 dark:border-purple-700/60 transition-colors whitespace-nowrap shrink-0"
              title="Back to Solo Games"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Solo Games</span>
            </Link>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <img
                src="/assets/aistudio/3d_logo_944e5372.png"
                alt="Colossal Co-Op"
                referrerPolicy="no-referrer"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full object-contain drop-shadow"
              />
              <div className="leading-tight">
                <div className="text-sm sm:text-base font-extrabold tracking-tight text-[#3b0d47] dark:text-white whitespace-nowrap">
                  Colossal <span className="text-amber-500 dark:text-[#F6C915]">Co-Op</span>
                  {v1Completed && (
                    <span className="ml-1.5 text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-700 dark:text-[#F6C915] border border-amber-400/40 align-middle">
                      {isReadOnlyArchive ? 'Vol. 1 Archive' : 'Edition 2'}
                    </span>
                  )}
                </div>
                <div className="hidden md:block text-[10px] font-mono text-slate-500 dark:text-purple-300/80 truncate max-w-[190px]">
                  {currentSector?.name}
                </div>
              </div>
            </div>
          </div>

          {/* Center Progress Readout */}
          <div className="hidden xl:flex items-center gap-3 text-xs font-mono text-slate-600 dark:text-purple-200/90 bg-purple-50/80 dark:bg-[#240938] px-3 py-1.5 rounded-xl border border-purple-200/70 dark:border-purple-800/60">
            <span>
              Solved:{' '}
              <strong className="text-[#3b0d47] dark:text-white">
                {solvedWordIds.size.toLocaleString()}
              </strong>
              /{puzzle.words.length.toLocaleString()}
            </span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span>
              Seated:{' '}
              <strong className="text-amber-600 dark:text-[#F6C915]">
                {seats.length}/{COLLAB_MAX_PLAYERS}
              </strong>
            </span>
            <span aria-hidden="true" className="opacity-40">·</span>
            <span>
              Online:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {remotePlayers.length}
              </strong>
            </span>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Archive / Edition Switcher (only shown once Volume 1 is complete) */}
            {v1Completed && (
              isReadOnlyArchive ? (
                <button
                  type="button"
                  onClick={onOpenLiveV2}
                  title="Jump to the all-new 10,173-clue Edition 2 board"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-extrabold rounded-lg border border-[#D4A437] bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Play Edition 2</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenArchive}
                  title="View the completed 4,535-clue Volume 1 Archive"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#4a1259] dark:text-amber-200 bg-amber-50 dark:bg-[#2a0c42] hover:bg-amber-100 dark:hover:bg-purple-900/70 border border-amber-300/80 dark:border-[#D4A437]/60 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Archive className="w-3.5 h-3.5 text-amber-600 dark:text-[#F6C915]" />
                  <span className="hidden sm:inline">Archive (Vol. 1)</span>
                  <span className="sm:hidden">Vol. 1</span>
                </button>
              )
            )}

            {/* Full Atlas / Stream Mode Switcher */}
            <button
              type="button"
              onClick={() => handleToggleStreamLayout(true)}
              title="Switch to 12×12 Stream Mode"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Monitor className="w-3.5 h-3.5 text-amber-500 dark:text-[#F6C915]" />
              <span className="hidden sm:inline">Stream 12×12</span>
            </button>

            {/* Exclusive Ink Color Seat & One-Time Change Button (hidden in Read-Only Archive) */}
            {!isReadOnlyArchive && (
              mySeat ? (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPaletteModalOpen(true)}
                    title={
                      mySeat.colorChanged
                        ? `Your Ink: ${myPalette?.name || mySeat.colorId} (Colour locked)`
                        : `Your Ink: ${myPalette?.name || mySeat.colorId} — Click to use your one-time colour change`
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-extrabold rounded-lg border bg-white dark:bg-[#240938] text-[#2B0938] dark:text-white border-[#D4A437] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span
                      style={{ backgroundColor: mySeat.colorHex }}
                      className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                    />
                    <span className="hidden md:inline max-w-[96px] truncate">
                      {myPalette?.name || 'My Ink'}
                    </span>
                    {mySeat.colorChanged && (
                      <Lock className="w-3 h-3 text-slate-400 dark:text-purple-300 shrink-0" />
                    )}
                  </button>
                  {!mySeat.colorChanged && (
                    <button
                      type="button"
                      onClick={() => setPaletteModalOpen(true)}
                      title="Use your one-time colour change and recolour all of your answers"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-extrabold rounded-lg border border-[#D4A437] bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Palette className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden sm:inline">Change Colour</span>
                      <span className="sm:hidden">Swap</span>
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setPaletteModalOpen(true)}
                  title="Pick your exclusive font colour"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-extrabold rounded-lg border bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] border-[#D4A437] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Palette className="w-3.5 h-3.5 shrink-0" />
                  <span>Pick Colour</span>
                </button>
              )
            )}

            {/* Zoom Controls */}
            <div className="hidden md:flex items-center bg-purple-50 dark:bg-[#11031A] border border-purple-200 dark:border-purple-800/70 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setCellSize((s) => Math.max(24, s - 6))}
                title="Zoom Out"
                className="p-1 text-[#4a1259] dark:text-purple-200 hover:text-[#2B0938] dark:hover:text-white rounded cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-1 text-[11px] font-mono font-bold text-amber-600 dark:text-[#F6C915]">
                {cellSize}px
              </span>
              <button
                type="button"
                onClick={() => setCellSize((s) => Math.min(76, s + 6))}
                title="Zoom In"
                className="p-1 text-[#4a1259] dark:text-purple-200 hover:text-[#2B0938] dark:hover:text-white rounded cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setCellSize(48);
                  setPanTarget({
                    row: selectedCell.row,
                    col: selectedCell.col,
                    timestamp: Date.now(),
                  });
                }}
                title="Reset View"
                className="p-1 text-[#4a1259] dark:text-purple-200 hover:text-[#2B0938] dark:hover:text-white rounded cursor-pointer border-l border-purple-200/70 dark:border-purple-800/70 ml-0.5 pl-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowErrors((prev) => !prev)}
              title="Check Incorrect Letters"
              className={`inline-flex items-center gap-1 px-2 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                showErrors
                  ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-700 dark:text-emerald-300'
                  : 'bg-purple-50 dark:bg-[#240938] border-purple-200 dark:border-purple-800/70 text-[#4a1259] dark:text-purple-200'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Check</span>
            </button>

            {/* Chat / Sidebar Toggle */}
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth >= 1024) {
                  setIsDesktopSidebarOpen((prev) => !prev);
                } else {
                  setIsMobileSidebarOpen((prev) => !prev);
                }
              }}
              className={`relative inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                isDesktopSidebarOpen
                  ? 'bg-[#F6C915] text-[#1D0830] border-[#D4A437]'
                  : 'bg-purple-50 dark:bg-[#240938] text-[#4a1259] dark:text-purple-100 border-purple-200 dark:border-purple-800/70'
              }`}
            >
              {isDesktopSidebarOpen ? (
                <PanelRightClose className="w-3.5 h-3.5 hidden lg:block" />
              ) : (
                <PanelRightOpen className="w-3.5 h-3.5 hidden lg:block" />
              )}
              <MessageSquare className="w-3.5 h-3.5 lg:hidden" />
              <span>Chat &amp; Clues</span>
              {unreadChatCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                  {unreadChatCount}
                </span>
              )}
            </button>

            {/* Account Button */}
            {currentUser ? (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                title="Account"
                className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold cursor-pointer"
              >
                <UserProfileIcon
                  user={currentUser}
                  className="w-4 h-4 shrink-0"
                  fallback={<UserIcon className="w-3.5 h-3.5" />}
                />
                <span className="max-w-[84px] truncate">{getCleanDisplayName(currentUser)}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2d0938] text-amber-300 border border-amber-400/40 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsMuted(sound.toggleMute())}
              title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
              className="hidden sm:inline-flex p-1.5 text-[#4a1259] dark:text-purple-200 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-rose-500" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-500 dark:text-[#F6C915]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              title={darkMode ? 'Light Mode' : 'Dark Mode'}
              className="p-1.5 text-[#4a1259] dark:text-purple-200 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-[#4a1259]" />
              )}
            </button>
          </div>
        </header>
      )}

      {/* VOLUME 1 READ-ONLY ARCHIVE BANNER */}
      {isReadOnlyArchive && (
        <div className="px-3 sm:px-4 py-2 bg-gradient-to-r from-[#23063A] via-[#370B58] to-[#23063A] border-b border-[#D4A437]/80 text-white flex flex-wrap items-center justify-between gap-2 shrink-0 z-30">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold min-w-0">
            <Trophy className="w-4 h-4 text-[#F6C915] shrink-0" />
            <span className="truncate">
              Volume 1 Archive · Completed 4,535-Clue Trophy Board (Read-Only)
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenLiveV2}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F6C915] hover:bg-[#FFE047] text-[#1D0830] text-xs font-extrabold cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Play New 10,173-Clue Edition 2</span>
          </button>
        </div>
      )}

      {/* MAIN WORKSPACE */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Playfield Column */}
        <div className="flex-1 flex flex-col min-w-0 relative">
          {streamLayout ? (
            /* STREAM MODE TOP CLUE BANNER */
            <div className="w-full bg-white/95 dark:bg-[#1a0624] border-b border-purple-200 dark:border-purple-900/60 flex justify-center shrink-0 z-20 px-1.5">
              <button
                type="button"
                onClick={toggleActiveDirection}
                title="Click or press Space to toggle Across/Down"
                style={{
                  width: streamGridWidthPx > 0 ? `${streamGridWidthPx}px` : '100%',
                  maxWidth: '100%',
                }}
                className="px-2 py-1.5 sm:py-2 hover:bg-purple-50 dark:hover:bg-[#240938] flex flex-col items-center justify-center gap-1 text-center transition-colors cursor-pointer"
              >
                {activeWord ? (
                  <>
                    <div className="flex items-center justify-center gap-2 text-[11px] sm:text-xs shrink-0 flex-wrap">
                      <span className="font-mono font-extrabold text-[#1D0830] bg-[#F6C915] px-2 py-0.5 rounded whitespace-nowrap">
                        {activeWord.number} {activeWord.direction === 'across' ? 'ACROSS' : 'DOWN'}
                      </span>
                      <span className="font-mono font-medium text-slate-600 dark:text-purple-200 whitespace-nowrap">
                        {activeWord.category}
                      </span>
                      {activeWord.isCryptic && (
                        <span className="font-mono font-bold text-amber-600 dark:text-[#F6C915]">
                          Cryptic
                        </span>
                      )}
                      {selectedCellEntry && (
                        <span className="font-mono text-[11px] text-slate-500 dark:text-purple-300">
                          · Ink: <strong style={{ color: darkMode ? getCollabColor(selectedCellEntry.colorId)?.darkHex || '#F6C915' : selectedCellEntry.colorHex }}>{selectedCellEntry.displayName}</strong>
                        </span>
                      )}
                    </div>
                    <div className="w-full h-[14vh] min-h-[84px] max-h-[156px]">
                      <StreamClueText text={activeWord.clue} />
                    </div>
                  </>
                ) : (
                  <div className="h-[14vh] min-h-[84px] max-h-[156px] flex items-center justify-center text-base font-medium text-slate-500 dark:text-purple-300 text-center">
                    Select any white square on the 12×12 grid to view its clue
                  </div>
                )}
              </button>
            </div>
          ) : (
            /* FULL ATLAS TOP CLUE BAR (always visible at top on mobile & desktop so keyboard never obscures it) */
            <div className="flex items-center justify-between gap-1.5 sm:gap-3 px-2 sm:px-4 py-1.5 sm:py-2 bg-white/95 dark:bg-[#1a0624] border-b border-purple-200 dark:border-purple-900/60 shrink-0 z-30 shadow-xs">
              <button
                type="button"
                onClick={() => stepToAdjacentWord(-1)}
                title="Previous Clue (Shift+Tab)"
                aria-label="Previous Clue"
                className="p-2 md:p-1.5 text-[#4a1259] dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/50 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={toggleActiveDirection}
                title="Click or press Space to toggle Across/Down"
                className="flex-1 min-w-0 flex flex-col md:flex-row md:items-center justify-between gap-1 md:gap-4 px-2.5 sm:px-3.5 py-1.5 bg-purple-50/90 dark:bg-[#240938] hover:border-[#F6C915] border border-purple-200 dark:border-purple-800/70 rounded-lg text-left transition-colors cursor-pointer"
              >
                {activeWord ? (
                  <>
                    <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-3 min-w-0">
                      <div className="flex items-center justify-between md:justify-start gap-2 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[11px] sm:text-xs font-extrabold text-[#1D0830] bg-[#F6C915] px-2 py-0.5 rounded whitespace-nowrap shrink-0">
                            {activeWord.number} {activeWord.direction.toUpperCase()}
                          </span>
                          <span className="md:hidden font-mono text-[11px] text-slate-500 dark:text-purple-300 truncate">
                            {activeWord.category}
                            {activeWord.isCryptic ? ' · Cryptic' : ''}
                          </span>
                        </div>
                        <span className="md:hidden inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 dark:text-purple-300 shrink-0">
                          <ArrowLeftRight className="w-3 h-3 text-amber-500 dark:text-[#F6C915]" />
                          <span>Flip</span>
                        </span>
                      </div>
                      <span className="text-xs sm:text-sm font-semibold text-[#2B0938] dark:text-white leading-snug md:truncate">
                        {activeWord.clue}
                      </span>
                    </div>
                    <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 dark:text-purple-300 font-mono whitespace-nowrap shrink-0">
                      <span>{activeWord.category}</span>
                      {activeWord.isCryptic && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-600 dark:text-[#F6C915] font-bold">Cryptic</span>
                        </>
                      )}
                      {selectedCellEntry && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>
                            By{' '}
                            <strong
                              style={{
                                color: darkMode
                                  ? getCollabColor(selectedCellEntry.colorId)?.darkHex || '#F6C915'
                                  : selectedCellEntry.colorHex,
                              }}
                            >
                              {selectedCellEntry.displayName}
                            </strong>
                          </span>
                        </>
                      )}
                      <ArrowLeftRight className="w-3.5 h-3.5 text-amber-500 dark:text-[#F6C915] ml-1" />
                    </div>
                  </>
                ) : (
                  <span className="text-xs sm:text-sm text-slate-500 dark:text-purple-300">
                    Tap any white square on the grid to view its clue
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => stepToAdjacentWord(1)}
                title="Next Clue (Tab)"
                aria-label="Next Clue"
                className="p-2 md:p-1.5 text-[#4a1259] dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/50 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* INTERACTIVE VIRTUALIZED BOARD */}
          <div className="flex-1 relative min-h-0">
            <CollabCrosswordBoard
              puzzle={puzzle}
              collabCells={collabCells}
              lockedCells={lockedCells}
              selectedCell={selectedCell}
              direction={direction}
              activeWord={activeWord}
              cellSize={cellSize}
              defaultCellSize={48}
              streamMode={streamLayout}
              showErrors={showErrors}
              darkMode={darkMode}
              currentUserId={currentUser?.uid || null}
              remotePlayers={remotePlayers}
              lockedClueOwners={lockedClueOwners}
              solvedBursts={solvedBursts}
              panTarget={panTarget}
              onSelectCell={handleSelectCell}
              onZoomChange={setCellSize}
              onResetView={() => {
                setCellSize(48);
                setPanTarget({
                  row: selectedCell.row,
                  col: selectedCell.col,
                  timestamp: Date.now(),
                });
              }}
              onViewportChange={setViewportRect}
              onStreamWidthChange={setStreamGridWidthPx}
              overlayContent={
                <>
                  {clueLockNotice && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 z-40 px-3.5 py-2 rounded-xl bg-[#2B0938]/95 border-2 border-[#D4A437] text-xs font-bold text-white shadow-2xl flex items-center gap-2 max-w-[92vw]"
                    >
                      <span
                        style={{ backgroundColor: clueLockNotice.colorHex }}
                        className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 border border-white/30"
                      >
                        <Lock className="w-3 h-3 text-white" />
                      </span>
                      <span className="truncate">{clueLockNotice.message}</span>
                      <button
                        type="button"
                        onClick={() => setClueLockNotice(null)}
                        className="text-amber-300 hover:text-white cursor-pointer shrink-0"
                        aria-label="Dismiss notice"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {syncNotice && (
                    <div
                      className={`pointer-events-auto absolute ${
                        clueLockNotice ? 'top-14' : 'top-3'
                      } left-1/2 -translate-x-1/2 z-30 px-3.5 py-2 rounded-xl bg-[#2B0938]/95 border border-[#D4A437] text-xs font-semibold text-white shadow-xl flex items-center gap-2.5`}
                    >
                      <span>{syncNotice}</span>
                      <button
                        type="button"
                        onClick={() => setSyncNotice(null)}
                        className="text-amber-300 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {showRadarPopup && (
                    <div
                      onPointerDown={(e) => e.stopPropagation()}
                      onTouchStart={(e) => e.stopPropagation()}
                      onWheel={(e) => e.stopPropagation()}
                      className={`absolute z-30 ${
                        streamLayout ? 'bottom-2 right-2' : 'bottom-2.5 right-2.5'
                      }`}
                    >
                      <CollabMiniMap
                        puzzle={puzzle}
                        collabCells={collabCells}
                        remotePlayers={remotePlayers}
                        activeWord={activeWord}
                        viewportRect={viewportRect}
                        onCenterCell={handleJumpToCoords}
                        onClose={() => setShowRadarPopup(false)}
                        compactStream={streamLayout}
                      />
                    </div>
                  )}
                </>
              }
            />

            {/* Right-edge restore tab when desktop sidebar is collapsed */}
            {!isDesktopSidebarOpen && (
              <button
                type="button"
                onClick={() => setIsDesktopSidebarOpen(true)}
                title="Open Chat, Clues & Players"
                aria-label="Open Chat, Clues and Players"
                className="hidden lg:flex items-center gap-1.5 absolute top-1/2 -translate-y-1/2 right-0 z-30 pl-2.5 pr-2 py-3 bg-[#2B0938]/95 hover:bg-[#3b0d47] text-[#F6C915] border border-r-0 border-[#D4A437] rounded-l-xl shadow-xl cursor-pointer"
              >
                <PanelRightOpen className="w-4 h-4" />
                {unreadChatCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                    {unreadChatCount}
                  </span>
                )}
              </button>
            )}
          </div>

          {/* BOTTOM ACTION & CLUE BAR */}
          <div
            className={`relative bg-white/95 dark:bg-[#1a0624]/95 border-t border-purple-200 dark:border-purple-900/60 ${
              streamLayout ? 'px-2.5 py-2' : 'px-2.5 sm:px-4 py-2 space-y-2'
            } z-30 shrink-0`}
          >
            {/* Stream Mode Popover Menu */}
            {streamLayout && showStreamMenu && (
              <>
                <div
                  className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
                  onClick={() => setShowStreamMenu(false)}
                />
                <div
                  role="dialog"
                  aria-label="Stream Mode Menu"
                  className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-[min(94vw,430px)] bg-white dark:bg-[#1c0729] border-2 border-[#D4A437]/75 rounded-2xl shadow-2xl p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-purple-200 dark:border-purple-800/70">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src="/assets/aistudio/3d_logo_944e5372.png"
                        alt="Colossal Co-Op"
                        className="w-7 h-7 rounded-full object-contain shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-[#3b0d47] dark:text-white truncate">
                          Colossal <span className="text-amber-500 dark:text-[#F6C915]">Co-Op</span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-purple-300 truncate">
                          12×12 Stream · {solvedWordIds.size.toLocaleString()}/{puzzle.words.length.toLocaleString()} solved
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Link
                        to="/solo-games"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#4a1259] dark:text-amber-300 bg-purple-100/80 dark:bg-purple-900/50 border border-purple-200 dark:border-purple-700/60"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Solo Games</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => setShowStreamMenu(false)}
                        aria-label="Close Menu"
                        className="p-1.5 rounded-lg text-[#4a1259] dark:text-purple-200 bg-purple-50 dark:bg-[#2a0c3f] border border-purple-200 dark:border-purple-800/70 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {!isReadOnlyArchive && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowStreamMenu(false);
                          setPaletteModalOpen(true);
                        }}
                        className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-[#1D0830] bg-[#F6C915] hover:bg-[#FFE047] rounded-xl cursor-pointer"
                      >
                        <Palette className="w-4 h-4 shrink-0" />
                        <span className="truncate">
                          {!mySeat
                            ? 'Pick Font Colour'
                            : mySeat.colorChanged
                            ? `Ink: ${myPalette?.name}`
                            : 'Change Colour (1 Left)'}
                        </span>
                      </button>
                    )}

                    {v1Completed && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowStreamMenu(false);
                          if (isReadOnlyArchive) onOpenLiveV2();
                          else onOpenArchive();
                        }}
                        className="flex items-center gap-2 px-3 py-2 text-xs font-bold text-[#4a1259] dark:text-amber-200 bg-amber-50 dark:bg-[#2a0c42] border border-amber-300/80 dark:border-[#D4A437]/60 rounded-xl cursor-pointer"
                      >
                        {isReadOnlyArchive ? (
                          <>
                            <Sparkles className="w-4 h-4 text-amber-500 dark:text-[#F6C915] shrink-0" />
                            <span>Play Edition 2</span>
                          </>
                        ) : (
                          <>
                            <Archive className="w-4 h-4 text-amber-500 dark:text-[#F6C915] shrink-0" />
                            <span>Archive (Vol. 1)</span>
                          </>
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleStreamLayout(false)}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-xl cursor-pointer"
                    >
                      <LayoutGrid className="w-4 h-4 text-amber-500 dark:text-[#F6C915] shrink-0" />
                      <span>Full Atlas View</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowStreamMenu(false);
                        openChatPanel();
                      }}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-xl cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4 text-amber-500 dark:text-[#F6C915] shrink-0" />
                      <span>Team Chat</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowStreamMenu(false);
                        openCluesPanel();
                      }}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-xl cursor-pointer"
                    >
                      <BookOpen className="w-4 h-4 text-amber-500 dark:text-[#F6C915] shrink-0" />
                      <span>{puzzle.words.length.toLocaleString()} Clues</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowStreamMenu(false);
                        openPlayersPanel();
                      }}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-xl cursor-pointer"
                    >
                      <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Players ({seats.length}/{COLLAB_MAX_PLAYERS})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowErrors((prev) => !prev)}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-xl cursor-pointer"
                    >
                      <Eye className="w-4 h-4 shrink-0" />
                      <span>Check: {showErrors ? 'On' : 'Off'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowStreamMenu(false);
                        setAuthModalOpen(true);
                      }}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-xl cursor-pointer"
                    >
                      <LogIn className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {currentUser ? getCleanDisplayName(currentUser) : 'Sign In'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDarkMode((d) => !d)}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-xl cursor-pointer"
                    >
                      {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                      <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
                    </button>
                  </div>

                  {isAdminUser && (
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        disabled={restoreBusy}
                        onClick={() => void handleAdminRestoreFromFirestore()}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-400/70 dark:border-emerald-700/70 cursor-pointer disabled:opacity-50"
                      >
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>{restoreBusy ? 'Restoring Progress...' : 'Admin: Restore Progress from Firestore'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={resetBusy}
                        onClick={() => void handleAdminReset()}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800/70 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{resetBusy ? 'Resetting Shared Grid...' : 'Admin: Reset Shared Grid'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Action Buttons Row */}
            <div
              className={`flex items-center gap-1.5 flex-wrap ${
                streamLayout ? 'justify-center' : 'justify-center sm:justify-between'
              }`}
            >
              {!streamLayout && (
                <div className="hidden sm:flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-purple-300/85">
                  <span>
                    {puzzle.popCultureCount.toLocaleString()} Pop Culture ·{' '}
                    {puzzle.crypticCount.toLocaleString()} Cryptic ·{' '}
                    {puzzle.otherCount.toLocaleString()} Classic Mix
                  </span>
                  {isAdminUser && (
                    <>
                      <button
                        type="button"
                        disabled={restoreBusy}
                        onClick={() => void handleAdminRestoreFromFirestore()}
                        title="Recover previous Colossal Co-Op players, letters, and chat from Firestore into Hostinger MySQL"
                        className="ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-400/70 dark:border-emerald-700/70 cursor-pointer disabled:opacity-50"
                      >
                        <UploadCloud className="w-3 h-3" />
                        <span>{restoreBusy ? 'Restoring...' : 'Restore from Firestore'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={resetBusy}
                        onClick={() => void handleAdminReset()}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-300/70 dark:border-rose-800/70 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{resetBusy ? 'Resetting...' : 'Reset Board'}</span>
                      </button>
                    </>
                  )}
                </div>
              )}

              <div className="flex items-center gap-1.5 flex-wrap justify-center">
                {streamLayout && (
                  <>
                    <button
                      type="button"
                      onClick={() => stepToAdjacentWord(-1)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      <span>Prev</span>
                    </button>
                    <button
                      type="button"
                      onClick={toggleActiveDirection}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5 text-amber-500 dark:text-[#F6C915]" />
                      <span>Flip</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => stepToAdjacentWord(1)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                {!isReadOnlyArchive && (
                  <>
                    <button
                      type="button"
                      onClick={handleHintEdgeLetter}
                      disabled={!activeWord || lockedClueOwners.has(activeWord.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer disabled:opacity-40 whitespace-nowrap"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-amber-500 dark:text-[#F6C915]" />
                      <span>{streamLayout ? 'Edge' : 'Edge Letter'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleHintRevealSquare}
                      disabled={!activeWord || lockedClueOwners.has(activeWord.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer disabled:opacity-40 whitespace-nowrap"
                    >
                      <Compass className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{streamLayout ? 'Square' : 'Reveal Square'}</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleFindUnsolved}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Search className="w-3.5 h-3.5 text-amber-500 dark:text-[#F6C915]" />
                  <span>Next Unsolved</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowRadarPopup((prev) => !prev)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer whitespace-nowrap ${
                    showRadarPopup
                      ? 'bg-[#F6C915] text-[#1D0830] border-[#D4A437]'
                      : 'bg-purple-50 dark:bg-[#240938] text-[#4a1259] dark:text-purple-100 border-purple-200 dark:border-purple-800/70'
                  }`}
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span>Radar</span>
                </button>

                {streamLayout && (
                  <>
                    <button
                      type="button"
                      onClick={openChatPanel}
                      className="relative inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-[#4a1259] dark:text-purple-100 bg-purple-50 dark:bg-[#240938] border border-purple-200 dark:border-purple-800/70 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-amber-500 dark:text-[#F6C915]" />
                      <span>Chat</span>
                      {unreadChatCount > 0 && (
                        <span className="px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold">
                          {unreadChatCount}
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowStreamMenu((prev) => !prev)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-extrabold text-[#1D0830] bg-[#F6C915] hover:bg-[#FFE047] rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <Menu className="w-3.5 h-3.5" />
                      <span>Menu</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* PERSISTENT REAL-TIME CHAT + CLUES + 30-PLAYER SIDEBAR (ACTIVE IN BOTH FULL ATLAS & STREAM MODE!) */}
        <CollabSidebar
          puzzle={puzzle}
          activeTab={sidebarTab}
          onChangeTab={setSidebarTab}
          activeWord={activeWord}
          solvedWordIds={solvedWordIds}
          selectedSectorFilter={selectedSectorFilter}
          onChangeSectorFilter={setSelectedSectorFilter}
          onSelectWord={handleSelectWord}
          messages={chatMessages}
          unreadChatCount={unreadChatCount}
          seats={seats}
          remotePlayers={remotePlayers}
          lockedClueOwners={lockedClueOwners}
          currentUserId={currentUser?.uid || null}
          mySeat={mySeat}
          isSignedIn={!!currentUser}
          darkMode={darkMode}
          onSendMessage={handleSendChat}
          onJumpToClueRef={handleJumpToClueRef}
          onJumpToCoords={handleJumpToCoords}
          onOpenColorPicker={() => setPaletteModalOpen(true)}
          onOpenSignIn={() => setAuthModalOpen(true)}
          isDesktopOpen={isDesktopSidebarOpen}
          onToggleDesktop={() => setIsDesktopSidebarOpen((prev) => !prev)}
          isOpenOnMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          readOnlyArchive={isReadOnlyArchive}
        />
      </div>

      {/* 48-COLOR EXCLUSIVE FONT PALETTE MODAL */}
      <ColorPaletteModal
        isOpen={paletteModalOpen}
        canDismiss={true}
        isSignedIn={!!currentUser}
        currentUserId={currentUser?.uid || null}
        seats={seats}
        mySeat={mySeat}
        onClaimColor={handleClaimColor}
        onOpenSignIn={() => {
          setPaletteModalOpen(false);
          setAuthModalOpen(true);
        }}
        onClose={() => setPaletteModalOpen(false)}
      />

      {/* UNIFIED SITE AUTH MODAL */}
      <UnifiedAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialGameId="mpcolossal"
        initialTab="account"
      />
    </div>
  );
}
