import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Database,
  Eye,
  EyeOff,
  Gift,
  Grid2x2,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '@/firebase';
import {
  AdminMysqlMigrationPanel,
  CollabCoopAdminCard,
} from '@/components/admin-mysql-migration-panel';
import { AdminAvatarGearPanel } from '@/components/admin-avatar-gear-panel';
import { recordServerWbrCosmeticsSnapshot } from '@/lib/cloud-progress';
import { isSignedInAsFirebaseAdmin } from '@/lib/firestore-mysql-export';
import {
  logoutInteractiveAdmin,
  useInteractiveAuthStore,
  verifyInteractiveAdminLogin,
} from '@/lib/interactive-key-auth';
import {
  mysqlAdminAwardCoins,
  mysqlAdminGetUserCoins,
  mysqlAdminGetUserCosmetics,
  type MysqlAdminUserCosmetics,
} from '@/lib/mysql-client';
import { getCosmeticNameById } from '@/lib/shortfuse-cosmetics';
import {
  normalizeTikTokHandle,
  signInWithGooglePopup,
  useRegisteredUsersDirectory,
  type RegisteredUserRecord,
} from '@/lib/unified-game-auth';
import { UserProfileIcon } from '@/components/user-profile-icon';

interface AdminPanelModalProps {
  open?: boolean;
  isOpen?: boolean;
  onClose: () => void;
}

type DirectoryFilter =
  | 'all'
  | 'no_key'
  | 'has_key'
  | 'connected'
  | 'not_connected';

interface CombinedRegisteredUser extends RegisteredUserRecord {
  streamKey: string | null;
  streamKeyLabel?: string;
}

function formatRelativeDate(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return 'Recently';
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Recently';
  }
}

const COIN_AWARD_PRESETS = [100, 250, 500, 1000, 2500] as const;

