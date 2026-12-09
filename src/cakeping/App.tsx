import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import {
  Bell,
  Cake,
  Calendar,
  FileText,
  Layers,
  LogOut,
  Menu,
  Play,
  Plus,
  Shield,
  Terminal,
  UserPlus,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SignInView } from './components/SignInView';
import { ScheduleView } from './components/ScheduleView';
import { CollateView } from './components/CollateView';
import { MemberIntakeView } from './components/MemberIntakeView';
import { PublicSubmitView } from './components/PublicSubmitView';
import { ChannelsView } from './components/ChannelsView';
import { SlashCommandsView } from './components/SlashCommandsView';
import { LogsView } from './components/LogsView';
import { SessionSetupView } from './components/SessionSetupView';
import { AddServerModal } from './components/SettingsModal';
import type {
  BirthdayEntry,
  BirthdaySubmission,
  CakePingStorageInfo,
  ChannelScanPreviewResponse,
  CollationPreview,
  DetectedDiscordGuild,
  DiscordBotInfo,
  GuildConfig,
  GuildScheduleMetrics,
  NotificationDelivery,
  NotificationSweepSummary,
  ServiceLogEntry,
  SlashCommandResult,
  SlashCommandSpec,
  TimezoneOption,
} from './types/api';

type NavSection =
  | 'schedule'
  | 'collate'
  | 'intake'
  | 'channels'
  | 'commands'
  | 'logs'
  | 'session';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof Calendar }> = [
  { id: 'schedule', label: 'Birthday Schedule', icon: Calendar },
  { id: 'collate', label: 'Collate & Import', icon: Layers },
  { id: 'intake', label: 'Member Forms', icon: UserPlus },
  { id: 'channels', label: 'Channels & Alerts', icon: Bell },
  { id: 'commands', label: 'Slash Commands', icon: Terminal },
  { id: 'logs', label: 'Service Logs', icon: FileText },
  { id: 'session', label: 'Auth & Bot Setup', icon: Shield },
];

const EMPTY_METRICS: GuildScheduleMetrics = {
  totalMembers: 0,
  todayCount: 0,
  upcomingCount: 0,
  nextSevenDaysCount: 0,
  deliveriesSentCount: 0,
};

