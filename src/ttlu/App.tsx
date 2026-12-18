import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ExternalLink,
  FileCode2,
  Menu,
  Play,
  Radio,
  Send,
  Sliders,
  Square,
  X,
} from 'lucide-react';
import type { BotSnapshot, PublicBotConfig } from './types';
import { StudioView } from './components/StudioView';
import { GoLiveView } from './components/GoLiveView';
import { SimulatorView } from './components/SimulatorView';
import { SetupView } from './components/SetupView';

type NavTab = 'studio' | 'golive' | 'simulator' | 'setup';

const TAB_META: Record<NavTab, { label: string; breadcrumb: string }> = {
  studio: { label: 'Message Studio', breadcrumb: 'TikTok Bot / Message Studio' },
  golive: { label: 'Go-Live Alerts', breadcrumb: 'TikTok Bot / Go-Live Alerts' },
  simulator: { label: 'Detection Lab', breadcrumb: 'TikTok Bot / Detection Lab' },
  setup: { label: 'Local Setup', breadcrumb: 'TikTok Bot / Local Setup & Export' },
};

const DEFAULT_FALLBACK_CONFIG: PublicBotConfig = {
  tiktokUsernames: ['creator_live'],
  tiktokUsername: 'creator_live',
  hasConfiguredTiktokUsername: false,
  discordChannelId: '',
  creatorChannels: {},
  hasDiscordToken: false,
  hasSignApiKey: false,
  nameDisplayMode: 'both',
  discordPingContent: '🎉 {displayName} just leveled up the team!',
  embedTitle: 'Team Level Up! {displayName} reached Level {level}',
  embedDescription:
    "{displayName} upgraded their Team Membership from **Level {oldLevel}** to **Level {level}** on **{streamer}**'s live stream!\n\nWatch live: {streamUrl}",
  embedColor: '#FE2C55',
  embedAuthorName: 'TikTok Live · @{streamer}',
  embedFooterText: 'Team Membership Alert · {streamer}',
  embedShowThumbnail: true,
  embedShowTimestamp: true,
  embedShowFields: true,
  embedFieldLevelLabel: 'Team Level',
  embedFieldLevelValue: 'Level {oldLevel} → **Level {level}**',
  embedFieldViewerLabel: 'Member',
  embedFieldViewerValue: '{displayName}',
  embedFieldStreamLabel: 'Live Stream',
  embedFieldStreamValue: '[Watch @{streamer} Live]({streamUrl})',
  embedBannerUrl: '',
  minNotifyLevel: 1,
  dedupTtlSeconds: 30,
  reconnectIntervalMs: 15000,
  debugEvents: false,
  autoRestartMonitoring: true,
  monitoringStoppedByUser: false,
  liveAlertsEnabled: true,
  liveUseMainCreators: true,
  liveUsernames: [],
  liveUseSeparateChannel: false,
  liveDiscordChannelId: '',
  liveCreatorChannels: {},
  liveNameDisplayMode: 'both',
  liveCreatorNicknames: {},
  livePingContent: '🔴 **{streamerName}** just went LIVE on TikTok!',
  liveEmbedTitle: '🔴 {streamerName} is LIVE on TikTok!',
  liveEmbedDescription:
    "{streamTitle}\n\nCome hang out on **{streamerName}**'s live stream!\nWatch live: {streamUrl}",
  liveEmbedColor: '#FE2C55',
  liveEmbedAuthorName: 'TikTok Live · @{streamer}',
  liveEmbedFooterText: 'Go-Live Alert · {streamer}',
  liveEmbedShowThumbnail: true,
  liveEmbedShowTimestamp: true,
  liveEmbedShowFields: true,
  liveEmbedFieldStatusLabel: 'Status',
  liveEmbedFieldStatusValue: '🔴 **LIVE NOW**',
  liveEmbedFieldTitleLabel: 'Stream Title',
  liveEmbedFieldTitleValue: '{streamTitle}',
  liveEmbedFieldStreamLabel: 'Live Stream',
  liveEmbedFieldStreamValue: '[Watch @{streamer} Live]({streamUrl})',
  liveEmbedBannerUrl: '',
  liveEmbedUseStreamCover: false,
  liveAlertCooldownMinutes: 15,
};

