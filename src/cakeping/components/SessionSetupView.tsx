import { useState } from 'react';
import { Database, KeyRound, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { CakePingStorageInfo, DiscordBotInfo } from '../types/api';

interface SessionSetupViewProps {
  discordBot: DiscordBotInfo | null;
  storage: CakePingStorageInfo | null;
  onReconnectStorage: () => Promise<CakePingStorageInfo>;
}

export function SessionSetupView({
  discordBot,
  storage,
  onReconnectStorage,
}: SessionSetupViewProps) {
  const { user, sessionId, expiresAt, refreshSession, signOut } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [reconnectingDb, setReconnectingDb] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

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
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-indigo-600" />
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Live Discord Bot Deployment
          </h2>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          CakePing automatically connects to Discord Gateway and registers all{' '}
          <span className="font-mono text-xs text-slate-800">/birthday</span> slash commands when{' '}
          <span className="font-mono text-xs text-slate-800">DISCORD_BOT_TOKEN</span> and{' '}
          <span className="font-mono text-xs text-slate-800">DISCORD_CLIENT_ID</span> are provided
          in Hostinger environment variables.
        </p>

        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Discord Bot Token</span>
            <span className="font-mono font-medium text-slate-800">
              {discordBot?.configured
                ? discordBot.connected
                  ? `Connected (${discordBot.botTag ?? 'Bot'})`
                  : 'Configured'
                : 'Not configured (Console & Scheduler simulation active)'}
            </span>
          </div>
        </div>

        <ol className="list-decimal list-inside space-y-2 text-sm text-slate-600 pt-2">
          <li>Create an application in the Discord Developer Portal and generate a Bot Token.</li>
          <li>
            Invite the bot with scopes <span className="font-mono text-xs text-slate-800">bot</span>{' '}
            and <span className="font-mono text-xs text-slate-800">applications.commands</span>{' '}
            plus Send Messages &amp; Embed Links permissions.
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