function DashboardShell() {
  const { user, loading: authLoading, apiFetch, signOut } = useAuth();

  const [activeNav, setActiveNav] = useState<NavSection>('schedule');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [guilds, setGuilds] = useState<GuildConfig[]>([]);
  const [selectedGuildId, setSelectedGuildId] = useState<number | null>(null);
  const [timezones, setTimezones] = useState<TimezoneOption[]>([]);
  const [slashSpecs, setSlashSpecs] = useState<SlashCommandSpec[]>([]);
  const [discordBot, setDiscordBot] = useState<DiscordBotInfo | null>(null);
  const [publicBaseUrl, setPublicBaseUrl] = useState<string>('https://missingpiecepuzzles.fun/cakeping');
  const [storage, setStorage] = useState<CakePingStorageInfo | null>(null);

  const [birthdays, setBirthdays] = useState<BirthdayEntry[]>([]);
  const [metrics, setMetrics] = useState<GuildScheduleMetrics>(EMPTY_METRICS);
  const [loadingBirthdays, setLoadingBirthdays] = useState(false);
  const [birthdaysError, setBirthdaysError] = useState<string | null>(null);

  const [deliveries, setDeliveries] = useState<NotificationDelivery[]>([]);
  const [loadingDeliveries, setLoadingDeliveries] = useState(false);

  const [submissions, setSubmissions] = useState<BirthdaySubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [previewSubmitSlug, setPreviewSubmitSlug] = useState<string | null>(null);

  const [logs, setLogs] = useState<ServiceLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [logLevel, setLogLevel] = useState('all');
  const [logService, setLogService] = useState('all');
  const [logSearch, setLogSearch] = useState('');

  const [birthdayModalOpen, setBirthdayModalOpen] = useState(false);
  const [addServerModalOpen, setAddServerModalOpen] = useState(false);
  const [runningHeaderSweep, setRunningHeaderSweep] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', text: string) => {
    setToast({ kind, text });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  }, []);

  const activeGuild = guilds.find((g) => g.id === selectedGuildId) ?? guilds[0] ?? null;

  // Initial metadata + guilds load once signed in
  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const bootstrap = async () => {
      try {
        const [metaRes, guildsRes] = await Promise.all([
          apiFetch<{
            timezones: TimezoneOption[];
            slashCommands: SlashCommandSpec[];
            discordBot: DiscordBotInfo;
            publicBaseUrl?: string;
            storage: CakePingStorageInfo;
          }>('/api/cakeping/meta'),
          apiFetch<{ guilds: GuildConfig[] }>('/api/cakeping/guilds'),
        ]);

        if (cancelled) return;
        setTimezones(metaRes.timezones);
        setSlashSpecs(metaRes.slashCommands);
        setDiscordBot(metaRes.discordBot);
        if (metaRes.publicBaseUrl) {
          setPublicBaseUrl(metaRes.publicBaseUrl);
        }
        setStorage(metaRes.storage);
        setGuilds(guildsRes.guilds);
        if (guildsRes.guilds.length > 0) {
          const preferred =
            guildsRes.guilds.find((g) => g.guildId !== '120488291047281920') ?? guildsRes.guilds[0];
          setSelectedGuildId((prev) => prev ?? preferred.id);
        }
      } catch (err) {
        if (!cancelled) {
          showToast('error', err instanceof Error ? err.message : 'Unable to load workspace data.');
        }
      }
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [user, apiFetch, showToast]);

  const loadGuildBirthdays = useCallback(
    async (guildId: number) => {
      setLoadingBirthdays(true);
      setBirthdaysError(null);
      try {
        const res = await apiFetch<{
          guild: GuildConfig;
          birthdays: BirthdayEntry[];
          metrics: GuildScheduleMetrics;
        }>(`/api/cakeping/guilds/${guildId}/birthdays`);
        setBirthdays(res.birthdays);
        setMetrics(res.metrics);
        setGuilds((prev) => prev.map((g) => (g.id === res.guild.id ? res.guild : g)));
      } catch (err) {
        setBirthdaysError(err instanceof Error ? err.message : 'Unable to load birthdays.');
      } finally {
        setLoadingBirthdays(false);
      }
    },
    [apiFetch]
  );

  const loadDeliveries = useCallback(
    async (guildId: number) => {
      setLoadingDeliveries(true);
      try {
        const res = await apiFetch<{ deliveries: NotificationDelivery[] }>(
          `/api/cakeping/guilds/${guildId}/notifications`
        );
        setDeliveries(res.deliveries);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Unable to load delivery logs.');
      } finally {
        setLoadingDeliveries(false);
      }
    },
    [apiFetch, showToast]
  );

  const loadSubmissions = useCallback(
    async (guildId: number) => {
      setLoadingSubmissions(true);
      try {
        const res = await apiFetch<{ submissions: BirthdaySubmission[] }>(
          `/api/cakeping/guilds/${guildId}/submissions`
        );
        setSubmissions(res.submissions);
      } catch (err) {
        showToast('error', err instanceof Error ? err.message : 'Unable to load member submissions.');
      } finally {
        setLoadingSubmissions(false);
      }
    },
    [apiFetch, showToast]
  );

  const loadLogs = useCallback(async () => {
    if (!user) return;
    setLoadingLogs(true);
    try {
      const params = new URLSearchParams();
      if (logLevel !== 'all') params.set('level', logLevel);
      if (logService !== 'all') params.set('service', logService);
      if (logSearch.trim()) params.set('search', logSearch.trim());
      const res = await apiFetch<{ logs: ServiceLogEntry[] }>(`/api/cakeping/logs?${params.toString()}`);
      setLogs(res.logs);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to load service logs.');
    } finally {
      setLoadingLogs(false);
    }
  }, [user, apiFetch, logLevel, logService, logSearch, showToast]);

  useEffect(() => {
    if (!user || !activeGuild) return;
    void loadGuildBirthdays(activeGuild.id);
    void loadDeliveries(activeGuild.id);
    void loadSubmissions(activeGuild.id);
  }, [user, activeGuild?.id, loadGuildBirthdays, loadDeliveries, loadSubmissions]);

  const handleFetchDetectedGuilds = useCallback(async () => {
    const res = await apiFetch<{ guilds: DetectedDiscordGuild[] }>('/api/cakeping/discord/guilds');
    return res.guilds;
  }, [apiFetch]);

  useEffect(() => {
    if (!user || activeNav !== 'logs') return;
    void loadLogs();
  }, [user, activeNav, loadLogs]);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-600">Loading CakePing console...</div>
      </div>
    );
  }

  if (!user) {
    return <SignInView />;
  }

  if (previewSubmitSlug) {
    return (
      <PublicSubmitView
        slug={previewSubmitSlug}
        onExitPreview={() => {
          setPreviewSubmitSlug(null);
          if (activeGuild) {
            void loadGuildBirthdays(activeGuild.id);
            void loadSubmissions(activeGuild.id);
          }
        }}
      />
    );
  }

  const handleSaveBirthday = async (
    payload: {
      username: string;
      nickname?: string | null;
      discordUserId?: string | null;
      birthMonth: number;
      birthDay: number;
      birthYear?: number | null;
      timezoneOffset: number;
      notes?: string | null;
    },
    editingId?: number | null
  ) => {
    if (!activeGuild) return;
    if (editingId) {
      await apiFetch(`/api/cakeping/guilds/${activeGuild.id}/birthdays/${editingId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      showToast('success', `Updated birthday for @${payload.username}.`);
    } else {
      await apiFetch(`/api/cakeping/guilds/${activeGuild.id}/birthdays`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast('success', `Scheduled birthday for @${payload.username}.`);
    }
    await loadGuildBirthdays(activeGuild.id);
  };

  const handleDeleteBirthday = async (id: number, username: string) => {
    if (!activeGuild) return;
    try {
      await apiFetch(`/api/cakeping/guilds/${activeGuild.id}/birthdays/${id}`, {
        method: 'DELETE',
      });
      showToast('success', `Removed @${username} from schedule.`);
      await loadGuildBirthdays(activeGuild.id);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Unable to delete entry.');
    }
  };

  const handlePreviewCollate = async (
    rawText: string,
    defaultTimezoneOffset: number,
    defaultMonth: number | null
  ) => {
    if (!activeGuild) throw new Error('No active server selected.');
    const res = await apiFetch<{ preview: CollationPreview }>(
      `/api/cakeping/guilds/${activeGuild.id}/collate/preview`,
      {
        method: 'POST',
        body: JSON.stringify({ rawText, defaultTimezoneOffset, defaultMonth }),
      }
    );
    return res.preview;
  };

  const handleCommitCollate = async (
    rawText: string,
    defaultTimezoneOffset: number,
    conflictStrategy: 'skip' | 'overwrite',
    defaultMonth: number | null
  ) => {
    if (!activeGuild) throw new Error('No active server selected.');
    const res = await apiFetch<{
      result: { inserted: number; updated: number; skipped: number };
      invalidCount: number;
    }>(`/api/cakeping/guilds/${activeGuild.id}/collate/commit`, {
      method: 'POST',
      body: JSON.stringify({ rawText, defaultTimezoneOffset, conflictStrategy, defaultMonth }),
    });
    await loadGuildBirthdays(activeGuild.id);
    showToast(
      'success',
      `Imported ${res.result.inserted} new and updated ${res.result.updated} member(s).`
    );
    return res;
  };

  const handlePreviewChannelScan = async (params: {
    channelId?: string;
    limit: number;
    defaultTimezoneOffset: number;
    defaultMonth?: number | null;
  }) => {
    if (!activeGuild) throw new Error('No active server selected.');
    const res = await apiFetch<{ scan: ChannelScanPreviewResponse }>(
      `/api/cakeping/guilds/${activeGuild.id}/channel-scan/preview`,
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    );
    return res.scan;
  };

  const handleCommitChannelScan = async (
    scanToken: string,
    conflictStrategy: 'skip' | 'overwrite'
  ) => {
    if (!activeGuild) throw new Error('No active server selected.');
    const res = await apiFetch<{
      result: { inserted: number; updated: number; skipped: number };
      channelName: string;
      totalScannedRows: number;
    }>(`/api/cakeping/guilds/${activeGuild.id}/channel-scan/commit`, {
      method: 'POST',
      body: JSON.stringify({ scanToken, conflictStrategy }),
    });
    await loadGuildBirthdays(activeGuild.id);
    showToast(
      'success',
      `Scanned & imported ${res.result.inserted} new and updated ${res.result.updated} member(s) from ${res.channelName}.`
    );
    return res;
  };

  const handleUpdateGuild = async (patch: Partial<GuildConfig>) => {
    if (!activeGuild) return;
    const res = await apiFetch<{ guild: GuildConfig }>(`/api/cakeping/guilds/${activeGuild.id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    setGuilds((prev) => prev.map((g) => (g.id === res.guild.id ? res.guild : g)));
    await loadGuildBirthdays(activeGuild.id);
    showToast('success', 'Server notification settings saved.');
  };

  const handleCreateGuild = async (payload: {
    guildId: string;
    guildName: string;
    notificationChannelId: string;
    notificationChannelName: string;
    upcomingDaysBefore: number;
    dayOfHour: number;
    defaultTimezoneOffset: number;
  }) => {
    const res = await apiFetch<{ guild: GuildConfig }>('/api/cakeping/guilds', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setGuilds((prev) => [...prev, res.guild]);
    setSelectedGuildId(res.guild.id);
    showToast('success', `Connected server ${res.guild.guildName}.`);
    return res.guild;
  };

  const handleRunSweep = async (force: boolean) => {
    if (!activeGuild) throw new Error('No active server selected.');
    const res = await apiFetch<{ summary: NotificationSweepSummary }>(
      `/api/cakeping/guilds/${activeGuild.id}/notifications/run`,
      {
        method: 'POST',
        body: JSON.stringify({ force }),
      }
    );
    await Promise.all([loadGuildBirthdays(activeGuild.id), loadDeliveries(activeGuild.id)]);
    return res.summary;
  };

  const handleHeaderSweep = async () => {
    if (!activeGuild) return;
    setRunningHeaderSweep(true);
    try {
      const summary = await handleRunSweep(true);
      showToast(
        'success',
        `Checked ${summary.evaluatedMembers} member(s): ${summary.dayOfSent} day-of, ${summary.upcomingSent} upcoming sent.`
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Notification check failed.');
    } finally {
      setRunningHeaderSweep(false);
    }
  };

  const handleSlashCommand = async (command: string) => {
    if (!activeGuild) throw new Error('No active server selected.');
    const res = await apiFetch<{ result: SlashCommandResult }>(
      `/api/cakeping/guilds/${activeGuild.id}/slash-commands`,
      {
        method: 'POST',
        body: JSON.stringify({ command }),
      }
    );
    if (res.result.mutated) {
      await Promise.all([loadGuildBirthdays(activeGuild.id), loadDeliveries(activeGuild.id)]);
    }
    return res.result;
  };

  const handleRotateSlug = async () => {
    if (!activeGuild) return;
    const res = await apiFetch<{ guild: GuildConfig }>(
      `/api/cakeping/guilds/${activeGuild.id}/submission-link/rotate`,
      { method: 'POST' }
    );
    setGuilds((prev) => prev.map((g) => (g.id === res.guild.id ? res.guild : g)));
    showToast('success', 'Generated a new shareable form link. The previous link is now invalid.');
  };

  const handlePostDiscordPanel = async (channelId?: string, webSubmitUrl?: string) => {
    if (!activeGuild) throw new Error('No active server selected.');
    const res = await apiFetch<{
      posted: { status: 'sent' | 'simulated' | 'failed'; channelName: string; errorMessage?: string };
    }>(`/api/cakeping/guilds/${activeGuild.id}/discord-panel`, {
      method: 'POST',
      body: JSON.stringify({ channelId, webSubmitUrl }),
    });
    return res.posted;
  };

  const handleTestDiscordModal = async (payload: {
    username: string;
    nickname?: string;
    dateInput: string;
    timezoneInput?: string;
    notes?: string;
  }) => {
    if (!activeGuild) throw new Error('No active server selected.');
    const res = await apiFetch<{ result: { ok: boolean; title: string; message: string } }>(
      `/api/cakeping/guilds/${activeGuild.id}/discord-modal-test`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (res.result.ok) {
      await loadGuildBirthdays(activeGuild.id);
      showToast('success', res.result.message);
    }
    return res.result;
  };

  const handleReviewSubmission = async (submissionId: number, decision: 'approve' | 'reject') => {
    if (!activeGuild) return;
    await apiFetch(`/api/cakeping/guilds/${activeGuild.id}/submissions/${submissionId}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    await Promise.all([loadGuildBirthdays(activeGuild.id), loadSubmissions(activeGuild.id)]);
    showToast(
      'success',
      decision === 'approve'
        ? 'Approved submission and added member to the birthday schedule.'
        : 'Rejected pending member submission.'
    );
  };

  const handleReconnectStorage = async () => {
    const res = await apiFetch<{ storage: CakePingStorageInfo }>('/api/cakeping/storage/reconnect', {
      method: 'POST',
    });
    setStorage(res.storage);
    if (res.storage.connected) {
      showToast('success', 'Connected to Hostinger MySQL database for CakePing storage.');
      const guildsRes = await apiFetch<{ guilds: GuildConfig[] }>('/api/cakeping/guilds');
      setGuilds(guildsRes.guilds);
      if (guildsRes.guilds.length > 0) {
        const nextId = guildsRes.guilds[0].id;
        setSelectedGuildId(nextId);
        await Promise.all([
          loadGuildBirthdays(nextId),
          loadDeliveries(nextId),
          loadSubmissions(nextId),
        ]);
      }
    } else {
      showToast(
        'error',
        res.storage.error || 'Hostinger MySQL is not reachable yet; local fallback remains active.'
      );
    }
    return res.storage;
  };

  const pendingSubmissionCount = submissions.filter((s) => s.status === 'pending').length;
  const activeNavLabel = NAV_ITEMS.find((item) => item.id === activeNav)?.label ?? 'Dashboard';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200">
      <div className="h-14 px-5 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Cake className="w-4 h-4" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
            CakePing
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Guild Switcher */}
      <div className="p-4 border-b border-slate-800 space-y-2">
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
          <span>Discord Server</span>
          <button
            type="button"
            onClick={() => setAddServerModalOpen(true)}
            className="text-indigo-400 hover:text-indigo-300 transition-colors cursor-pointer"
          >
            + Connect
          </button>
        </div>
        <select
          aria-label="Select Discord Server"
          value={activeGuild?.id ?? ''}
          onChange={(e) => setSelectedGuildId(Number(e.target.value))}
          className="w-full px-3 py-2 text-xs font-medium text-white bg-slate-800 border border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          {guilds.map((g) => (
            <option key={g.id} value={g.id}>
              {g.guildName} ({g.notificationChannelName})
            </option>
          ))}
        </select>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveNav(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {item.label}
                {item.id === 'intake' && pendingSubmissionCount > 0
                  ? ` · ${pendingSubmissionCount}`
                  : ''}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Admin Profile Footer */}
      <div className="p-4 border-t border-slate-800 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-white truncate">
            {user.displayName || 'Admin'}
          </div>
          <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          title="Sign out"
          aria-label="Sign out"
          className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-slate-200 px-4 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline truncate">
                {activeGuild?.guildName ?? 'Servers'}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-display font-semibold text-slate-900 truncate">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleHeaderSweep}
              disabled={!activeGuild || runningHeaderSweep}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{runningHeaderSweep ? 'Checking...' : 'Run Check'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveNav('schedule');
                setBirthdayModalOpen(true);
              }}
              disabled={!activeGuild}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Birthday</span>
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-8 py-6">
          {toast && (
            <div
              role="status"
              className={`mb-5 px-4 py-3 rounded-lg border text-sm flex items-center justify-between gap-4 ${
                toast.kind === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss message"
                className="text-current opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {!activeGuild ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <p className="text-sm text-slate-600">Loading your Discord server configuration...</p>
            </div>
          ) : (
            <>
              {activeNav === 'schedule' && (
                <ScheduleView
                  guild={activeGuild}
                  birthdays={birthdays}
                  metrics={metrics}
                  timezones={timezones}
                  loading={loadingBirthdays}
                  error={birthdaysError}
                  modalOpen={birthdayModalOpen}
                  onOpenModal={() => setBirthdayModalOpen(true)}
                  onCloseModal={() => setBirthdayModalOpen(false)}
                  onSaveBirthday={handleSaveBirthday}
                  onDeleteBirthday={handleDeleteBirthday}
                  onNavigateCollate={() => setActiveNav('collate')}
                />
              )}

              {activeNav === 'collate' && (
                <CollateView
                  key={activeGuild.id}
                  guild={activeGuild}
                  timezones={timezones}
                  discordBot={discordBot}
                  onPreview={handlePreviewCollate}
                  onCommit={handleCommitCollate}
                  onPreviewChannelScan={handlePreviewChannelScan}
                  onCommitChannelScan={handleCommitChannelScan}
                />
              )}

              {activeNav === 'intake' && (
                <MemberIntakeView
                  key={activeGuild.id}
                  guild={activeGuild}
                  discordBot={discordBot}
                  publicBaseUrl={publicBaseUrl}
                  submissions={submissions}
                  loadingSubmissions={loadingSubmissions}
                  onUpdateGuild={handleUpdateGuild}
                  onRotateSlug={handleRotateSlug}
                  onPostDiscordPanel={handlePostDiscordPanel}
                  onTestDiscordModal={handleTestDiscordModal}
                  onReviewSubmission={handleReviewSubmission}
                  onOpenWebFormPreview={(slug) => setPreviewSubmitSlug(slug)}
                />
              )}

              {activeNav === 'channels' && (
                <ChannelsView
                  guild={activeGuild}
                  timezones={timezones}
                  deliveries={deliveries}
                  loadingDeliveries={loadingDeliveries}
                  onUpdateGuild={handleUpdateGuild}
                  onRunSweep={handleRunSweep}
                />
              )}

              {activeNav === 'commands' && (
                <SlashCommandsView
                  guild={activeGuild}
                  specs={slashSpecs}
                  onExecute={handleSlashCommand}
                />
              )}

              {activeNav === 'logs' && (
                <LogsView
                  logs={logs}
                  loading={loadingLogs}
                  levelFilter={logLevel}
                  serviceFilter={logService}
                  searchFilter={logSearch}
                  onLevelChange={setLogLevel}
                  onServiceChange={setLogService}
                  onSearchChange={setLogSearch}
                  onRefresh={() => void loadLogs()}
                />
              )}

              {activeNav === 'session' && (
                <SessionSetupView
                  discordBot={discordBot}
                  publicBaseUrl={publicBaseUrl}
                  storage={storage}
                  onReconnectStorage={handleReconnectStorage}
                />
              )}
            </>
          )}
        </main>
      </div>

      <AddServerModal
        open={addServerModalOpen}
        timezones={timezones}
        discordBot={discordBot}
        onFetchDetectedGuilds={handleFetchDetectedGuilds}
        onClose={() => setAddServerModalOpen(false)}
        onCreate={handleCreateGuild}
      />
    </div>
  );
}

function extractPublicSubmitSlug(pathname: string): string | null {
  const match = pathname.match(/^\/cakeping\/submit\/([A-Za-z0-9_-]+)\/?$/i);
  return match ? match[1] : null;
}

export default function App() {
  const location = useLocation();
  const publicSlug = extractPublicSubmitSlug(location.pathname);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased selection:bg-indigo-100 selection:text-indigo-900">
      {publicSlug ? (
        <PublicSubmitView slug={publicSlug} />
      ) : (
        <AuthProvider>
          <DashboardShell />
        </AuthProvider>
      )}
    </div>
  );
}
