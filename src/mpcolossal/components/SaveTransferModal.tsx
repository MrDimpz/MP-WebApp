import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  FileArchive,
  GitMerge,
  Grid3X3,
  Lightbulb,
  Share2,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { GridScale, SCALE_CONFIG } from '../utils/crosswordGenerator';
import {
  MAX_UPLOAD_BYTES,
  decodeTransferBuffer,
  encodeCompactTransferFile,
  formatFileSize,
  type MpColossalTransferFile,
  type SavedScaleState,
} from '../utils/saveTransferCodec';

export type { MpColossalTransferFile, SavedScaleState };

function formatDuration(secs: number): string {
  const safe = Math.max(0, Math.floor(secs));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const rem = safe % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(rem).padStart(2, '0')}s`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(rem).padStart(2, '0')}s`;
}

interface SaveTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentScale: GridScale;
  currentState: SavedScaleState;
  solvedWordsCount: number;
  totalWordsCount: number;
  defaultPlayerName?: string;
  hasExistingProgressForScale: (scale: GridScale) => boolean;
  onImportState: (transfer: MpColossalTransferFile, mode: 'replace' | 'merge') => void;
}

export const SaveTransferModal: React.FC<SaveTransferModalProps> = ({
  isOpen,
  onClose,
  currentScale,
  currentState,
  solvedWordsCount,
  totalWordsCount,
  defaultPlayerName = '',
  hasExistingProgressForScale,
  onImportState,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [senderName, setSenderName] = useState<string>(defaultPlayerName);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pendingUpload, setPendingUpload] = useState<MpColossalTransferFile | null>(null);
  const [pendingFileName, setPendingFileName] = useState<string>('');
  const [pendingFileSize, setPendingFileSize] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setSenderName((prev) => prev || defaultPlayerName);
      setDownloadNotice(null);
      setUploadError(null);
    }
  }, [isOpen, defaultPlayerName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const scaleCfg = SCALE_CONFIG[currentScale];
  const filledCellsCount = Object.keys(currentState.userGrid).length;

  const handleDownload = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const payload: MpColossalTransferFile = {
        format: 'mp-colossal-save',
        version: 2,
        exportedAt: new Date().toISOString(),
        ...(senderName.trim() ? { exportedBy: senderName.trim().slice(0, 48) } : {}),
        scale: currentScale,
        scaleLabel: scaleCfg.label,
        gridSize: scaleCfg.size,
        summary: {
          filledCells: filledCellsCount,
          solvedWords: solvedWordsCount,
          totalWords: totalWordsCount,
          hintsUsed: currentState.hintsUsed,
          elapsedSeconds: currentState.elapsedSeconds,
        },
        state: currentState,
      };

      const encodedBytes = await encodeCompactTransferFile(payload);
      const blob = new Blob([encodedBytes as unknown as BlobPart], {
        type: 'application/octet-stream',
      });
      const url = URL.createObjectURL(blob);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const safeFileName = `mp-colossal-${currentScale}-${solvedWordsCount}words-${dateStamp}.mpcolossal`;

      const link = document.createElement('a');
      link.href = url;
      link.download = safeFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      setDownloadNotice(
        `Saved "${safeFileName}" (${formatFileSize(encodedBytes.byteLength)}). Share this compact file with a friend so they can upload it and carry on right where you left off!`
      );
    } catch {
      setDownloadNotice(null);
      setUploadError('Could not generate the save file. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleReadFile = async (file: File | null | undefined) => {
    if (!file) return;
    setUploadError(null);
    setPendingUpload(null);

    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadError('File is too large. MP Colossal save files are under 5 MB.');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const result = await decodeTransferBuffer(buffer);
      if (result.error || !result.data) {
        setUploadError(result.error || 'Could not read save file.');
        return;
      }
      setPendingUpload(result.data);
      setPendingFileName(file.name);
      setPendingFileSize(file.size);
    } catch {
      setUploadError('Unable to read the selected file. Please try again.');
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    void handleReadFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    void handleReadFile(file);
  };

  const handleConfirmImport = (mode: 'replace' | 'merge') => {
    if (!pendingUpload) return;
    onImportState(pendingUpload, mode);
    setPendingUpload(null);
    setPendingFileName('');
    setPendingFileSize(0);
    onClose();
  };

  const targetScaleHasExisting = pendingUpload
    ? hasExistingProgressForScale(pendingUpload.scale)
    : false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Download or Upload MP Colossal Crossword State"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#1a0624] border-2 border-[#D4A437] rounded-2xl shadow-2xl overflow-hidden text-[#2B0938] dark:text-[#F5F3F7] max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#2B0938] via-[#3E0D52] to-[#2B0938] text-white border-b border-[#D4A437]/40 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#F6C915]/15 border border-[#F6C915]/45 flex items-center justify-center text-[#F6C915] shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white truncate">
                Save &amp; Pass Crossword
              </h2>
              <p className="text-xs text-purple-200 truncate">
                Download a compact save file to pass on, or upload a friend&apos;s save to continue
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Save and Pass dialog"
            className="p-2 rounded-xl text-purple-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-5 overflow-y-auto custom-scrollbar flex-1">
          {/* SECTION 1: DOWNLOAD / EXPORT */}
          <section className="rounded-xl border border-purple-200 dark:border-purple-800/70 bg-purple-50/70 dark:bg-[#13041C] p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#F6C915]/20 border border-[#D4A437]/50 flex items-center justify-center text-amber-600 dark:text-[#F6C915] shrink-0">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#2B0938] dark:text-white">
                    Download Current Crossword State
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-purple-300">
                    Saved in a tiny compressed <code className="font-mono text-[11px]">.mpcolossal</code>{' '}
                    format (just a few KB even when heavily filled).
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#2B0938] text-[#F6C915] border border-[#D4A437]/50 whitespace-nowrap shrink-0">
                {scaleCfg.label} ({scaleCfg.size}×{scaleCfg.size})
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-white dark:bg-[#1E0833] border border-purple-200/80 dark:border-purple-800/60 px-2.5 py-2">
                <div className="text-[10px] uppercase tracking-wider font-bold text-slate-500 dark:text-purple-300">
                  Words Solved
                </div>
                <div className="text-sm font-extrabold font-mono-tabular text-[#3b0d47] dark:text-[#F6C915] mt-0.5">
                  {solvedWordsCount.toLocaleString()}
                  <span className="text-[11px] font-normal text-slate-500 dark:text-purple-300">
                    {' '}
                    / {totalWordsCount.toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="rounded-lg bg-white dark:bg-[#1E0833] border border-purple-200/80 dark:border-purple-800/60 px-2.5 py-2">
                <div className="text-[10px] uppercase tracking-wider font-bold text-slate-500 dark:text-purple-300">
                  Letters Filled
                </div>
                <div className="text-sm font-extrabold font-mono-tabular text-[#3b0d47] dark:text-white mt-0.5">
                  {filledCellsCount.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg bg-white dark:bg-[#1E0833] border border-purple-200/80 dark:border-purple-800/60 px-2.5 py-2">
                <div className="text-[10px] uppercase tracking-wider font-bold text-slate-500 dark:text-purple-300">
                  Time Played
                </div>
                <div className="text-sm font-extrabold font-mono-tabular text-[#3b0d47] dark:text-white mt-0.5">
                  {formatDuration(currentState.elapsedSeconds)}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
              <div className="relative flex-1">
                <UserIcon className="w-3.5 h-3.5 text-slate-400 dark:text-purple-300 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  maxLength={48}
                  placeholder="Your name (optional, shown to recipient)"
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-white dark:bg-[#1E0833] border border-purple-200 dark:border-purple-700/70 text-[#2B0938] dark:text-white placeholder:text-slate-400 dark:placeholder:text-purple-300/60 focus:outline-none focus:border-[#D4A437]"
                />
              </div>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => void handleDownload()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-b from-[#FFE566] to-[#E5B012] hover:brightness-105 disabled:opacity-60 text-[#1D0830] font-extrabold text-xs sm:text-sm border border-[#D4A437] shadow-sm transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>{isExporting ? 'Compressing…' : 'Download Save File'}</span>
              </button>
            </div>

            {downloadNotice && (
              <div className="flex items-start gap-2 rounded-xl bg-emerald-500/12 border border-emerald-500/40 px-3 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>{downloadNotice}</span>
              </div>
            )}
          </section>

          {/* SECTION 2: UPLOAD / IMPORT */}
          <section className="rounded-xl border border-purple-200 dark:border-purple-800/70 bg-purple-50/70 dark:bg-[#13041C] p-4 space-y-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-purple-200/80 dark:bg-purple-900/70 border border-purple-300 dark:border-purple-700 flex items-center justify-center text-[#4a1259] dark:text-[#F6C915] shrink-0">
                <Upload className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[#2B0938] dark:text-white">
                  Upload a Crossword Save to Continue
                </h3>
                <p className="text-xs text-slate-600 dark:text-purple-300">
                  Drop or choose a <code className="font-mono text-[11px]">.mpcolossal</code>{' '}
                  (or legacy <code className="font-mono text-[11px]">.json</code>) save file from
                  another player.
                </p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".mpcolossal,.json,application/octet-stream,application/json"
              onChange={handleFileInputChange}
              className="hidden"
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-[#F6C915] bg-[#F6C915]/10'
                  : 'border-purple-300 dark:border-purple-700/80 bg-white/80 dark:bg-[#1E0833]/70 hover:border-[#D4A437]'
              }`}
            >
              <FileArchive className="w-7 h-7 mx-auto text-amber-600 dark:text-[#F6C915] mb-1.5" />
              <div className="text-xs sm:text-sm font-bold text-[#3b0d47] dark:text-white">
                Click to select a save file, or drag &amp; drop it here
              </div>
              <div className="text-[11px] text-slate-500 dark:text-purple-300 mt-1">
                Supports Really Colossal (320×320), Colossal (200×200), Grand (120×120) &amp;
                District (60×60)
              </div>
            </div>

            {uploadError && (
              <div className="flex items-start gap-2 rounded-xl bg-rose-500/12 border border-rose-500/45 px-3 py-2.5 text-xs text-rose-800 dark:text-rose-200">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            {pendingUpload && (
              <div className="rounded-xl border-2 border-[#D4A437]/80 bg-white dark:bg-[#1E0833] p-4 space-y-3 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-[#F6C915]">
                      Ready to Load
                    </div>
                    <div className="text-sm font-bold text-[#2B0938] dark:text-white truncate">
                      {pendingFileName || 'MP Colossal Save'}
                      {pendingFileSize > 0 && (
                        <span className="ml-1.5 text-[11px] font-mono font-normal text-slate-500 dark:text-purple-300">
                          ({formatFileSize(pendingFileSize)})
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-purple-300 mt-0.5">
                      {pendingUpload.exportedBy ? `Passed on by ${pendingUpload.exportedBy} · ` : ''}
                      Saved {new Date(pendingUpload.exportedAt).toLocaleString()}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#2B0938] text-[#F6C915] border border-[#D4A437]/50">
                    <Grid3X3 className="w-3.5 h-3.5" />
                    {pendingUpload.scaleLabel} ({pendingUpload.gridSize}×{pendingUpload.gridSize})
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="rounded-lg bg-purple-50 dark:bg-[#13041C] px-2.5 py-2 border border-purple-200/70 dark:border-purple-800/60">
                    <span className="text-slate-500 dark:text-purple-300 block text-[10px] uppercase font-bold">
                      Filled Letters
                    </span>
                    <span className="font-mono-tabular font-extrabold text-[#3b0d47] dark:text-white">
                      {pendingUpload.summary.filledCells.toLocaleString()}
                    </span>
                  </div>
                  <div className="rounded-lg bg-purple-50 dark:bg-[#13041C] px-2.5 py-2 border border-purple-200/70 dark:border-purple-800/60">
                    <span className="text-slate-500 dark:text-purple-300 block text-[10px] uppercase font-bold">
                      Words Solved
                    </span>
                    <span className="font-mono-tabular font-extrabold text-[#3b0d47] dark:text-[#F6C915]">
                      {pendingUpload.summary.solvedWords.toLocaleString()}
                    </span>
                  </div>
                  <div className="rounded-lg bg-purple-50 dark:bg-[#13041C] px-2.5 py-2 border border-purple-200/70 dark:border-purple-800/60">
                    <span className="text-slate-500 dark:text-purple-300 block text-[10px] uppercase font-bold">
                      Timer / Hints
                    </span>
                    <span className="font-mono-tabular font-bold text-[#3b0d47] dark:text-white inline-flex items-center gap-1.5">
                      <Clock className="w-3 h-3 text-amber-500" />
                      {formatDuration(pendingUpload.state.elapsedSeconds)}
                      <Lightbulb className="w-3 h-3 text-amber-500 ml-0.5" />
                      {pendingUpload.state.hintsUsed}
                    </span>
                  </div>
                </div>

                {pendingUpload.scale !== currentScale && (
                  <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/35 rounded-lg px-3 py-2">
                    This save is for <strong>{pendingUpload.scaleLabel}</strong> (
                    {pendingUpload.gridSize}×{pendingUpload.gridSize}). Loading it will
                    automatically switch you to that grid.
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingUpload(null);
                      setPendingFileName('');
                      setPendingFileSize(0);
                    }}
                    className="px-3 py-2 text-xs font-bold rounded-xl text-slate-600 dark:text-purple-200 hover:bg-purple-100 dark:hover:bg-purple-900/50 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>

                  {targetScaleHasExisting && (
                    <button
                      type="button"
                      onClick={() => handleConfirmImport('merge')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-purple-100 dark:bg-[#2E0C47] hover:bg-purple-200 dark:hover:bg-[#3d115e] text-[#3b0d47] dark:text-purple-100 border border-purple-300 dark:border-purple-700 transition-colors cursor-pointer"
                    >
                      <GitMerge className="w-3.5 h-3.5 text-amber-600 dark:text-[#F6C915]" />
                      <span>Merge with My Grid</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleConfirmImport('replace')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold rounded-xl bg-gradient-to-b from-[#FFE566] to-[#E5B012] hover:brightness-105 text-[#1D0830] border border-[#D4A437] shadow-sm transition-all cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {targetScaleHasExisting
                        ? 'Load & Continue (Replace)'
                        : 'Load & Continue Crossword'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
