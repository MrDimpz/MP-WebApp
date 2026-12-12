import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Database,
  Download,
  FileCode2,
  FileJson,
  Grid2x2,
  Loader2,
  LogIn,
  RefreshCw,
  Server,
  Sparkles,
  Upload,
  UploadCloud,
} from 'lucide-react';
import { auth } from '@/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { signInWithGooglePopup } from '@/lib/unified-game-auth';
import {
  adminImportCollabBackup,
  adminRestoreCollabFromFirestore,
  adminSetCollabEditionStatus,
  fetchCollabEditionStatus,
  fetchCollabState,
  type CollabEditionId,
  type CollabEditionStatus,
  type CollabServerSnapshot,
} from '@/collabcrossword/lib/collabSync';
import {
  fetchDatabaseBackendStatus,
  mysqlAdminImportSnapshot,
  type DatabaseBackendStatus,
} from '@/lib/mysql-client';
import {
  buildHostingerMigrationSql,
  exportFirestoreSnapshot,
  getHostingerBlankSchemaSql,
  isSignedInAsFirebaseAdmin,
  triggerTextFileDownload,
  type FirestoreExportSnapshot,
} from '@/lib/firestore-mysql-export';

export function CollabCoopAdminCard({
  enabled = true,
  onDatabaseMutated,
}: {
  enabled?: boolean;
  onDatabaseMutated?: () => void;
}) {
  const [selectedEdition, setSelectedEdition] = useState<CollabEditionId>('v1');
  const [editionStatus, setEditionStatus] = useState<CollabEditionStatus | null>(null);
  const [collabState, setCollabState] = useState<CollabServerSnapshot | null>(null);
  const [loadingCollab, setLoadingCollab] = useState(false);
  const [restoringFirestore, setRestoringFirestore] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [restoringFile, setRestoringFile] = useState(false);
  const [togglingEdition, setTogglingEdition] = useState(false);
  const [confirmToggle, setConfirmToggle] = useState(false);
  const [fbSigningIn, setFbSigningIn] = useState(false);
  const [fbAdminEmail, setFbAdminEmail] = useState<string | null>(() =>
    isSignedInAsFirebaseAdmin() ? auth.currentUser?.email || null : null,
  );
  const [statusSuccess, setStatusSuccess] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshCollabState = useCallback(
    async (targetEdition: CollabEditionId = selectedEdition) => {
      setLoadingCollab(true);
      try {
        const [edStatus, snap] = await Promise.all([
          fetchCollabEditionStatus(),
          fetchCollabState(targetEdition),
        ]);
        setEditionStatus(edStatus);
        setCollabState(snap);
      } finally {
        setLoadingCollab(false);
      }
    },
    [selectedEdition],
  );

  useEffect(() => {
    if (!enabled) return;
    void refreshCollabState(selectedEdition);
  }, [enabled, selectedEdition, refreshCollabState]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, () => {
      setFbAdminEmail(isSignedInAsFirebaseAdmin() ? auth.currentUser?.email || null : null);
    });
    return () => unsub();
  }, []);

  const handleQuickAdminGoogleSignIn = async () => {
    setStatusError(null);
    setFbSigningIn(true);
    try {
      await signInWithGooglePopup();
      if (isSignedInAsFirebaseAdmin()) {
        setFbAdminEmail(auth.currentUser?.email || null);
        setStatusSuccess('Verified as Firebase Admin. Colossal Co-Op controls unlocked.');
        void refreshCollabState(selectedEdition);
      } else {
        setStatusError(
          `Signed in as ${auth.currentUser?.email || 'user'}, which is not the verified admin account (Phreakfrog@gmail.com).`,
        );
      }
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setFbSigningIn(false);
    }
  };

  const handleBackupCollab = async () => {
    setStatusError(null);
    setStatusSuccess(null);
    setBackingUp(true);
    try {
      const snap = await fetchCollabState(selectedEdition);
      if (!snap) {
        setStatusError(
          selectedEdition === 'v2' && !editionStatus?.v1Completed && !fbAdminEmail
            ? 'Sign in as Firebase Admin to read hidden Edition 2 state.'
            : 'Could not read live Colossal Co-Op state right now.',
        );
        return;
      }
      setCollabState(snap);
      const now = new Date();
      const dateStamp = `${now.toISOString().slice(0, 10)}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
      const backupPayload = {
        type: 'colossal-coop-backup',
        version: 2,
        edition: selectedEdition,
        exportedAt: now.toISOString(),
        counts: {
          seats: snap.seats.length,
          cells: Object.keys(snap.cells).length,
          chat: snap.chat.length,
        },
        seats: snap.seats,
        cells: snap.cells,
        chat: snap.chat,
      };
      triggerTextFileDownload(
        `colossal-coop-${selectedEdition}-backup-${dateStamp}.json`,
        JSON.stringify(backupPayload, null, 2),
        'application/json;charset=utf-8',
      );
      setStatusSuccess(
        `Downloaded ${selectedEdition === 'v2' ? 'Edition 2' : 'Volume 1'} backup (${snap.seats.length} players, ${Object.keys(snap.cells).length.toLocaleString()} letters, ${snap.chat.length} chat messages).`,
      );
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Backup failed.');
    } finally {
      setBackingUp(false);
    }
  };

  const handleRestoreFromFirestore = async () => {
    setStatusError(null);
    setStatusSuccess(null);
    setRestoringFirestore(true);
    try {
      const res = await adminRestoreCollabFromFirestore('v1');
      if (res.state && selectedEdition === 'v1') {
        setCollabState(res.state);
      } else {
        void refreshCollabState(selectedEdition);
      }
      if (!res.ok) {
        setStatusError(res.message);
      } else {
        setStatusSuccess(res.message);
        onDatabaseMutated?.();
      }
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not restore Colossal Co-Op progress.');
    } finally {
      setRestoringFirestore(false);
    }
  };

  const handleRestoreBackupFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStatusError(null);
    setStatusSuccess(null);
    setRestoringFile(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        edition?: CollabEditionId;
        seats?: unknown[];
        cells?: Record<string, unknown>;
        chat?: unknown[];
        collabSeats?: unknown[];
        collabCells?: Array<Record<string, unknown>>;
        collabChat?: unknown[];
      };

      let cellsObj: Record<string, unknown> =
        parsed?.cells && typeof parsed.cells === 'object' && !Array.isArray(parsed.cells)
          ? parsed.cells
          : {};
      if (Object.keys(cellsObj).length === 0 && Array.isArray(parsed?.collabCells)) {
        const mapped: Record<string, unknown> = {};
        for (const item of parsed.collabCells) {
          if (item && typeof item.cellKey === 'string') {
            mapped[item.cellKey] = item;
          }
        }
        cellsObj = mapped;
      }

      const seatsList = Array.isArray(parsed?.seats)
        ? parsed.seats
        : Array.isArray(parsed?.collabSeats)
          ? parsed.collabSeats
          : [];
      const chatList = Array.isArray(parsed?.chat)
        ? parsed.chat
        : Array.isArray(parsed?.collabChat)
          ? parsed.collabChat
          : [];

      const targetEdition: CollabEditionId =
        parsed?.edition === 'v2' ? 'v2' : parsed?.edition === 'v1' ? 'v1' : selectedEdition;

      const res = await adminImportCollabBackup({
        edition: targetEdition,
        seats: seatsList,
        cells: cellsObj,
        chat: chatList,
      });
      if (res.state && targetEdition === selectedEdition) {
        setCollabState(res.state);
      } else {
        void refreshCollabState(selectedEdition);
      }
      if (!res.ok) {
        setStatusError(res.message);
      } else {
        setStatusSuccess(res.message);
        onDatabaseMutated?.();
      }
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? `Could not parse backup file: ${err.message}`
          : 'Invalid Colossal Co-Op backup JSON file.',
      );
    } finally {
      setRestoringFile(false);
    }
  };

  const handleToggleEditionTransition = async () => {
    const nextV1Completed = !Boolean(editionStatus?.v1Completed);
    setStatusError(null);
    setStatusSuccess(null);
    setTogglingEdition(true);
    try {
      const res = await adminSetCollabEditionStatus(nextV1Completed);
      if (!res.ok) {
        setStatusError(res.message);
      } else {
        if (res.status) setEditionStatus(res.status);
        setStatusSuccess(res.message);
        setConfirmToggle(false);
        const nextView: CollabEditionId = nextV1Completed ? 'v2' : 'v1';
        setSelectedEdition(nextView);
        void refreshCollabState(nextView);
        onDatabaseMutated?.();
      }
    } finally {
      setTogglingEdition(false);
    }
  };

  const seatCount = collabState?.seats.length ?? 0;
  const cellCount = collabState ? Object.keys(collabState.cells).length : 0;
  const chatCount = collabState?.chat.length ?? 0;
  const v1Completed = Boolean(editionStatus?.v1Completed);
  const v1TotalWhite = editionStatus?.v1TotalWhiteCells ?? 22849;
  const v1SolvedWhite = editionStatus?.v1SolvedWhiteCells ?? 0;
  const v1Percent = v1TotalWhite > 0 ? Math.min(100, (v1SolvedWhite / v1TotalWhite) * 100) : 0;
  const isBusy = restoringFirestore || backingUp || restoringFile || togglingEdition;

  return (
    <div className="rounded-xl border border-emerald-400/25 bg-[#0b0c12] p-4 text-slate-100">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => void handleRestoreBackupFileChange(e)}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-300">
            <Grid2x2 size={18} />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              Colossal Co-Op · Editions, Backup &amp; Progress Recovery
            </div>
            <div className="mt-0.5 text-xs text-slate-400">
              Edition 2 (10,173 new clues) unlocks automatically when Volume 1 is 100% solved, moving
              Volume 1 behind an Archive button.
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void refreshCollabState(selectedEdition)}
          disabled={loadingCollab || isBusy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10 disabled:opacity-50"
        >
          <RefreshCw size={13} className={loadingCollab ? 'animate-spin' : ''} />
          Refresh Counts
        </button>
      </div>

      {/* Edition Release Status Bar */}
      <div className="mt-3 rounded-lg border border-purple-400/25 bg-[#12101d] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold">
            {v1Completed ? (
              <span className="inline-flex items-center gap-1.5 text-amber-300">
                <Sparkles size={14} />
                Edition 2 LIVE (10,173 clues) · Volume 1 Archived
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <Archive size={14} />
                Volume 1 Active · Edition 2 Hidden Until Complete
              </span>
            )}
          </div>
          <div className="text-[11px] font-mono text-slate-300">
            Vol. 1 Progress: {v1SolvedWhite.toLocaleString()} / {v1TotalWhite.toLocaleString()} cells ({v1Percent.toFixed(1)}%)
          </div>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-all"
            style={{ width: `${v1Percent}%` }}
          />
        </div>
      </div>

      {/* Edition Selector Tabs for Backup / Restore Inspection */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'v1' as const, label: v1Completed ? 'Volume 1 (Archived · 4,535 clues)' : 'Volume 1 (Live · 4,535 clues)' },
            { id: 'v2' as const, label: v1Completed ? 'Edition 2 (Live · 10,173 clues)' : 'Edition 2 (Hidden · 10,173 clues)' },
          ]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSelectedEdition(tab.id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
              selectedEdition === tab.id
                ? 'border-amber-400/70 bg-amber-400/15 text-amber-200'
                : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {[
          { label: 'Seated Players', value: seatCount.toLocaleString() },
          { label: 'Placed Letters', value: cellCount.toLocaleString() },
          { label: 'Chat Messages', value: chatCount.toLocaleString() },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-white/10 bg-[#12131a] px-3 py-2"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {item.label}
            </div>
            <div className="mt-0.5 text-base font-extrabold text-amber-300">{item.value}</div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {selectedEdition === 'v1' && (
          <button
            type="button"
            onClick={() => void handleRestoreFromFirestore()}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-400 to-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:brightness-105 disabled:opacity-50"
          >
            {restoringFirestore ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <UploadCloud size={14} />
            )}
            {restoringFirestore ? 'Restoring from Firestore...' : 'Restore Vol. 1 from Firestore'}
          </button>
        )}

        <button
          type="button"
          onClick={() => void handleBackupCollab()}
          disabled={isBusy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:brightness-105 disabled:opacity-50"
        >
          {backingUp ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
          {backingUp
            ? 'Preparing Backup...'
            : `Backup ${selectedEdition === 'v2' ? 'Edition 2' : 'Volume 1'}`}
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isBusy}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-white/10 disabled:opacity-50"
        >
          {restoringFile ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
          {restoringFile ? 'Importing Backup...' : 'Restore Backup (.json)'}
        </button>

        {!confirmToggle ? (
          <button
            type="button"
            onClick={() => setConfirmToggle(true)}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/40 bg-purple-500/15 px-3 py-2 text-xs font-bold text-purple-200 hover:bg-purple-500/25 disabled:opacity-50"
          >
            <Archive size={13} />
            {v1Completed ? 'Admin: Revert to Vol. 1' : 'Admin: Archive Vol. 1 & Launch Ed. 2'}
          </button>
        ) : (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-400/10 px-2.5 py-1.5 text-xs">
            <span className="font-bold text-amber-200">
              {v1Completed ? 'Re-hide Edition 2 & resume Vol. 1?' : 'Archive Vol. 1 & unlock Edition 2 now?'}
            </span>
            <button
              type="button"
              onClick={() => void handleToggleEditionTransition()}
              disabled={togglingEdition}
              className="rounded bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              {togglingEdition ? 'Saving...' : 'Confirm'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmToggle(false)}
              disabled={togglingEdition}
              className="rounded bg-white/10 px-2 py-0.5 text-[11px] font-bold text-slate-200 hover:bg-white/20"
            >
              Cancel
            </button>
          </div>
        )}

        {!fbAdminEmail && (
          <button
            type="button"
            onClick={() => void handleQuickAdminGoogleSignIn()}
            disabled={fbSigningIn}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/20 disabled:opacity-50"
          >
            {fbSigningIn ? <Loader2 size={13} className="animate-spin" /> : <LogIn size={13} />}
            Sign In as Firebase Admin
          </button>
        )}
      </div>

      {statusError && (
        <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200">
          {statusError}
        </div>
      )}

      {statusSuccess && (
        <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-200">
          {statusSuccess}
        </div>
      )}
    </div>
  );
}

export function AdminMysqlMigrationPanel({ enabled = true }: { enabled?: boolean }) {
  const [dbStatus, setDbStatus] = useState<DatabaseBackendStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);

  const [fbAdminEmail, setFbAdminEmail] = useState<string | null>(
    () => (isSignedInAsFirebaseAdmin() ? auth.currentUser?.email || null : null),
  );
  const [fbSigningIn, setFbSigningIn] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<FirestoreExportSnapshot | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [importingToMysql, setImportingToMysql] = useState(false);

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const next = await fetchDatabaseBackendStatus({ force: true, includeCounts: true });
      setDbStatus(next);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refreshStatus();
  }, [enabled, refreshStatus]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, () => {
      setFbAdminEmail(isSignedInAsFirebaseAdmin() ? auth.currentUser?.email || null : null);
    });
    return () => unsub();
  }, []);

  const handleAdminGoogleSignIn = async () => {
    setErrorMsg(null);
    setFbSigningIn(true);
    try {
      await signInWithGooglePopup();
      if (isSignedInAsFirebaseAdmin()) {
        setFbAdminEmail(auth.currentUser?.email || null);
        setSuccessMsg('Signed in as verified Firebase Admin. Full private profile & progress export unlocked.');
      } else {
        setErrorMsg(
          `Signed in as ${auth.currentUser?.email || 'user'}, which is not the verified Firebase Admin account (Phreakfrog@gmail.com).`,
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setFbSigningIn(false);
    }
  };

  const runExport = async (autoAction: 'sql' | 'json' | 'mysql') => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setExporting(true);
    setProgressText('Starting Firestore read...');
    try {
      const data = await exportFirestoreSnapshot((msg) => setProgressText(msg));
      setSnapshot(data);

      const dateTag = new Date().toISOString().slice(0, 10);

      if (autoAction === 'sql') {
        const sql = buildHostingerMigrationSql(data);
        triggerTextFileDownload(
          `missingpiece-hostinger-mysql-${dateTag}.sql`,
          sql,
          'application/sql;charset=utf-8',
        );
        setSuccessMsg(
          `Downloaded Hostinger SQL dump (${data.users.length} users, ${data.userProgress.length} progress buckets, ${data.registeredUsers.length} directory rows, ${data.leaderboard.length} leaderboard entries, ${data.highscores.length} high scores, ${data.collabSeats.length} Co-Op players, ${data.collabCells.length} Co-Op letters).`,
        );
      } else if (autoAction === 'json') {
        triggerTextFileDownload(
          `missingpiece-firestore-backup-${dateTag}.json`,
          JSON.stringify(data, null, 2),
          'application/json;charset=utf-8',
        );
        setSuccessMsg('Downloaded full JSON backup of your Firestore database.');
      } else if (autoAction === 'mysql') {
        setImportingToMysql(true);
        setProgressText('Importing snapshot into Hostinger MySQL...');
        const res = await mysqlAdminImportSnapshot({
          users: data.users,
          userProgress: data.userProgress,
          registeredUsers: data.registeredUsers,
          leaderboard: data.leaderboard,
          highscores: data.highscores,
          collabSeats: data.collabSeats,
          collabCells: data.collabCells,
          collabChat: data.collabChat,
        });
        setImportingToMysql(false);
        if (!res.ok) {
          setErrorMsg(res.error || 'MySQL import failed.');
        } else {
          setSuccessMsg(
            `Synced directly to Hostinger MySQL: ${res.imported?.users || 0} users, ${res.imported?.userProgress || 0} progress buckets, ${res.imported?.registeredUsers || 0} registered users, ${res.imported?.leaderboard || 0} leaderboard rows, ${res.imported?.highscores || 0} high scores, ${res.imported?.collabSeats || 0} Co-Op players, ${res.imported?.collabCells || 0} Co-Op letters.`,
          );
          await refreshStatus();
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
      setImportingToMysql(false);
      setProgressText(null);
    }
  };

  const handleDownloadBlankSchema = () => {
    triggerTextFileDownload(
      'missingpiece-hostinger-schema.sql',
      getHostingerBlankSchemaSql(),
      'application/sql;charset=utf-8',
    );
    setSuccessMsg('Downloaded blank Hostinger MySQL schema (.sql).');
  };

  const isMysqlConnected = Boolean(dbStatus?.connected && dbStatus.mode === 'mysql');
  const isBusy = exporting || importingToMysql;

  return (
    <div className="flex flex-col gap-4 text-slate-100">
      {/* Database Connection Status Banner */}
      <div className="rounded-xl border border-white/10 bg-[#0b0c12] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-lg border ${
                isMysqlConnected
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-amber-400/40 bg-amber-400/15 text-amber-300'
              }`}
            >
              <Database size={18} />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Active Database Layer (Firebase Auth Kept for Logins)
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-sm font-extrabold text-white">
                {isMysqlConnected ? (
                  <>
                    <CheckCircle2 size={15} className="text-emerald-400" />
                    <span>Hostinger MySQL Connected</span>
                  </>
                ) : dbStatus?.configured ? (
                  <>
                    <AlertTriangle size={15} className="text-rose-400" />
                    <span>MySQL Configured — Connection Failed (Firestore Fallback)</span>
                  </>
                ) : (
                  <>
                    <Server size={15} className="text-amber-300" />
                    <span>Firestore Active · Ready for Hostinger MySQL Env Vars</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void refreshStatus()}
            disabled={loadingStatus}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10 disabled:opacity-50"
          >
            <RefreshCw size={13} className={loadingStatus ? 'animate-spin' : ''} />
            Check Status
          </button>
        </div>

        {dbStatus?.error && (
          <div className="mt-3 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200">
            MySQL error: {dbStatus.error}
          </div>
        )}

        {dbStatus && !dbStatus.configured && (
          <div className="mt-3 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs leading-relaxed text-amber-100">
            <strong>Why Sync Directly is disabled:</strong> This server does not see your MySQL
            environment variables yet
            {dbStatus.missingEnvVars && dbStatus.missingEnvVars.length > 0 ? (
              <>
                {' '}
                (missing:{' '}
                <code className="font-mono text-amber-200">
                  {dbStatus.missingEnvVars.join(', ')}
                </code>
                ).
              </>
            ) : (
              '.'
            )}{' '}
            In Hostinger hPanel, add them under{' '}
            <strong>Websites → Manage → Node.js → Environment variables</strong> (or a{' '}
            <code className="font-mono text-amber-200">.env</code> file in your app root) and
            restart/redeploy the Node.js app.
          </div>
        )}

        {isMysqlConnected && dbStatus?.tables && (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[
              { label: 'Users', count: dbStatus.tables.users },
              { label: 'Progress', count: dbStatus.tables.user_progress },
              { label: 'Directory', count: dbStatus.tables.registered_users },
              { label: 'Leaderboard', count: dbStatus.tables.leaderboard },
              { label: 'High Scores', count: dbStatus.tables.highscores },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-2.5 py-2"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">
                  {item.label}
                </div>
                <div className="mt-0.5 text-base font-extrabold text-white">{item.count}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Colossal Co-Op Quick Backup & Restore */}
      <CollabCoopAdminCard enabled={enabled} onDatabaseMutated={() => void refreshStatus()} />

      {/* Firebase Admin Auth Check */}
      <div className="rounded-xl border border-white/10 bg-[#0b0c12] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
              Step 1 · Verify Firebase Admin Access
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              {fbAdminEmail ? (
                <>
                  Signed in as <strong className="text-emerald-300">{fbAdminEmail}</strong>. All
                  private user profiles, daily streaks, and all 13 game progress buckets will be
                  included in your SQL export.
                </>
              ) : (
                <>
                  Sign in with your verified Firebase Admin Google account (
                  <strong className="text-slate-200">Phreakfrog@gmail.com</strong>) so the exporter
                  can include private player profiles and saved game progress alongside public
                  leaderboards.
                </>
              )}
            </p>
          </div>

          {fbAdminEmail ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-extrabold text-emerald-300">
              <CheckCircle2 size={14} />
              Admin Verified
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void handleAdminGoogleSignIn()}
              disabled={fbSigningIn}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:brightness-105 disabled:opacity-60"
            >
              {fbSigningIn ? <Loader2 size={14} className="animate-spin" /> : <LogIn size={14} />}
              Sign In as Firebase Admin
            </button>
          )}
        </div>
      </div>

      {/* One-Click Export & Import Actions */}
      <div className="rounded-xl border border-amber-400/25 bg-[#0b0c12] p-4">
        <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
          Step 2 · One-Click Firestore → Hostinger MySQL Export
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">
          Generates a ready-to-import <code className="text-amber-200">.sql</code> file with all
          table definitions and safe <code className="text-amber-200">ON DUPLICATE KEY UPDATE</code>{' '}
          inserts (zero data loss, safe to re-run).
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void runExport('sql')}
            disabled={isBusy}
            className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 to-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:brightness-105 disabled:opacity-50"
          >
            {exporting && !importingToMysql ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Download size={14} />
            )}
            Export Firestore → Hostinger .sql
          </button>

          <button
            type="button"
            onClick={() => void runExport('json')}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-white/10 disabled:opacity-50"
          >
            <FileJson size={14} />
            Backup JSON
          </button>

          <button
            type="button"
            onClick={handleDownloadBlankSchema}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-slate-200 hover:bg-white/10 disabled:opacity-50"
          >
            <FileCode2 size={14} />
            Blank Schema .sql
          </button>

          <button
            type="button"
            onClick={() => void runExport('mysql')}
            disabled={isBusy || !isMysqlConnected || !fbAdminEmail}
            title={
              !isMysqlConnected
                ? 'Connect Hostinger MySQL environment variables first'
                : !fbAdminEmail
                  ? 'Sign in as Firebase Admin first'
                  : 'Copy all Firestore data straight into connected MySQL database'
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-extrabold text-emerald-200 hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {importingToMysql ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <UploadCloud size={14} />
            )}
            Sync Directly to Connected MySQL
          </button>
        </div>

        {progressText && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-200">
            <Loader2 size={13} className="animate-spin" />
            <span>{progressText}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-200">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="mt-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-200">
            {successMsg}
          </div>
        )}

        {snapshot && (
          <div className="mt-3 rounded-lg border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
              <span>Last Export Snapshot</span>
              <span className="text-slate-500">
                {snapshot.includedPrivateUserData ? 'Full Export (Public + Private)' : 'Public Tables Only'}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: 'Users', count: snapshot.users.length },
                { label: 'Progress', count: snapshot.userProgress.length },
                { label: 'Directory', count: snapshot.registeredUsers.length },
                { label: 'Leaderboard', count: snapshot.leaderboard.length },
                { label: 'High Scores', count: snapshot.highscores.length },
                { label: 'Co-Op Players', count: snapshot.collabSeats.length },
                { label: 'Co-Op Letters', count: snapshot.collabCells.length },
                { label: 'Co-Op Chat', count: snapshot.collabChat.length },
              ].map((row) => (
                <div key={row.label} className="rounded border border-white/10 bg-[#12131a] px-2.5 py-1.5">
                  <div className="text-[10px] font-bold uppercase text-slate-400">{row.label}</div>
                  <div className="text-sm font-extrabold text-amber-300">{row.count}</div>
                </div>
              ))}
            </div>
            {snapshot.warnings.length > 0 && (
              <ul className="mt-2 space-y-1 text-[11px] text-amber-200/90">
                {snapshot.warnings.slice(0, 4).map((w, idx) => (
                  <li key={idx}>• {w}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Hostinger Setup Instructions */}
      <div className="rounded-xl border border-white/10 bg-[#0b0c12] p-4">
        <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
          Step 3 · Connect Hostinger MySQL
        </div>
        <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-slate-400">
          <li>
            In Hostinger (<strong className="text-slate-200">Websites → Manage → Databases → Management</strong>),
            create your MySQL database and click <strong className="text-slate-200">Import</strong> to upload the{' '}
            <code className="text-amber-200">.sql</code> file downloaded above.
          </li>
          <li>
            Add these server environment variables in Hostinger (or your Node.js host):{' '}
            <code className="text-amber-200">MYSQL_HOST</code>,{' '}
            <code className="text-amber-200">MYSQL_PORT</code> (3306),{' '}
            <code className="text-amber-200">MYSQL_DATABASE</code>,{' '}
            <code className="text-amber-200">MYSQL_USER</code>, and{' '}
            <code className="text-amber-200">MYSQL_PASSWORD</code>.
          </li>
          <li>
            Restart the Node.js app. It automatically detects Hostinger MySQL, routes all
            leaderboards, profiles, streaks, and game progress to MySQL, and keeps Firebase Auth
            for logins with zero disruption.
          </li>
        </ol>
      </div>
    </div>
  );
}