interface NoticeBanner {
  type: 'info' | 'success' | 'error';
  text: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('studio');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<BotSnapshot | null>(null);
  const [draftConfig, setDraftConfig] = useState<PublicBotConfig>(DEFAULT_FALLBACK_CONFIG);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [botActionBusy, setBotActionBusy] = useState(false);
  const [testAlertBusy, setTestAlertBusy] = useState(false);
  const [testLiveBusy, setTestLiveBusy] = useState(false);
  const [busyScenario, setBusyScenario] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeBanner | null>(null);
  const draftVersionRef = useRef(0);
  const autoSaveTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((type: NoticeBanner['type'], text: string) => {
    setNotice({ type, text });
  }, []);

  const fetchState = useCallback(
    async (syncDraft = false) => {
      try {
        const res = await fetch('/api/ttlu/state');
        if (!res.ok) return;
        const data: BotSnapshot = await res.json();
        setSnapshot(data);
        if (syncDraft) {
          setDraftConfig(data.config);
          setDirty(false);
        }
      } catch {
        // Ignore transient poll errors
      }
    },
    []
  );

  useEffect(() => {
    if (typeof document !== 'undefined' && !document.getElementById('ttlu-fonts')) {
      const link = document.createElement('link');
      link.id = 'ttlu-fonts';
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    fetchState(true);
  }, [fetchState]);

  // Poll live state periodically when monitoring or viewing Go-Live / Detection Lab
  useEffect(() => {
    const isActive = Boolean(
      snapshot?.tiktok.running || activeTab === 'simulator' || activeTab === 'golive'
    );
    if (!isActive) return;
    const interval = setInterval(() => {
      fetchState(false);
    }, 2500);
    return () => clearInterval(interval);
  }, [snapshot?.tiktok.running, activeTab, fetchState]);

  const handleConfigPatch = (patch: Partial<PublicBotConfig>) => {
    draftVersionRef.current += 1;
    setDraftConfig((prev) => ({ ...prev, ...patch }));
    setDirty(true);
  };

  const handleSaveConfig = useCallback(
    async (overrideConfig?: PublicBotConfig, { silent = false }: { silent?: boolean } = {}) => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      const payload = overrideConfig || draftConfig;
      const versionAtStart = draftVersionRef.current;
      setSaving(true);
      try {
        const res = await fetch('/api/ttlu/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          if (!silent) {
            showNotice('error', data.error || 'Could not save configuration.');
          }
          return false;
        }
        setSnapshot(data.snapshot);
        if (draftVersionRef.current === versionAtStart) {
          setDraftConfig(data.config);
          setDirty(false);
        }
        if (!silent) {
          const isMysql = data.snapshot?.storage?.mode === 'mysql';
          showNotice(
            'success',
            isMysql
              ? 'Settings saved to Hostinger database and applied to bot runtime.'
              : 'Configuration applied to bot runtime and .env exporter.'
          );
        }
        return true;
      } catch {
        if (!silent) {
          showNotice('error', 'Network error while saving configuration.');
        }
        return false;
      } finally {
        setSaving(false);
      }
    },
    [draftConfig, showNotice]
  );

  // Automatically persist manual edits to Hostinger MySQL after a short pause
  useEffect(() => {
    if (!dirty || !snapshot) return;
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      void handleSaveConfig(draftConfig, { silent: true });
    }, 900);
    return () => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [dirty, draftConfig, snapshot, handleSaveConfig]);

  const handleResetDefaults = () => {
    draftVersionRef.current += 1;
    const resetTarget: PublicBotConfig = {
      ...draftConfig,
      nameDisplayMode: DEFAULT_FALLBACK_CONFIG.nameDisplayMode,
      discordPingContent: DEFAULT_FALLBACK_CONFIG.discordPingContent,
      embedTitle: DEFAULT_FALLBACK_CONFIG.embedTitle,
      embedDescription: DEFAULT_FALLBACK_CONFIG.embedDescription,
      embedColor: DEFAULT_FALLBACK_CONFIG.embedColor,
      embedAuthorName: DEFAULT_FALLBACK_CONFIG.embedAuthorName,
      embedFooterText: DEFAULT_FALLBACK_CONFIG.embedFooterText,
      embedShowThumbnail: DEFAULT_FALLBACK_CONFIG.embedShowThumbnail,
      embedShowTimestamp: DEFAULT_FALLBACK_CONFIG.embedShowTimestamp,
      embedShowFields: DEFAULT_FALLBACK_CONFIG.embedShowFields,
      embedFieldLevelLabel: DEFAULT_FALLBACK_CONFIG.embedFieldLevelLabel,
      embedFieldLevelValue: DEFAULT_FALLBACK_CONFIG.embedFieldLevelValue,
      embedFieldViewerLabel: DEFAULT_FALLBACK_CONFIG.embedFieldViewerLabel,
      embedFieldViewerValue: DEFAULT_FALLBACK_CONFIG.embedFieldViewerValue,
      embedFieldStreamLabel: DEFAULT_FALLBACK_CONFIG.embedFieldStreamLabel,
      embedFieldStreamValue: DEFAULT_FALLBACK_CONFIG.embedFieldStreamValue,
      embedBannerUrl: DEFAULT_FALLBACK_CONFIG.embedBannerUrl,
      minNotifyLevel: DEFAULT_FALLBACK_CONFIG.minNotifyLevel,
      dedupTtlSeconds: DEFAULT_FALLBACK_CONFIG.dedupTtlSeconds,
    };
    setDraftConfig(resetTarget);
    setDirty(true);
  };

  const handleResetLiveDefaults = () => {
    draftVersionRef.current += 1;
    const resetTarget: PublicBotConfig = {
      ...draftConfig,
      liveNameDisplayMode: DEFAULT_FALLBACK_CONFIG.liveNameDisplayMode,
      livePingContent: DEFAULT_FALLBACK_CONFIG.livePingContent,
      liveEmbedTitle: DEFAULT_FALLBACK_CONFIG.liveEmbedTitle,
      liveEmbedDescription: DEFAULT_FALLBACK_CONFIG.liveEmbedDescription,
      liveEmbedColor: DEFAULT_FALLBACK_CONFIG.liveEmbedColor,
      liveEmbedAuthorName: DEFAULT_FALLBACK_CONFIG.liveEmbedAuthorName,
      liveEmbedFooterText: DEFAULT_FALLBACK_CONFIG.liveEmbedFooterText,
      liveEmbedShowThumbnail: DEFAULT_FALLBACK_CONFIG.liveEmbedShowThumbnail,
      liveEmbedShowTimestamp: DEFAULT_FALLBACK_CONFIG.liveEmbedShowTimestamp,
      liveEmbedShowFields: DEFAULT_FALLBACK_CONFIG.liveEmbedShowFields,
      liveEmbedFieldStatusLabel: DEFAULT_FALLBACK_CONFIG.liveEmbedFieldStatusLabel,
      liveEmbedFieldStatusValue: DEFAULT_FALLBACK_CONFIG.liveEmbedFieldStatusValue,
      liveEmbedFieldTitleLabel: DEFAULT_FALLBACK_CONFIG.liveEmbedFieldTitleLabel,
      liveEmbedFieldTitleValue: DEFAULT_FALLBACK_CONFIG.liveEmbedFieldTitleValue,
      liveEmbedFieldStreamLabel: DEFAULT_FALLBACK_CONFIG.liveEmbedFieldStreamLabel,
      liveEmbedFieldStreamValue: DEFAULT_FALLBACK_CONFIG.liveEmbedFieldStreamValue,
      liveEmbedBannerUrl: DEFAULT_FALLBACK_CONFIG.liveEmbedBannerUrl,
      liveEmbedUseStreamCover: DEFAULT_FALLBACK_CONFIG.liveEmbedUseStreamCover,
      liveAlertCooldownMinutes: DEFAULT_FALLBACK_CONFIG.liveAlertCooldownMinutes,
    };
    setDraftConfig(resetTarget);
    setDirty(true);
  };

  const handleToggleMonitor = async () => {
    setBotActionBusy(true);
    try {
      if (snapshot?.tiktok.running) {
        const res = await fetch('/api/ttlu/bot/stop', { method: 'POST' });
        const data = await res.json();
        if (data.snapshot) setSnapshot(data.snapshot);
        showNotice('info', 'TikTok Live monitor stopped.');
      } else {
        if (dirty) {
          const saved = await handleSaveConfig();
          if (!saved) return;
        }
        const res = await fetch('/api/ttlu/bot/start', { method: 'POST' });
        const data = await res.json();
        if (data.snapshot) setSnapshot(data.snapshot);
        if (!res.ok || !data.ok) {
          showNotice(
            'error',
            data.error ||
              'Missing required credentials. Set TTLU_DISCORD_BOT_TOKEN on the server and a target Channel ID.'
          );
          setActiveTab('setup');
          return;
        }
        const activeUsers: string[] =
          Array.isArray(data.snapshot?.tiktok?.usernames) && data.snapshot.tiktok.usernames.length > 0
            ? data.snapshot.tiktok.usernames
            : draftConfig.tiktokUsernames || [draftConfig.tiktokUsername];
        const count = activeUsers.length || 1;
        showNotice(
          'success',
          `Monitoring ${count} TikTok creator${count === 1 ? '' : 's'} (${activeUsers.map((u) => `@${u}`).join(', ')}).`
        );
      }
    } catch {
      showNotice('error', 'Failed to communicate with bot controller.');
    } finally {
      setBotActionBusy(false);
    }
  };

  const handleTestAlert = async () => {
    setTestAlertBusy(true);
    try {
      if (dirty) {
        await handleSaveConfig();
      }
      const res = await fetch('/api/ttlu/bot/test-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nickname: 'Fancy Frog',
          username: 'fancyfrog99',
          level: 5,
          oldLevel: 4,
        }),
      });
      const data = await res.json();
      if (data.snapshot) setSnapshot(data.snapshot);
      if (!res.ok || !data.ok) {
        showNotice('error', data.error || 'Test alert failed.');
        return;
      }
      if (data.result?.dispatchedToDiscord) {
        showNotice(
          'success',
          `Live test alert posted to #${data.result.channelName} (Message ${data.result.messageId}).`
        );
      } else {
        const detail =
          typeof data.result?.reason === 'string' && data.result.reason.trim()
            ? data.result.reason.trim()
            : 'Add TTLU_DISCORD_BOT_TOKEN on the server & a Channel ID to deliver live to Discord.';
        showNotice('info', `Offline preview logged in Detection Lab. ${detail}`);
      }
    } catch {
      showNotice('error', 'Could not dispatch test alert.');
    } finally {
      setTestAlertBusy(false);
    }
  };

  const handleTestLiveAlert = async (
    streamer: string,
    streamTitle: string,
    streamerNickname?: string
  ) => {
    setTestLiveBusy(true);
    try {
      if (dirty) {
        await handleSaveConfig();
      }
      const res = await fetch('/api/ttlu/bot/test-live-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          streamer,
          streamerNickname: streamerNickname || undefined,
          streamTitle,
          viewerCount: 142,
        }),
      });
      const data = await res.json();
      if (data.snapshot) setSnapshot(data.snapshot);
      if (!res.ok || !data.ok) {
        showNotice('error', data.error || 'Test Go-Live alert failed.');
        return;
      }
      if (data.result?.dispatchedToDiscord) {
        showNotice(
          'success',
          `Live Go-Live test alert posted to #${data.result.channelName} (Message ${data.result.messageId}).`
        );
      } else {
        const detail =
          typeof data.result?.reason === 'string' && data.result.reason.trim()
            ? data.result.reason.trim()
            : 'Add TTLU_DISCORD_BOT_TOKEN on the server & a Channel ID to deliver live to Discord.';
        showNotice('info', `Offline Go-Live preview logged. ${detail}`);
      }
    } catch {
      showNotice('error', 'Could not dispatch Go-Live test alert.');
    } finally {
      setTestLiveBusy(false);
    }
  };

  const handleTriggerScenario = async (scenario: string, streamer?: string) => {
    setBusyScenario(scenario);
    try {
      if (dirty) {
        await handleSaveConfig();
      }
      const res = await fetch('/api/ttlu/simulator/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scenario, streamer }),
      });
      const data = await res.json();
      if (data.snapshot) setSnapshot(data.snapshot);
      if (!res.ok || !data.ok) {
        showNotice('error', data.error || 'Simulation failed.');
        return;
      }
      if (scenario === 'duplicate_burst' && Array.isArray(data.burstResults)) {
        const blocked = data.burstResults.filter((r: { deduplicated: boolean }) => r.deduplicated).length;
        showNotice(
          'success',
          `Duplicate burst complete: 1 alert allowed, ${blocked} duplicates blocked by TTL cache.`
        );
      } else if (data.result?.detected) {
        showNotice(
          'success',
          `Detected Team Level ${data.result.event.level} for @${data.result.event.username} via ${data.result.sourceLayer}.`
        );
      } else if (data.result?.deduplicated) {
        showNotice('info', data.result.reason);
      } else if (data.result?.reason) {
        showNotice('info', data.result.reason);
      }
    } catch {
      showNotice('error', 'Could not run simulator scenario.');
    } finally {
      setBusyScenario(null);
    }
  };

  const handleClearLogs = async () => {
    try {
      const res = await fetch('/api/ttlu/simulator/clear', { method: 'POST' });
      const data = await res.json();
      if (data.snapshot) setSnapshot(data.snapshot);
      showNotice('info', 'Cleared event logs, tracked viewer levels, and deduplication cache.');
    } catch {
      showNotice('error', 'Failed to clear simulator state.');
    }
  };

  const handleToggleDebug = async (enabled: boolean) => {
    const next = { ...draftConfig, debugEvents: enabled };
    setDraftConfig(next);
    await handleSaveConfig(next);
  };

  const isRunning = Boolean(snapshot?.tiktok.running);
  const discordInviteUrl = snapshot?.discord.inviteUrl || null;
  const configuredCount = draftConfig.tiktokUsernames?.length || 1;
  const tikTokStateLabel = isRunning
    ? `${snapshot?.tiktok.connectedCount ?? 0}/${snapshot?.tiktok.totalCount ?? configuredCount} live`
    : `${configuredCount} configured`;

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100 flex relative z-10">
      {/* Desktop Sidebar (248px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] shrink-0 border-r border-slate-800/80 bg-[#0E1420]">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-800/80">
          <img
            src="/assets/aistudio/Heart-Me-Flex_1d44d8ef.webp"
            alt="TeamLevel Bot avatar"
            className="w-7 h-7 rounded-full object-contain bg-slate-900 p-0.5 shrink-0"
          />
          <span className="font-display text-[15px] font-bold tracking-tight text-white whitespace-nowrap">
            TeamLevel Bot
          </span>
        </div>

        <nav className="flex-1 p-3 flex flex-col gap-1">
          {[
            { id: 'studio' as const, label: 'Message Studio', icon: Sliders },
            { id: 'golive' as const, label: 'Go-Live Alerts', icon: Radio },
            { id: 'simulator' as const, label: 'Detection Lab', icon: Activity },
            { id: 'setup' as const, label: 'Local Setup', icon: FileCode2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-800/90 text-white'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/40'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quiet Runtime Summary in Sidebar Footer */}
        <div className="p-4 border-t border-slate-800/80 text-xs flex flex-col gap-2">
          <div className="flex items-center justify-between text-slate-400">
            <span>TikTok Live</span>
            <span
              className={`font-mono text-[11px] truncate max-w-[130px] ${
                snapshot?.tiktok.state === 'connected'
                  ? 'text-emerald-400'
                  : snapshot?.tiktok.state === 'waiting_live'
                    ? 'text-amber-400'
                    : 'text-slate-500'
              }`}
            >
              {tikTokStateLabel}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Discord Bot</span>
            <span
              className={`font-mono text-[11px] truncate max-w-[130px] ${
                snapshot?.discord.connected
                  ? 'text-emerald-400'
                  : draftConfig.hasDiscordToken
                    ? 'text-slate-300'
                    : 'text-amber-400'
              }`}
            >
              {snapshot?.discord.connected
                ? (snapshot.discord.channels?.length || 1) > 1
                  ? `${snapshot.discord.channels?.length} channels`
                  : `#${snapshot.discord.channelName}`
                : draftConfig.hasDiscordToken
                  ? 'Token ready'
                  : 'Token unset'}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Auto-Restart</span>
            <span
              className={`font-mono text-[11px] truncate max-w-[130px] ${
                draftConfig.autoRestartMonitoring ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              {draftConfig.autoRestartMonitoring ? 'On reboot' : 'Off'}
            </span>
          </div>
          {discordInviteUrl && (
            <a
              href={discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center justify-center gap-1.5 w-full px-3 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-medium transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Invite to Discord
            </a>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-64 bg-[#0E1420] border-r border-slate-800 flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <img
                  src="/assets/aistudio/Heart-Me-Flex_1d44d8ef.webp"
                  alt="TeamLevel Bot avatar"
                  className="w-6 h-6 rounded-full object-contain bg-slate-900 p-0.5 shrink-0"
                />
                <span className="font-display text-sm font-bold text-white">TeamLevel Bot</span>
              </div>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="p-3 flex flex-col gap-1">
              {[
                { id: 'studio' as const, label: 'Message Studio', icon: Sliders },
                { id: 'golive' as const, label: 'Go-Live Alerts', icon: Radio },
                { id: 'simulator' as const, label: 'Detection Lab', icon: Activity },
                { id: 'setup' as const, label: 'Local Setup', icon: FileCode2 },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      active ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Strict SaaS Dashboard Contract: Breadcrumb Left, 2 Single-Line Actions Right) */}
        <header
          data-mobile-header-keep="true"
          className="h-16 px-4 sm:px-8 border-b border-slate-800/80 bg-[#0B0F17]/95 flex items-center justify-between gap-4 sticky top-0 z-30"
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-400 hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-slate-300 truncate">
              {TAB_META[activeTab].breadcrumb}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {discordInviteUrl ? (
              <a
                href={discordInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Invite to Discord</span>
                <span className="sm:hidden">Invite</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('setup');
                  showNotice(
                    'info',
                    'Set TTLU_DISCORD_BOT_TOKEN (or TTLU_DISCORD_CLIENT_ID) on the server to enable the one-click Invite to Discord link.'
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-xs font-medium text-indigo-200 transition-colors whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Invite to Discord</span>
                <span className="sm:hidden">Invite</span>
              </button>
            )}
            <button
              type="button"
              disabled={testAlertBusy}
              onClick={handleTestAlert}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-700/80 bg-[#111827] hover:bg-slate-800 text-xs font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5 text-slate-300" />
              {testAlertBusy ? 'Sending...' : 'Send Test Alert'}
            </button>
            <button
              type="button"
              disabled={botActionBusy}
              onClick={handleToggleMonitor}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                isRunning
                  ? 'bg-slate-700 hover:bg-slate-600'
                  : 'bg-rose-600 hover:bg-rose-500'
              }`}
            >
              {isRunning ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop Monitor
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {botActionBusy ? 'Starting...' : 'Start Monitor'}
                </>
              )}
            </button>
          </div>
        </header>

        {/* Action Feedback Banner */}
        {notice && (
          <div className="px-4 sm:px-8 pt-4">
            <div
              className={`rounded-lg border px-4 py-2.5 flex items-center justify-between gap-4 text-xs ${
                notice.type === 'error'
                  ? 'border-red-500/40 bg-red-500/10 text-red-200'
                  : notice.type === 'success'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-slate-700/80 bg-[#111827] text-slate-300'
              }`}
            >
              <span>{notice.text}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setNotice(null)}
                className="text-current opacity-70 hover:opacity-100 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Viewport Container */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1400px] w-full mx-auto">
          {activeTab === 'studio' && (
            <StudioView
              config={draftConfig}
              streams={snapshot?.tiktok.streams}
              discordChannels={snapshot?.discord.channels}
              channelName={snapshot?.discord.channelName}
              saving={saving}
              dirty={dirty}
              onChange={handleConfigPatch}
              onSave={() => handleSaveConfig()}
              onResetDefaults={handleResetDefaults}
            />
          )}

          {activeTab === 'golive' && (
            <GoLiveView
              config={draftConfig}
              streams={snapshot?.tiktok.streams}
              discordChannels={snapshot?.discord.channels}
              announcedLiveRooms={snapshot?.announcedLiveRooms}
              autoRestart={snapshot?.autoRestart}
              liveAlertsSent={snapshot?.stats.liveAlertsSent ?? 0}
              channelName={snapshot?.discord.channelName}
              saving={saving}
              dirty={dirty}
              testLiveBusy={testLiveBusy}
              onChange={handleConfigPatch}
              onSave={() => handleSaveConfig()}
              onResetLiveDefaults={handleResetLiveDefaults}
              onTestLiveAlert={handleTestLiveAlert}
            />
          )}

          {activeTab === 'simulator' && snapshot && (
            <SimulatorView
              snapshot={snapshot}
              busyScenario={busyScenario}
              onTriggerScenario={handleTriggerScenario}
              onClearLogs={handleClearLogs}
              onToggleDebug={handleToggleDebug}
            />
          )}

          {activeTab === 'setup' && snapshot && <SetupView snapshot={snapshot} />}

          {(activeTab === 'simulator' || activeTab === 'setup') && !snapshot && (
            <div className="rounded-xl border border-slate-800/80 bg-[#111827] p-8 text-center text-sm text-slate-400">
              Loading runtime state...
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