export function RegisteredUsersDirectoryView({ enabled = true }: { enabled?: boolean }) {
  const { users, loading, refresh } = useRegisteredUsersDirectory(enabled);
  const { users: streamKeyUsers } = useInteractiveAuthStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<DirectoryFilter>('all');

  // Fuse Coins & Avatar Gear Admin state
  const [isFbAdmin, setIsFbAdmin] = useState<boolean>(() => isSignedInAsFirebaseAdmin());
  const [fbSigningIn, setFbSigningIn] = useState(false);
  const [coinBalances, setCoinBalances] = useState<Record<string, number>>({});
  const [cosmeticsByUid, setCosmeticsByUid] = useState<Record<string, MysqlAdminUserCosmetics>>({});
  const [awardTargetUid, setAwardTargetUid] = useState<string | null>(null);
  const [gearTargetUid, setGearTargetUid] = useState<string | null>(null);
  const [awardAmountInput, setAwardAmountInput] = useState<string>('500');
  const [awardNoteInput, setAwardNoteInput] = useState<string>('');
  const [awardBusy, setAwardBusy] = useState(false);
  const [showHandleAwardBar, setShowHandleAwardBar] = useState(false);
  const [showHandleGearBar, setShowHandleGearBar] = useState(false);
  const [customHandleInput, setCustomHandleInput] = useState('');
  const [gearHandleInput, setGearHandleInput] = useState('');
  const [activeGearHandle, setActiveGearHandle] = useState('');
  const [awardFeedback, setAwardFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const loadCoinBalances = useCallback(async () => {
    if (!enabled || !isSignedInAsFirebaseAdmin()) return;
    const [balances, cosmetics] = await Promise.all([
      mysqlAdminGetUserCoins(),
      mysqlAdminGetUserCosmetics(),
    ]);
    if (balances) {
      setCoinBalances(balances);
    }
    if (cosmetics) {
      setCosmeticsByUid(cosmetics);
    }
  }, [enabled]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, () => {
      const ok = isSignedInAsFirebaseAdmin();
      setIsFbAdmin(ok);
      if (ok && enabled) {
        void loadCoinBalances();
      }
    });
    return () => unsub();
  }, [enabled, loadCoinBalances]);

  useEffect(() => {
    if (enabled && isFbAdmin) {
      void loadCoinBalances();
    }
  }, [enabled, isFbAdmin, loadCoinBalances]);

  const handleAdminGoogleSignIn = async () => {
    setAwardFeedback(null);
    setFbSigningIn(true);
    try {
      await signInWithGooglePopup();
      if (isSignedInAsFirebaseAdmin()) {
        setIsFbAdmin(true);
        setAwardFeedback({
          tone: 'success',
          message: 'Verified as Firebase Admin. You can now award Avatar Store Fuse Coins to any user.',
        });
        void loadCoinBalances();
      } else {
        setAwardFeedback({
          tone: 'error',
          message: `Signed in as ${auth.currentUser?.email || 'user'}, which is not the verified admin account (Phreakfrog@gmail.com).`,
        });
      }
    } catch (err) {
      setAwardFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'Google sign-in failed.',
      });
    } finally {
      setFbSigningIn(false);
    }
  };

  const handleAwardCoinsSubmit = async (target: {
    targetUserId?: string;
    tiktokHandle?: string;
    displayName?: string;
  }) => {
    setAwardFeedback(null);
    const parsedAmount = Math.floor(Number(awardAmountInput));
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1 || parsedAmount > 1_000_000) {
      setAwardFeedback({
        tone: 'error',
        message: 'Enter a whole number of Fuse Coins between 1 and 1,000,000.',
      });
      return;
    }

    setAwardBusy(true);
    try {
      const res = await mysqlAdminAwardCoins({
        targetUserId: target.targetUserId,
        tiktokHandle: target.tiktokHandle,
        displayName: target.displayName,
        amount: parsedAmount,
        note: awardNoteInput.trim() || undefined,
      });
      if (!res.ok) {
        setAwardFeedback({
          tone: 'error',
          message: res.error || 'Could not award Fuse Coins.',
        });
        return;
      }

      if (res.targetUserId && typeof res.newCoins === 'number') {
        setCoinBalances((prev) => ({
          ...prev,
          [res.targetUserId!]: res.newCoins!,
        }));
      }

      // If admin awarded coins to the account currently signed in on this browser,
      // sync the local Avatar Store balance immediately.
      if (
        res.targetUserId &&
        res.cosmetics &&
        auth.currentUser?.uid === res.targetUserId
      ) {
        recordServerWbrCosmeticsSnapshot(res.targetUserId, res.cosmetics);
      }

      const recipientLabel =
        res.tiktokHandle || res.displayName || target.displayName || target.tiktokHandle || 'user';

      if (res.mode === 'pending_tiktok_handle') {
        setAwardFeedback({
          tone: 'success',
          message: `Queued +${parsedAmount.toLocaleString()} Fuse Coins for ${recipientLabel}. They will automatically receive them in the Avatar Store once they link that @TikTok handle.`,
        });
      } else {
        setAwardFeedback({
          tone: 'success',
          message: `Awarded +${parsedAmount.toLocaleString()} Fuse Coins to ${recipientLabel} (new Avatar Store balance: ${(res.newCoins ?? parsedAmount).toLocaleString()} coins).`,
        });
      }

      setAwardTargetUid(null);
      setAwardNoteInput('');
      setCustomHandleInput('');
      setShowHandleAwardBar(false);
    } finally {
      setAwardBusy(false);
    }
  };

  const combinedUsers = useMemo<CombinedRegisteredUser[]>(() => {
    const keyByHandle = new Map<string, { key: string; label?: string; createdAt: number }>();
    for (const sk of streamKeyUsers) {
      const cleanHandle = normalizeTikTokHandle(sk.username || sk.displayHandle);
      if (cleanHandle) {
        keyByHandle.set(cleanHandle, {
          key: sk.key,
          label: sk.label,
          createdAt: sk.createdAt || Date.now(),
        });
      }
    }

    const matchedHandles = new Set<string>();
    const result: CombinedRegisteredUser[] = users.map((u) => {
      const cleanHandle = normalizeTikTokHandle(u.linkedTikTokHandle);
      const matchedKey = cleanHandle ? keyByHandle.get(cleanHandle) : undefined;
      if (cleanHandle && matchedKey) {
        matchedHandles.add(cleanHandle);
      }
      return {
        ...u,
        streamKey: matchedKey?.key || null,
        streamKeyLabel: matchedKey?.label,
      };
    });

    // Also include any authorized stream key accounts that haven't yet been linked to a profile row
    for (const sk of streamKeyUsers) {
      const cleanHandle = normalizeTikTokHandle(sk.username || sk.displayHandle);
      if (cleanHandle && !matchedHandles.has(cleanHandle)) {
        matchedHandles.add(cleanHandle);
        const ts = sk.createdAt || Date.now();
        result.push({
          uid: `streamkey_${sk.id || cleanHandle.replace(/^@+/, '')}`,
          displayName: sk.label || sk.username || cleanHandle.replace(/^@+/, ''),
          linkedTikTokHandle: cleanHandle,
          tiktokConnected: true,
          authProvider: 'site',
          createdAt: ts,
          updatedAt: ts,
          streamKey: sk.key,
          streamKeyLabel: sk.label,
        });
      }
    }

    return result.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [users, streamKeyUsers]);

  const stats = useMemo(() => {
    const total = combinedUsers.length;
    const withoutKey = combinedUsers.filter((u) => !u.streamKey).length;
    const withKey = combinedUsers.filter((u) => Boolean(u.streamKey)).length;
    const connected = combinedUsers.filter((u) => u.tiktokConnected).length;
    const notConnected = total - connected;
    return { total, withoutKey, withKey, connected, notConnected };
  }, [combinedUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return combinedUsers.filter((user) => {
      if (filter === 'no_key' && user.streamKey) return false;
      if (filter === 'has_key' && !user.streamKey) return false;
      if (filter === 'connected' && !user.tiktokConnected) return false;
      if (filter === 'not_connected' && user.tiktokConnected) return false;
      if (!q) return true;
      return (
        user.displayName.toLowerCase().includes(q) ||
        user.linkedTikTokHandle.toLowerCase().includes(q) ||
        (user.streamKey && user.streamKey.toLowerCase().includes(q)) ||
        user.authProvider.toLowerCase().includes(q)
      );
    });
  }, [combinedUsers, searchQuery, filter]);

  const providerLabel = (provider: RegisteredUserRecord['authProvider']) => {
    if (provider === 'google') return 'Google · Firebase';
    if (provider === 'email') return 'Email · Firebase / Site';
    return 'Firebase / Site Account';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Summary KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
          gap: '0.6rem',
        }}
      >
        <div
          style={{
            padding: '0.75rem 0.9rem',
            borderRadius: '12px',
            backgroundColor: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
          }}
        >
          <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
            All Registered Users
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#ffffff', marginTop: '0.15rem' }}>
            {stats.total}
          </div>
        </div>

        <div
          style={{
            padding: '0.75rem 0.9rem',
            borderRadius: '12px',
            backgroundColor: 'rgba(56, 189, 248, 0.08)',
            border: '1px solid rgba(56, 189, 248, 0.28)',
          }}
        >
          <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#7dd3fc', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
            No Stream Key
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#38bdf8', marginTop: '0.15rem' }}>
            {stats.withoutKey}
          </div>
        </div>

        <div
          style={{
            padding: '0.75rem 0.9rem',
            borderRadius: '12px',
            backgroundColor: 'rgba(243, 179, 64, 0.08)',
            border: '1px solid rgba(243, 179, 64, 0.28)',
          }}
        >
          <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#fcd34d', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
            With Stream Key
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#f3b340', marginTop: '0.15rem' }}>
            {stats.withKey}
          </div>
        </div>

        <div
          style={{
            padding: '0.75rem 0.9rem',
            borderRadius: '12px',
            backgroundColor: 'rgba(16, 185, 129, 0.08)',
            border: '1px solid rgba(16, 185, 129, 0.3)',
          }}
        >
          <div style={{ fontSize: '0.66rem', fontWeight: 700, color: '#6ee7b7', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
            TikTok Connected
          </div>
          <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#34d399', marginTop: '0.15rem' }}>
            {stats.connected}
          </div>
        </div>
      </div>

      {/* Search, Filter & Refresh Controls */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.6rem',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 210px', minWidth: '170px' }}>
          <Search
            size={14}
            style={{
              position: 'absolute',
              left: '0.75rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#94a3b8',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search display name, @tiktok, or stream key..."
            style={{
              width: '100%',
              padding: '0.55rem 0.8rem 0.55rem 2.15rem',
              borderRadius: '10px',
              border: '1px solid rgba(255,255,255,0.14)',
              backgroundColor: '#0b0c12',
              color: '#ffffff',
              fontSize: '0.82rem',
              outline: 'none',
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
          {(
            [
              { id: 'all', label: `All Users (${stats.total})` },
              { id: 'no_key', label: `No Stream Key (${stats.withoutKey})` },
              { id: 'has_key', label: `Has Stream Key (${stats.withKey})` },
              { id: 'connected', label: `TikTok Linked (${stats.connected})` },
              { id: 'not_connected', label: `No TikTok (${stats.notConnected})` },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                style={{
                  padding: '0.42rem 0.65rem',
                  borderRadius: '8px',
                  border: active
                    ? '1px solid rgba(243, 179, 64, 0.55)'
                    : '1px solid rgba(255,255,255,0.12)',
                  backgroundColor: active
                    ? 'rgba(243, 179, 64, 0.16)'
                    : 'rgba(255,255,255,0.03)',
                  color: active ? '#f3b340' : '#cbd5e1',
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {item.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              setShowHandleAwardBar((v) => !v);
              setShowHandleGearBar(false);
              setAwardTargetUid(null);
              setGearTargetUid(null);
              setAwardFeedback(null);
            }}
            title="Award Avatar Store Fuse Coins to any @TikTok handle"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.42rem 0.72rem',
              borderRadius: '8px',
              border: showHandleAwardBar
                ? '1px solid rgba(243, 179, 64, 0.7)'
                : '1px solid rgba(243, 179, 64, 0.35)',
              backgroundColor: showHandleAwardBar
                ? 'rgba(243, 179, 64, 0.22)'
                : 'rgba(243, 179, 64, 0.1)',
              color: '#fcd34d',
              fontSize: '0.73rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <Gift size={13} />
            Award by @Handle
          </button>

          <button
            type="button"
            onClick={() => {
              setShowHandleGearBar((v) => !v);
              setShowHandleAwardBar(false);
              setAwardTargetUid(null);
              setGearTargetUid(null);
              setAwardFeedback(null);
            }}
            title="Give and equip avatar hats, trails, or KO effects on any @TikTok handle"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.42rem 0.72rem',
              borderRadius: '8px',
              border: showHandleGearBar
                ? '1px solid rgba(34, 211, 238, 0.75)'
                : '1px solid rgba(34, 211, 238, 0.38)',
              backgroundColor: showHandleGearBar
                ? 'rgba(34, 211, 238, 0.22)'
                : 'rgba(34, 211, 238, 0.1)',
              color: '#67e8f9',
              fontSize: '0.73rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <Sparkles size={13} />
            Gear by @Handle
          </button>

          <button
            type="button"
            onClick={() => {
              void refresh();
              void loadCoinBalances();
            }}
            disabled={loading}
            title="Refresh all registered users and coin balances"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              padding: '0.42rem 0.68rem',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.14)',
              backgroundColor: 'rgba(255,255,255,0.05)',
              color: '#e2e8f0',
              fontSize: '0.73rem',
              fontWeight: 700,
              cursor: loading ? 'wait' : 'pointer',
              opacity: loading ? 0.7 : 1,
            }}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      {/* Award Coins Feedback Banner */}
      {awardFeedback && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.6rem',
            padding: '0.65rem 0.85rem',
            borderRadius: '10px',
            backgroundColor:
              awardFeedback.tone === 'success'
                ? 'rgba(16, 185, 129, 0.14)'
                : 'rgba(239, 68, 68, 0.14)',
            border:
              awardFeedback.tone === 'success'
                ? '1px solid rgba(16, 185, 129, 0.42)'
                : '1px solid rgba(239, 68, 68, 0.42)',
            color: awardFeedback.tone === 'success' ? '#6ee7b7' : '#fca5a5',
            fontSize: '0.8rem',
            fontWeight: 600,
          }}
        >
          <span>{awardFeedback.message}</span>
          <button
            type="button"
            onClick={() => setAwardFeedback(null)}
            aria-label="Dismiss message"
            style={{
              background: 'none',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
              padding: '0.15rem',
              flexShrink: 0,
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Optional Award by @TikTok Handle Drawer */}
      {showHandleAwardBar && (
        <div
          style={{
            padding: '0.85rem 0.95rem',
            borderRadius: '12px',
            border: '1px solid rgba(243, 179, 64, 0.42)',
            backgroundColor: 'rgba(243, 179, 64, 0.07)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#fcd34d', fontSize: '0.8rem', fontWeight: 800 }}>
              <Coins size={15} />
              <span>Award Avatar Store Fuse Coins by @TikTok Handle</span>
            </div>
            {!isFbAdmin && (
              <button
                type="button"
                onClick={() => void handleAdminGoogleSignIn()}
                disabled={fbSigningIn}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.35rem 0.65rem',
                  borderRadius: '7px',
                  border: '1px solid rgba(243, 179, 64, 0.5)',
                  backgroundColor: 'rgba(243, 179, 64, 0.18)',
                  color: '#fde68a',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  cursor: fbSigningIn ? 'wait' : 'pointer',
                }}
              >
                {fbSigningIn ? <Loader2 size={12} className="animate-spin" /> : <LogIn size={12} />}
                Verify Admin Google Account
              </button>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
            <input
              type="text"
              value={customHandleInput}
              onChange={(e) => setCustomHandleInput(e.target.value)}
              placeholder="@username"
              style={{
                flex: '1 1 150px',
                minWidth: '130px',
                padding: '0.48rem 0.7rem',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.16)',
                backgroundColor: '#0b0c12',
                color: '#ffffff',
                fontSize: '0.8rem',
                outline: 'none',
              }}
            />
            <input
              type="number"
              min={1}
              max={1000000}
              step={10}
              value={awardAmountInput}
              onChange={(e) => setAwardAmountInput(e.target.value)}
              placeholder="Coins"
              style={{
                width: '105px',
                padding: '0.48rem 0.65rem',
                borderRadius: '8px',
                border: '1px solid rgba(243, 179, 64, 0.4)',
                backgroundColor: '#0b0c12',
                color: '#fde68a',
                fontSize: '0.8rem',
                fontWeight: 800,
                outline: 'none',
              }}
            />
            <input
              type="text"
              value={awardNoteInput}
              onChange={(e) => setAwardNoteInput(e.target.value)}
              placeholder="Optional note (e.g. Giveaway)"
              maxLength={120}
              style={{
                flex: '1 1 160px',
                minWidth: '140px',
                padding: '0.48rem 0.7rem',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.14)',
                backgroundColor: '#0b0c12',
                color: '#e2e8f0',
                fontSize: '0.78rem',
                outline: 'none',
              }}
            />
            <button
              type="button"
              disabled={awardBusy || !customHandleInput.trim()}
              onClick={() =>
                void handleAwardCoinsSubmit({
                  tiktokHandle: normalizeTikTokHandle(customHandleInput),
                  displayName: customHandleInput.trim(),
                })
              }
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.5rem 0.85rem',
                borderRadius: '8px',
                border: 'none',
                background: 'linear-gradient(135deg, #f3b340, #d99b26)',
                color: '#111218',
                fontSize: '0.76rem',
                fontWeight: 800,
                cursor: awardBusy || !customHandleInput.trim() ? 'not-allowed' : 'pointer',
                opacity: awardBusy || !customHandleInput.trim() ? 0.55 : 1,
              }}
            >
              {awardBusy ? <Loader2 size={13} className="animate-spin" /> : <Coins size={13} />}
              Award Coins
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 700 }}>Quick add:</span>
            {COIN_AWARD_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAwardAmountInput(String(preset))}
                style={{
                  padding: '0.2rem 0.5rem',
                  borderRadius: '6px',
                  border:
                    awardAmountInput === String(preset)
                      ? '1px solid rgba(243, 179, 64, 0.75)'
                      : '1px solid rgba(255,255,255,0.14)',
                  backgroundColor:
                    awardAmountInput === String(preset)
                      ? 'rgba(243, 179, 64, 0.22)'
                      : 'rgba(255,255,255,0.04)',
                  color: awardAmountInput === String(preset) ? '#fde68a' : '#cbd5e1',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                +{preset.toLocaleString()}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Optional Give & Equip Avatar Gear by @TikTok Handle Drawer */}
      {showHandleGearBar && (
        <div className="p-3.5 rounded-xl border border-cyan-400/40 bg-cyan-400/5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-cyan-200">
              <Sparkles size={15} />
              <span>Give &amp; Equip Avatar Gear by @TikTok Handle</span>
            </div>
            <div className="flex items-center gap-2 flex-1 max-w-sm">
              <input
                type="text"
                value={gearHandleInput}
                onChange={(e) => setGearHandleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && gearHandleInput.trim()) {
                    setActiveGearHandle(normalizeTikTokHandle(gearHandleInput));
                  }
                }}
                placeholder="@username (works even before they register)"
                className="flex-1 px-3 py-1.5 rounded-lg bg-[#0b0c12] border border-white/15 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400/60"
              />
              <button
                type="button"
                disabled={!gearHandleInput.trim()}
                onClick={() => setActiveGearHandle(normalizeTikTokHandle(gearHandleInput))}
                className="px-3 py-1.5 rounded-lg bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-400/50 text-cyan-100 text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                Load Player
              </button>
            </div>
          </div>

          {activeGearHandle && (() => {
            const matchedUser = combinedUsers.find(
              (u) =>
                normalizeTikTokHandle(u.linkedTikTokHandle).toLowerCase() ===
                activeGearHandle.toLowerCase(),
            );
            const matchedUid =
              matchedUser && !matchedUser.uid.startsWith('streamkey_')
                ? matchedUser.uid
                : undefined;
            return (
              <AdminAvatarGearPanel
                target={{
                  targetUserId: matchedUid,
                  displayName: matchedUser?.displayName || activeGearHandle.replace(/^@+/, ''),
                  tiktokHandle: activeGearHandle,
                  avatarUrl: matchedUser?.avatarUrl,
                }}
                currentCosmetics={matchedUid ? cosmeticsByUid[matchedUid] : undefined}
                fallbackLoadout={matchedUser?.shortFuseLoadout}
                isFbAdmin={isFbAdmin}
                fbSigningIn={fbSigningIn}
                onRequestAdminGoogleSignIn={handleAdminGoogleSignIn}
                onUpdated={(res) => {
                  if (res.targetUserId && res.cosmetics) {
                    setCosmeticsByUid((prev) => ({
                      ...prev,
                      [res.targetUserId!]: res.cosmetics!,
                    }));
                  }
                  void refresh();
                }}
                onFeedback={setAwardFeedback}
              />
            );
          })()}
        </div>
      )}

      {/* Users Directory List */}
      <div
        style={{
          borderRadius: '12px',
          border: '1px solid rgba(255,255,255,0.1)',
          backgroundColor: '#0b0c12',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0.6rem 0.95rem',
            borderBottom: '1px solid rgba(255,255,255,0.08)',
            backgroundColor: 'rgba(255,255,255,0.03)',
            fontSize: '0.68rem',
            fontWeight: 800,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: '#94a3b8',
            gap: '0.5rem',
            flexWrap: 'wrap',
          }}
        >
          <span>Registered User &amp; Account Type</span>
          <span>TikTok &amp; Stream Key Status</span>
        </div>

        {filteredUsers.length === 0 ? (
          <div
            style={{
              padding: '2.1rem 1rem',
              textAlign: 'center',
              color: '#94a3b8',
              fontSize: '0.84rem',
            }}
          >
            {combinedUsers.length === 0
              ? 'No registered website users recorded yet. Users appear here automatically when they sign up, sign in, or link a TikTok account.'
              : 'No registered users match your current search or filter.'}
          </div>
        ) : (
          <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
            {filteredUsers.map((user, idx) => {
              const initial = (user.displayName || 'P').charAt(0).toUpperCase();
              const isStreamKeyOnly = user.uid.startsWith('streamkey_');
              const knownCoins = !isStreamKeyOnly ? coinBalances[user.uid] : undefined;
              const userCosmetics = !isStreamKeyOnly ? cosmeticsByUid[user.uid] : undefined;
              const activeLoadout = userCosmetics?.loadout || user.shortFuseLoadout;
              const isAwardOpen = awardTargetUid === user.uid;
              const isGearOpen = gearTargetUid === user.uid;
              return (
                <div
                  key={user.uid}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.65rem',
                    padding: '0.8rem 0.95rem',
                    borderBottom:
                      idx < filteredUsers.length - 1
                        ? '1px solid rgba(255,255,255,0.06)'
                        : 'none',
                    backgroundColor: isGearOpen
                      ? 'rgba(34, 211, 238, 0.04)'
                      : isAwardOpen
                        ? 'rgba(243, 179, 64, 0.04)'
                        : 'transparent',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                    }}
                  >
                    {/* Display Name + Provider + Joined */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: '180px', flex: '1 1 200px' }}>
                      <UserProfileIcon
                        user={{
                          uid: user.uid,
                          photoURL: user.avatarUrl || null,
                          linkedTikTokHandle: user.linkedTikTokHandle || null,
                        }}
                        imgClassName="w-[34px] h-[34px] rounded-[9px] object-cover border border-emerald-400/50 shrink-0"
                        fallback={
                          <div
                            style={{
                              width: '34px',
                              height: '34px',
                              borderRadius: '9px',
                              backgroundColor: user.tiktokConnected
                                ? 'rgba(16, 185, 129, 0.16)'
                                : 'rgba(56, 189, 248, 0.14)',
                              border: user.tiktokConnected
                                ? '1px solid rgba(16, 185, 129, 0.4)'
                                : '1px solid rgba(56, 189, 248, 0.35)',
                              color: user.tiktokConnected ? '#34d399' : '#38bdf8',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 800,
                              fontSize: '0.84rem',
                              flexShrink: 0,
                            }}
                          >
                            {initial}
                          </div>
                        }
                      />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '0.88rem',
                            fontWeight: 700,
                            color: '#ffffff',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {user.displayName}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                          {providerLabel(user.authProvider)} · Joined {formatRelativeDate(user.createdAt)}
                        </div>
                      </div>
                    </div>

                    {/* Badges: Fuse Coins + Award Coins + TikTok Status + Stream Key Status */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        flexWrap: 'wrap',
                        justifyContent: 'flex-end',
                      }}
                    >
                      {typeof knownCoins === 'number' && (
                        <span
                          title="Current Avatar Store Fuse Coins balance"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.28rem',
                            padding: '0.24rem 0.55rem',
                            borderRadius: '999px',
                            backgroundColor: 'rgba(243, 179, 64, 0.12)',
                            border: '1px solid rgba(243, 179, 64, 0.32)',
                            color: '#fde68a',
                            fontSize: '0.71rem',
                            fontWeight: 800,
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          <Coins size={11} />
                          {knownCoins.toLocaleString()}
                        </span>
                      )}

                      {activeLoadout &&
                        (activeLoadout.hat !== 'none' || activeLoadout.trail !== 'none') && (
                          <span
                            title={`Equipped: Hat (${getCosmeticNameById('hat', activeLoadout.hat)}) · Trail (${getCosmeticNameById('trail', activeLoadout.trail)})`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-400/10 border border-cyan-400/30 text-cyan-200 text-[11px] font-bold"
                          >
                            <Sparkles size={11} />
                            {[
                              activeLoadout.hat !== 'none'
                                ? getCosmeticNameById('hat', activeLoadout.hat)
                                : null,
                              activeLoadout.trail !== 'none'
                                ? getCosmeticNameById('trail', activeLoadout.trail)
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        )}

                      <button
                        type="button"
                        onClick={() => {
                          setGearTargetUid((prev) => (prev === user.uid ? null : user.uid));
                          setAwardTargetUid(null);
                          setShowHandleAwardBar(false);
                          setShowHandleGearBar(false);
                          setAwardFeedback(null);
                        }}
                        title="Give and equip Avatar Store hats, trails, and KO effects on this player"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          padding: '0.26rem 0.6rem',
                          borderRadius: '8px',
                          border: isGearOpen
                            ? '1px solid rgba(34, 211, 238, 0.78)'
                            : '1px solid rgba(34, 211, 238, 0.38)',
                          backgroundColor: isGearOpen
                            ? 'rgba(34, 211, 238, 0.24)'
                            : 'rgba(34, 211, 238, 0.11)',
                          color: '#67e8f9',
                          fontSize: '0.71rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        <Sparkles size={11} />
                        {isGearOpen ? 'Close Gear' : 'Avatar Gear'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAwardTargetUid((prev) => (prev === user.uid ? null : user.uid));
                          setGearTargetUid(null);
                          setShowHandleAwardBar(false);
                          setShowHandleGearBar(false);
                          setAwardFeedback(null);
                        }}
                        title="Award Fuse Coins for the Avatar Store"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          padding: '0.26rem 0.6rem',
                          borderRadius: '8px',
                          border: isAwardOpen
                            ? '1px solid rgba(243, 179, 64, 0.78)'
                            : '1px solid rgba(243, 179, 64, 0.38)',
                          backgroundColor: isAwardOpen
                            ? 'rgba(243, 179, 64, 0.24)'
                            : 'rgba(243, 179, 64, 0.11)',
                          color: '#f3b340',
                          fontSize: '0.71rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}
                      >
                        <Gift size={11} />
                        {isAwardOpen ? 'Close' : 'Award Coins'}
                      </button>

                      {user.tiktokConnected ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.24rem 0.58rem',
                            borderRadius: '999px',
                            backgroundColor: 'rgba(16, 185, 129, 0.15)',
                            border: '1px solid rgba(16, 185, 129, 0.38)',
                            color: '#34d399',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                          }}
                        >
                          <CheckCircle2 size={12} />
                          {user.linkedTikTokHandle || 'Connected'}
                        </span>
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.24rem 0.58rem',
                            borderRadius: '999px',
                            backgroundColor: 'rgba(148, 163, 184, 0.1)',
                            border: '1px solid rgba(148, 163, 184, 0.25)',
                            color: '#94a3b8',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                          }}
                        >
                          <XCircle size={12} />
                          No TikTok Linked
                        </span>
                      )}

                      {user.streamKey ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.24rem 0.58rem',
                            borderRadius: '999px',
                            backgroundColor: 'rgba(243, 179, 64, 0.15)',
                            border: '1px solid rgba(243, 179, 64, 0.42)',
                            color: '#f3b340',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                          }}
                        >
                          <KeyRound size={11} />
                          {user.streamKey}
                        </span>
                      ) : (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.24rem 0.58rem',
                            borderRadius: '999px',
                            backgroundColor: 'rgba(56, 189, 248, 0.11)',
                            border: '1px solid rgba(56, 189, 248, 0.3)',
                            color: '#7dd3fc',
                            fontSize: '0.71rem',
                            fontWeight: 700,
                          }}
                        >
                          Website Member · No Stream Key
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Inline Award Coins Drawer for this user */}
                  {isAwardOpen && (
                    <div
                      style={{
                        padding: '0.7rem 0.8rem',
                        borderRadius: '10px',
                        border: '1px solid rgba(243, 179, 64, 0.36)',
                        backgroundColor: 'rgba(18, 19, 26, 0.92)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.55rem',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.5rem',
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fde68a' }}>
                          Award Fuse Coins to <strong>{user.displayName}</strong>
                          {typeof knownCoins === 'number' && (
                            <span style={{ color: '#94a3b8', fontWeight: 600 }}>
                              {' '}
                              (current: {knownCoins.toLocaleString()} coins)
                            </span>
                          )}
                        </div>
                        {!isFbAdmin && (
                          <button
                            type="button"
                            onClick={() => void handleAdminGoogleSignIn()}
                            disabled={fbSigningIn}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.3rem 0.6rem',
                              borderRadius: '7px',
                              border: '1px solid rgba(243, 179, 64, 0.5)',
                              backgroundColor: 'rgba(243, 179, 64, 0.18)',
                              color: '#fde68a',
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              cursor: fbSigningIn ? 'wait' : 'pointer',
                            }}
                          >
                            {fbSigningIn ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <LogIn size={12} />
                            )}
                            Verify Admin Google
                          </button>
                        )}
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.45rem' }}>
                        {COIN_AWARD_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setAwardAmountInput(String(preset))}
                            style={{
                              padding: '0.32rem 0.55rem',
                              borderRadius: '7px',
                              border:
                                awardAmountInput === String(preset)
                                  ? '1px solid rgba(243, 179, 64, 0.78)'
                                  : '1px solid rgba(255,255,255,0.14)',
                              backgroundColor:
                                awardAmountInput === String(preset)
                                  ? 'rgba(243, 179, 64, 0.24)'
                                  : 'rgba(255,255,255,0.04)',
                              color: awardAmountInput === String(preset) ? '#fde68a' : '#cbd5e1',
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                            }}
                          >
                            +{preset.toLocaleString()}
                          </button>
                        ))}
                        <input
                          type="number"
                          min={1}
                          max={1000000}
                          step={10}
                          value={awardAmountInput}
                          onChange={(e) => setAwardAmountInput(e.target.value)}
                          aria-label="Custom Fuse Coin amount"
                          style={{
                            width: '105px',
                            padding: '0.36rem 0.6rem',
                            borderRadius: '7px',
                            border: '1px solid rgba(243, 179, 64, 0.42)',
                            backgroundColor: '#0b0c12',
                            color: '#fde68a',
                            fontSize: '0.78rem',
                            fontWeight: 800,
                            outline: 'none',
                          }}
                        />
                        <input
                          type="text"
                          value={awardNoteInput}
                          onChange={(e) => setAwardNoteInput(e.target.value)}
                          placeholder="Optional note"
                          maxLength={120}
                          style={{
                            flex: '1 1 130px',
                            minWidth: '110px',
                            padding: '0.36rem 0.6rem',
                            borderRadius: '7px',
                            border: '1px solid rgba(255,255,255,0.14)',
                            backgroundColor: '#0b0c12',
                            color: '#e2e8f0',
                            fontSize: '0.76rem',
                            outline: 'none',
                          }}
                        />
                        <button
                          type="button"
                          disabled={awardBusy}
                          onClick={() =>
                            void handleAwardCoinsSubmit({
                              targetUserId: isStreamKeyOnly ? undefined : user.uid,
                              tiktokHandle: user.linkedTikTokHandle || undefined,
                              displayName: user.displayName,
                            })
                          }
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.4rem 0.8rem',
                            borderRadius: '8px',
                            border: 'none',
                            background: 'linear-gradient(135deg, #f3b340, #d99b26)',
                            color: '#111218',
                            fontSize: '0.74rem',
                            fontWeight: 800,
                            cursor: awardBusy ? 'wait' : 'pointer',
                            opacity: awardBusy ? 0.65 : 1,
                          }}
                        >
                          {awardBusy ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Coins size={13} />
                          )}
                          Send +{Math.max(0, Math.floor(Number(awardAmountInput) || 0)).toLocaleString()} Coins
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Inline Avatar Gear Drawer for this user */}
                  {isGearOpen && (
                    <AdminAvatarGearPanel
                      target={{
                        targetUserId: isStreamKeyOnly ? undefined : user.uid,
                        displayName: user.displayName,
                        tiktokHandle: user.linkedTikTokHandle || undefined,
                        avatarUrl: user.avatarUrl,
                      }}
                      currentCosmetics={userCosmetics}
                      fallbackLoadout={user.shortFuseLoadout}
                      isFbAdmin={isFbAdmin}
                      fbSigningIn={fbSigningIn}
                      onRequestAdminGoogleSignIn={handleAdminGoogleSignIn}
                      onUpdated={(res) => {
                        if (res.targetUserId && res.cosmetics) {
                          setCosmeticsByUid((prev) => ({
                            ...prev,
                            [res.targetUserId!]: res.cosmetics!,
                          }));
                        }
                        void refresh();
                      }}
                      onFeedback={setAwardFeedback}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminPanelModal({ open, isOpen, onClose }: AdminPanelModalProps) {
  const isModalOpen = Boolean(open ?? isOpen);
  const { authenticatedAdmin } = useInteractiveAuthStore();

  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [activeAdminTab, setActiveAdminTab] = useState<'users' | 'mysql' | 'collab'>('users');

  useEffect(() => {
    if (isModalOpen) {
      setLoginUsername('');
      setLoginPassword('');
      setShowLoginPassword(false);
      setLoginError(null);
    }
  }, [isModalOpen]);

  if (!isModalOpen) return null;

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const res = verifyInteractiveAdminLogin(loginUsername, loginPassword);
    if (!res.ok) {
      setLoginError(res.error);
      return;
    }
    setLoginUsername('');
    setLoginPassword('');
  };

  const handleLockPanel = () => {
    logoutInteractiveAdmin();
    setLoginUsername('');
    setLoginPassword('');
    setLoginError(null);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        backgroundColor: 'rgba(10, 8, 6, 0.78)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Site Admin Panel"
        style={{
          width: '100%',
          maxWidth: authenticatedAdmin ? '780px' : '440px',
          maxHeight: '90vh',
          backgroundColor: '#12131a',
          color: '#f5f2eb',
          border: '1px solid rgba(217, 155, 38, 0.35)',
          borderRadius: '18px',
          boxShadow: '0 28px 70px rgba(0, 0, 0, 0.65)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.1rem 1.4rem',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
            background: 'linear-gradient(135deg, rgba(217, 155, 38, 0.14), rgba(18, 19, 26, 0.95))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                backgroundColor: 'rgba(217, 155, 38, 0.16)',
                border: '1px solid rgba(217, 155, 38, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#f3b340',
              }}
            >
              {authenticatedAdmin ? <Users size={20} /> : <Lock size={20} />}
            </div>
            <div>
              <div
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: '#f3b340',
                }}
              >
                The Missing Piece · Site Admin
              </div>
              <h3
                style={{
                  margin: 0,
                  fontSize: '1.15rem',
                  fontWeight: 800,
                  color: '#ffffff',
                }}
              >
                {authenticatedAdmin
                  ? 'Registered Users Admin Panel'
                  : 'Admin Panel Sign In'}
              </h3>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {authenticatedAdmin && (
              <button
                type="button"
                onClick={handleLockPanel}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.45rem 0.75rem',
                  borderRadius: '8px',
                  border: '1px solid rgba(255,255,255,0.16)',
                  backgroundColor: 'rgba(255,255,255,0.05)',
                  color: '#cbd5e1',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <LogOut size={13} />
                Lock
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Panel"
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.14)',
                backgroundColor: 'rgba(255,255,255,0.05)',
                color: '#cbd5e1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        {!authenticatedAdmin ? (
          <form
            onSubmit={handleLoginSubmit}
            autoComplete="off"
            style={{
              padding: '1.5rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem',
            }}
          >
            <p
              style={{
                margin: 0,
                fontSize: '0.86rem',
                lineHeight: 1.5,
                color: '#94a3b8',
              }}
            >
              Sign in with the same site administrator username and password used for Admin Keys
              to view registered website users, their display names, and TikTok connection status.
            </p>

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: '#cbd5e1',
                  marginBottom: '0.4rem',
                }}
              >
                Admin Username
              </label>
              <input
                type="text"
                value={loginUsername}
                onChange={(e) => {
                  setLoginUsername(e.target.value);
                  setLoginError(null);
                }}
                placeholder="Enter admin username"
                autoComplete="off"
                autoFocus
                style={{
                  width: '100%',
                  padding: '0.7rem 0.9rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(255,255,255,0.16)',
                  backgroundColor: '#0b0c12',
                  color: '#ffffff',
                  fontSize: '0.92rem',
                  outline: 'none',
                }}
              />
            </div>

            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  color: '#cbd5e1',
                  marginBottom: '0.4rem',
                }}
              >
                Admin Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    setLoginError(null);
                  }}
                  placeholder="Enter admin password"
                  autoComplete="new-password"
                  style={{
                    width: '100%',
                    padding: '0.7rem 2.6rem 0.7rem 0.9rem',
                    borderRadius: '10px',
                    border: '1px solid rgba(255,255,255,0.16)',
                    backgroundColor: '#0b0c12',
                    color: '#ffffff',
                    fontSize: '0.92rem',
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword((v) => !v)}
                  aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                  style={{
                    position: 'absolute',
                    right: '0.6rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    padding: '0.25rem',
                  }}
                >
                  {showLoginPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {loginError && (
              <div
                style={{
                  padding: '0.65rem 0.85rem',
                  borderRadius: '10px',
                  backgroundColor: 'rgba(239, 68, 68, 0.14)',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  color: '#fca5a5',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                {loginError}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '0.6rem',
                marginTop: '0.4rem',
              }}
            >
              <button
                type="button"
                onClick={onClose}
                style={{
                  padding: '0.65rem 1rem',
                  borderRadius: '10px',
                  border: '1px solid rgba(255,255,255,0.15)',
                  backgroundColor: 'transparent',
                  color: '#cbd5e1',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  padding: '0.65rem 1.25rem',
                  borderRadius: '10px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #f3b340, #d99b26)',
                  color: '#111218',
                  fontSize: '0.86rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                Unlock Admin Panel
              </button>
            </div>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 1 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.7rem 1.4rem',
                borderBottom: '1px solid rgba(255,255,255,0.08)',
                backgroundColor: '#0e1017',
                gap: '0.6rem',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => setActiveAdminTab('users')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.42rem 0.78rem',
                    borderRadius: '8px',
                    border:
                      activeAdminTab === 'users'
                        ? '1px solid rgba(243, 179, 64, 0.55)'
                        : '1px solid rgba(255,255,255,0.12)',
                    backgroundColor:
                      activeAdminTab === 'users'
                        ? 'rgba(243, 179, 64, 0.16)'
                        : 'rgba(255,255,255,0.03)',
                    color: activeAdminTab === 'users' ? '#f3b340' : '#cbd5e1',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  <ShieldCheck size={14} />
                  Registered Users
                </button>
                <button
                  type="button"
                  onClick={() => setActiveAdminTab('mysql')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.42rem 0.78rem',
                    borderRadius: '8px',
                    border:
                      activeAdminTab === 'mysql'
                        ? '1px solid rgba(52, 211, 153, 0.55)'
                        : '1px solid rgba(255,255,255,0.12)',
                    backgroundColor:
                      activeAdminTab === 'mysql'
                        ? 'rgba(16, 185, 129, 0.16)'
                        : 'rgba(255,255,255,0.03)',
                    color: activeAdminTab === 'mysql' ? '#6ee7b7' : '#cbd5e1',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  <Database size={14} />
                  Hostinger MySQL &amp; SQL Export
                </button>
                <button
                  type="button"
                  onClick={() => setActiveAdminTab('collab')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.42rem 0.78rem',
                    borderRadius: '8px',
                    border:
                      activeAdminTab === 'collab'
                        ? '1px solid rgba(168, 85, 247, 0.65)'
                        : '1px solid rgba(255,255,255,0.12)',
                    backgroundColor:
                      activeAdminTab === 'collab'
                        ? 'rgba(168, 85, 247, 0.18)'
                        : 'rgba(255,255,255,0.03)',
                    color: activeAdminTab === 'collab' ? '#d8b4fe' : '#cbd5e1',
                    fontSize: '0.78rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  <Grid2x2 size={14} />
                  Colossal Co-Op
                </button>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                Signed in as{' '}
                <strong style={{ color: '#f3b340' }}>{authenticatedAdmin.username}</strong>
              </div>
            </div>

            <div style={{ padding: '1.25rem 1.4rem', overflowY: 'auto' }}>
              {activeAdminTab === 'users' ? (
                <RegisteredUsersDirectoryView enabled={isModalOpen && Boolean(authenticatedAdmin)} />
              ) : activeAdminTab === 'collab' ? (
                <CollabCoopAdminCard enabled={isModalOpen && Boolean(authenticatedAdmin)} />
              ) : (
                <AdminMysqlMigrationPanel enabled={isModalOpen && Boolean(authenticatedAdmin)} />
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
