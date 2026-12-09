import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  ExternalLink,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { CakePingStorageInfo, DiscordBotInfo } from '../types/api';

const DISCORD_INVITE_PERMISSIONS = '274878123008';
const DISCORD_CLIENT_ID_RE = /^\d{15,22}$/;

function buildClientInviteUrl(clientId: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    permissions: DISCORD_INVITE_PERMISSIONS,
    scope: 'bot applications.commands',
  });
  return `https://discord.com/oauth2/authorize?${params.toString()}`;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

interface SessionSetupViewProps {
  discordBot: DiscordBotInfo | null;
  publicBaseUrl: string;
  storage: CakePingStorageInfo | null;
  onReconnectStorage: () => Promise<CakePingStorageInfo>;
}

export function SessionSetupView({
  discordBot,
  publicBaseUrl,
  storage,
  onReconnectStorage,
}: SessionSetupViewProps) {
  const { user, sessionId, expiresAt, refreshSession, signOut } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [reconnectingDb, setReconnectingDb] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [manualClientId, setManualClientId] = useState('');
  const [inviteCopied, setInviteCopied] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const effectiveInviteUrl = useMemo(() => {
    if (discordBot?.inviteUrl) return discordBot.inviteUrl;
    const trimmed = manualClientId.trim();
    if (DISCORD_CLIENT_ID_RE.test(trimmed)) {
      return buildClientInviteUrl(trimmed);
    }
    return null;
  }, [discordBot?.inviteUrl, manualClientId]);

  const handleCopyInviteLink = async () => {
    setInviteError(null);
    if (!effectiveInviteUrl) {
      setInviteError(
        'Enter your Discord Application Client ID (17–20 digits) or set DISCORD_CLIENT_ID in Hostinger first.'
      );
      return;
    }
    const ok = await copyTextToClipboard(effectiveInviteUrl);
    if (ok) {
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2500);
    } else {
      setInviteError('Clipboard permission was blocked — please copy the link from the box below.');
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setNotice(null);
    try {
      await refreshSession();
      setNotice('Issued a fresh 8-hour JWT session token.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to refresh session.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleReconnectDb = async () => {
    setReconnectingDb(true);
    try {
      await onReconnectStorage();
    } finally {
      setReconnectingDb(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-indigo-600" />
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Admin Session &amp; JWT Security
          </h2>
        </div>

        {notice && (
          <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900">
            {notice}
          </div>
        )}

        <dl className="divide-y divide-slate-200 text-sm">
          <div className="py-3 flex items-center justify-between gap-4">
            <dt className="text-slate-500">Signed-in Admin</dt>
            <dd className="font-medium text-slate-900 truncate">{user?.email}</dd>
          </div>
          <div className="py-3 flex items-center justify-between gap-4">
            <dt className="text-slate-500">Role</dt>
            <dd className="font-mono text-xs text-slate-800">{user?.role}</dd>
          </div>
          <div className="py-3 flex items-center justify-between gap-4">
            <dt className="text-slate-500">Session ID (JTI)</dt>
            <dd className="font-mono text-xs text-slate-700 truncate max-w-[260px]">
              {sessionId ?? 'Active'}
            </dd>
          </div>
          <div className="py-3 flex items-center justify-between gap-4">
            <dt className="text-slate-500">Expires At</dt>
            <dd className="font-mono text-xs text-slate-700 tabular-nums">
              {expiresAt ? new Date(expiresAt).toLocaleString() : '—'}
            </dd>
          </div>
        </dl>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Rotate JWT Session'}</span>
          </button>

          <button
            type="button"
            onClick={() => void signOut()}
            className="px-4 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Revoke &amp; Sign Out</span>
          </button>
        </div>
      </section>

      <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-indigo-600" />
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Hostinger MySQL Storage
            </h2>
          </div>
          <span
            className={`px-2.5 py-1 rounded-md text-xs font-medium ${
              storage?.connected
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {storage?.connected ? 'Connected' : 'Fallback Active'}
          </span>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          CakePing stores Discord servers, birthdays, member submissions, delivery logs, and service
          logs in your shared Hostinger MySQL database across six dedicated{' '}
          <span className="font-mono text-xs text-slate-800">cakeping_*</span> tables.
        </p>

        {storage?.connected && storage.counts ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            {[
              { label: 'Servers', value: storage.counts.guilds },
              { label: 'Birthdays', value: storage.counts.birthdays },
              { label: 'Submissions', value: storage.counts.submissions },
              { label: 'Deliveries', value: storage.counts.deliveries },
              { label: 'Users', value: storage.counts.users },
              { label: 'Logs', value: storage.counts.logs },
            ].map((item) => (
              <div
                key={item.label}
                className="p-3 rounded-lg bg-slate-50 border border-slate-200"
              >
                <div className="text-[11px] text-slate-500">{item.label}</div>
                <div className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1.5">
            <div className="font-medium">
              {storage?.configured
                ? 'Hostinger MySQL is configured but currently unreachable.'
                : 'Hostinger MySQL environment variables are not set in this runtime.'}
            </div>
            {storage?.error && <div className="text-amber-800">{storage.error}</div>}
            {!storage?.configured && (
              <div className="text-amber-800">
                Set <span className="font-mono">MYSQL_HOST</span>,{' '}
                <span className="font-mono">MYSQL_DATABASE</span>,{' '}
                <span className="font-mono">MYSQL_USER</span>, and{' '}
                <span className="font-mono">MYSQL_PASSWORD</span> in Hostinger to persist directly
                in MySQL.
              </div>
            )}
          </div>
        )}

        <div className="pt-1">
          <button
            type="button"
            onClick={() => void handleReconnectDb()}
            disabled={reconnectingDb}
            className="px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${reconnectingDb ? 'animate-spin' : ''}`} />
            <span>{reconnectingDb ? 'Checking MySQL...' : 'Test & Reconnect MySQL'}</span>
          </button>
        </div>
      </section>

      <section className="lg:col-span-12 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="w-5 h-5 text-indigo-600" />
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Live Discord Bot Deployment
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyInviteLink()}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                inviteCopied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
            >
              {inviteCopied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Invite Link Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Discord Invite Link</span>
                </>
              )}
            </button>

            {effectiveInviteUrl && (
              <a
                href={effectiveInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Invite</span>
              </a>
            )}
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          CakePing automatically connects to Discord Gateway and registers all{' '}
          <span className="font-mono text-xs text-slate-800">/birthday</span> slash commands when{' '}
          <span className="font-mono text-xs text-slate-800">DISCORD_BOT_TOKEN</span> and{' '}
          <span className="font-mono text-xs text-slate-800">DISCORD_CLIENT_ID</span> are provided
          in Hostinger environment variables.
        </p>

        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-500">Live Website URL</span>
            <a
              href={publicBaseUrl || 'https://missingpiecepuzzles.fun/cakeping'}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono font-medium text-indigo-700 hover:text-indigo-800 inline-flex items-center gap-1"
            >
              <span>{publicBaseUrl || 'https://missingpiecepuzzles.fun/cakeping'}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <span className="text-slate-500">Discord Bot Token</span>
            <span
              className={`font-mono font-medium ${
                discordBot?.connected
                  ? 'text-emerald-700'
                  : discordBot?.lastError
                    ? 'text-red-700'
                    : 'text-slate-800'
              }`}
            >
              {discordBot?.disabledOnTestServer
                ? 'Paused on preview server (Live bot runs on missingpiecepuzzles.fun)'
                : discordBot?.configured
                  ? discordBot.connected
                    ? `Connected (${discordBot.botTag ?? 'Bot'})`
                    : discordBot.lastError
                      ? 'Configured (Connection failed)'
                      : 'Configured (Connecting...)'
                  : 'Not configured (Console & Scheduler simulation active)'}
            </span>
          </div>

          {discordBot?.lastError && !discordBot.connected && !discordBot.disabledOnTestServer && (
            <div className="p-2.5 rounded-md bg-red-50 border border-red-200 text-red-900 text-xs">
              Discord connection error: {discordBot.lastError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <span className="text-slate-500">Message Content Intent (/birthday scan)</span>
            <span
              className={`font-mono font-medium ${
                discordBot?.connected && discordBot.messageContentIntent
                  ? 'text-emerald-700'
                  : 'text-slate-700'
              }`}
            >
              {discordBot?.connected
                ? discordBot.messageContentIntent
                  ? 'Enabled (Automatic channel scanning ready)'
                  : 'Disabled (Enable in Discord Developer Portal → Bot for /birthday scan)'
                : 'Required only for /birthday scan'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <span className="text-slate-500">Discord Application Client ID</span>
            {discordBot?.clientId ? (
              <span className="font-mono font-medium text-slate-800">{discordBot.clientId}</span>
            ) : (
              <input
                type="text"
                inputMode="numeric"
                value={manualClientId}
                onChange={(e) => {
                  setManualClientId(e.target.value.replace(/[^\d]/g, ''));
                  setInviteError(null);
                }}
                placeholder="Paste Application ID (e.g. 123456789012345678)"
                className="w-full sm:w-80 px-3 py-1.5 rounded-md border border-slate-300 bg-white font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            )}
          </div>

          {effectiveInviteUrl && (
            <div className="pt-2 border-t border-slate-200 space-y-1">
              <div className="text-[11px] font-medium text-slate-500">
                Bot Invite URL (bot + applications.commands · Send Messages, Embed Links, Read
                History, Threads, Mentions)
              </div>
              <div className="p-2.5 rounded-md bg-white border border-slate-200 font-mono text-[11px] text-slate-700 break-all select-all">
                {effectiveInviteUrl}
              </div>
            </div>
          )}

          {inviteError && (
            <div className="p-2.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-xs">
              {inviteError}
            </div>
          )}
        </div>

        <ol className="list-decimal list-inside space-y-2 text-sm text-slate-600 pt-2">
          <li>
            Create an application in the Discord Developer Portal, generate a Bot Token, and
            (optional, for <span className="font-mono text-xs text-slate-800">/birthday scan</span>)
            toggle on <strong className="text-slate-800">Message Content Intent</strong> under{' '}
            <strong className="text-slate-800">Bot → Privileged Gateway Intents</strong>.
          </li>
          <li>
            Click <strong className="text-slate-800">Copy Discord Invite Link</strong> above to
            invite the bot with <span className="font-mono text-xs text-slate-800">bot</span> and{' '}
            <span className="font-mono text-xs text-slate-800">applications.commands</span> scopes
            plus Send Messages, Embed Links, Read Message History, Threads, and Mention permissions.
          </li>
          <li>
            Add <span className="font-mono text-xs text-slate-800">DISCORD_BOT_TOKEN</span> and{' '}
            <span className="font-mono text-xs text-slate-800">DISCORD_CLIENT_ID</span> alongside
            your Hostinger <span className="font-mono text-xs text-slate-800">MYSQL_*</span>{' '}
            environment variables.
          </li>
        </ol>
      </section>
    </div>
  );
}
