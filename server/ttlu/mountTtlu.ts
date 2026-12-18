import express, { type Express } from 'express';
import {
  generateEnvFileContent,
  loadConfigFromEnv,
  sanitizePublicConfig,
} from './config.ts';
import { BotController } from './runner.ts';

const WINDOWS_START_BAT_TEMPLATE = `@echo off
setlocal enabledelayedexpansion
title TikTok Live Team Level-Up Discord Bot

echo ================================================================
echo   TikTok Live Team Level-Up - Discord Bot Launcher
echo ================================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in your system PATH.
    echo Please install Node.js v18+ ^(v20+ recommended^) from https://nodejs.org/
    echo.
    pause
    exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [OK] Found Node.js %NODE_VER%

if not exist "node_modules" (
    echo.
    echo [INFO] node_modules folder not found. Installing dependencies...
    call npm install
    if %errorlevel% neq 0 (
        echo.
        echo [ERROR] npm install failed. Check your internet connection and try again.
        pause
        exit /b 1
    )
    echo [OK] Dependencies installed successfully.
)

if not exist ".env" (
    echo.
    echo [WARN] .env file not found!
    if exist ".env.example" (
        copy /Y ".env.example" ".env" >nul
        echo [INFO] Created .env from .env.example.
        echo Please open .env in Notepad, add your TIKTOK_USERNAMES, DISCORD_BOT_TOKEN,
        echo and DISCORD_CHANNEL_ID, then re-run start.bat.
    ) else (
        echo [ERROR] .env.example is missing. Please create a .env file before launching.
    )
    echo.
    pause
    exit /b 1
)

echo.
echo [INFO] Starting TikTok Live Team Level-Up Bot...
echo        ^(Press Ctrl+C to stop the bot cleanly^)
echo.

node index.js

if %errorlevel% neq 0 (
    echo.
    echo [ERROR] The bot exited with error code %errorlevel%.
    echo Check the message above and verify your .env configuration.
    pause
)

endlocal
`;

const TTLU_ENV_EXAMPLE_TEMPLATE = `# ==============================================================================
# TikTok Live Team Level-Up Discord Bot — Configuration Template
# Copy this file to ".env" and fill in your credentials before running locally.
# ==============================================================================

TIKTOK_USERNAMES="creator_one,creator_two"
DISCORD_BOT_TOKEN="YOUR_DISCORD_BOT_TOKEN_HERE"
DISCORD_CHANNEL_ID="123456789012345678"
DISCORD_CHANNEL_OVERRIDES=""
TIKTOK_SIGN_API_KEY=""

NAME_DISPLAY_MODE="both"
DISCORD_PING_CONTENT="🎉 {displayName} just leveled up the team!"

EMBED_TITLE="Team Level Up! {displayName} reached Level {level}"
EMBED_DESCRIPTION="{displayName} upgraded their Team Membership from **Level {oldLevel}** to **Level {level}** on **{streamer}**'s live stream!\\n\\nWatch live: {streamUrl}"
EMBED_COLOR="#FE2C55"
EMBED_AUTHOR_NAME="TikTok Live · @{streamer}"
EMBED_FOOTER_TEXT="Team Membership Alert · {streamer}"
EMBED_SHOW_THUMBNAIL="true"
EMBED_SHOW_TIMESTAMP="true"
EMBED_SHOW_FIELDS="true"

EMBED_FIELD_LEVEL_LABEL="Team Level"
EMBED_FIELD_LEVEL_VALUE="Level {oldLevel} → **Level {level}**"
EMBED_FIELD_VIEWER_LABEL="Member"
EMBED_FIELD_VIEWER_VALUE="{displayName}"
EMBED_FIELD_STREAM_LABEL="Live Stream"
EMBED_FIELD_STREAM_VALUE="[Watch @{streamer} Live]({streamUrl})"
EMBED_BANNER_URL=""

MIN_NOTIFY_LEVEL="1"
DEDUP_TTL_SECONDS="30"
RECONNECT_INTERVAL_MS="15000"
DEBUG_EVENTS="false"
`;

function buildSimulatedPayload(scenario: string, streamer: string) {
  switch (scenario) {
    case 'member_display_type':
      return {
        eventType: 'member',
        payload: {
          userId: '7192837465',
          uniqueId: 'fancyfrog99',
          nickname: 'Fancy Frog',
          displayType: 'pm_mt_guidance_viewer_level_up',
          label: '{0:user} upgraded Team Membership to Level 5',
          action: 7,
          fansClub: { data: { level: 5, name: `${streamer} Team` } },
        },
      };
    case 'social_fans_club':
      return {
        eventType: 'social',
        payload: {
          user: {
            userId: '8820193847',
            uniqueId: 'pixelnova',
            nickname: 'Pixel Nova',
            fansClub: { data: { level: 8, name: `${streamer} Team` } },
          },
          common: {
            displayText: {
              key: 'pm_mt_fans_club_level_up_message',
              defaultPattern: '{0:user} reached Fan Club Level 8!',
              pieces: [{ stringValue: '8' }],
            },
          },
          displayType: 'pm_mt_fans_club_level_up_message',
          action: 6,
        },
      };
    case 'gift_baseline':
      return {
        eventType: 'gift',
        payload: {
          user: {
            userId: '6641092834',
            uniqueId: 'skylar_beats',
            nickname: 'skylar_beats',
            fansClub: { data: { level: 3 } },
          },
          giftName: 'Heart Me',
          diamondCount: 1,
        },
      };
    case 'gift_level_delta':
      return {
        eventType: 'gift',
        payload: {
          user: {
            userId: '6641092834',
            uniqueId: 'skylar_beats',
            nickname: 'skylar_beats',
            fansClub: { data: { level: 4 } },
          },
          giftName: 'Team Bracelet',
          diamondCount: 5,
        },
      };
    case 'barrage_super_fan':
      return {
        eventType: 'barrage',
        payload: {
          user: {
            userId: '5510293841',
            uniqueId: 'luna_vibes',
            nickname: 'Luna ✨',
            badges: [{ badgeSceneType: 8, level: 12, name: 'fans_club' }],
          },
          msgType: 8,
          content: {
            key: 'live_fans_club_upgrade_barrage',
            defaultPattern: '{0:user} reached Team Level 12!',
            pieces: [{ stringValue: '12' }],
          },
        },
      };
    case 'raw_webcast_member':
      return {
        eventType: 'decoded:WebcastMemberMessage',
        payload: {
          user: {
            userId: '4498123012',
            uniqueId: 'cobalt_drift',
            nickname: '',
            fansClub: { data: { level: 10 } },
          },
          common: {
            displayText: {
              key: 'team_level_up_announcement',
              defaultPattern: 'Team Level 10 achieved!',
              pieces: [{ stringValue: '10' }],
            },
          },
          action: 7,
        },
      };
    default:
      return null;
  }
}

export function mountTtlu(app: Express) {
  const controller = new BotController(loadConfigFromEnv(), { logToConsole: true });
  // Hydrate saved settings from Hostinger MySQL and automatically restart monitoring on server reboot
  void controller.bootstrapAutoRestart();
  const router = express.Router();

  router.use(express.json({ limit: '64kb' }));

  router.get('/state', async (_req, res) => {
    await controller.ensureLoadedFromDatabase();
    res.json(controller.getSnapshot());
  });

  router.post('/config', async (req, res) => {
    try {
      const updated = await controller.updateConfigAsync(req.body || {});
      res.json({ ok: true, config: updated, snapshot: controller.getSnapshot() });
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Invalid config',
      });
    }
  });

  router.post('/bot/start', async (_req, res) => {
    try {
      const snapshot = await controller.start();
      res.json({ ok: true, snapshot });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to start bot';
      const validationErrors =
        typeof err === 'object' && err !== null && 'validationErrors' in err
          ? (err as { validationErrors?: string[] }).validationErrors
          : undefined;
      res.status(400).json({
        ok: false,
        error: message,
        validationErrors,
        snapshot: controller.getSnapshot(),
      });
    }
  });

  router.post('/bot/stop', async (_req, res) => {
    try {
      const snapshot = await controller.stop({ persistStopped: true });
      res.json({ ok: true, snapshot });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to stop bot',
      });
    }
  });

  router.post('/bot/test-alert', async (req, res) => {
    try {
      await controller.ensureLoadedFromDatabase();
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const overrides = {
        nickname: typeof body.nickname === 'string' ? body.nickname.slice(0, 64) : undefined,
        username: typeof body.username === 'string' ? body.username.slice(0, 64) : undefined,
        streamer: typeof body.streamer === 'string' ? body.streamer.slice(0, 64) : undefined,
        level:
          typeof body.level === 'number'
            ? Math.min(100, Math.max(1, Math.floor(body.level)))
            : undefined,
        oldLevel:
          typeof body.oldLevel === 'number'
            ? Math.min(99, Math.max(0, Math.floor(body.oldLevel)))
            : undefined,
      };
      const result = await controller.dispatchTestAlert(overrides, {
        dryRun: Boolean(body.dryRun),
      });
      res.json({ ok: true, result, snapshot: controller.getSnapshot() });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to dispatch test alert',
        snapshot: controller.getSnapshot(),
      });
    }
  });

  router.post('/bot/test-live-alert', async (req, res) => {
    try {
      await controller.ensureLoadedFromDatabase();
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const overrides = {
        streamer: typeof body.streamer === 'string' ? body.streamer.slice(0, 64) : undefined,
        streamerNickname:
          typeof body.streamerNickname === 'string' ? body.streamerNickname.slice(0, 80) : undefined,
        streamTitle:
          typeof body.streamTitle === 'string' ? body.streamTitle.slice(0, 180) : undefined,
        viewerCount:
          typeof body.viewerCount === 'number' && Number.isFinite(body.viewerCount)
            ? Math.min(1000000, Math.max(0, Math.floor(body.viewerCount)))
            : undefined,
      };
      const result = await controller.dispatchTestLiveAlert(overrides, {
        dryRun: Boolean(body.dryRun),
      });
      res.json({ ok: true, result, snapshot: controller.getSnapshot() });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to dispatch Go-Live test alert',
        snapshot: controller.getSnapshot(),
      });
    }
  });

  router.post('/simulator/event', async (req, res) => {
    try {
      const { scenario, streamer, customEventType, customPayload } = req.body || {};
      const targetStreamer =
        typeof streamer === 'string' && streamer.trim()
          ? streamer.trim().replace(/^@+/, '').slice(0, 64)
          : controller.config.tiktokUsername;

      if (scenario === 'duplicate_burst') {
        const sample = buildSimulatedPayload('member_display_type', targetStreamer);
        if (!sample) {
          res.status(500).json({ ok: false, error: 'Could not construct burst payload.' });
          return;
        }
        const results = [];
        const evtNames = ['member', 'social', 'decoded:WebcastMemberMessage'];
        for (let i = 0; i < 3; i += 1) {
          const r = await controller.handleIncomingTikTokEvent(evtNames[i], sample.payload, {
            isSimulated: true,
            streamer: targetStreamer,
          });
          results.push({
            attempt: i + 1,
            eventType: evtNames[i],
            detected: r.detected,
            deduplicated: r.deduplicated,
            reason: 'reason' in r ? r.reason : '',
          });
        }
        res.json({ ok: true, burstResults: results, snapshot: controller.getSnapshot() });
        return;
      }

      if (scenario && typeof scenario === 'string') {
        const built = buildSimulatedPayload(scenario, targetStreamer);
        if (!built) {
          res.status(400).json({ ok: false, error: `Unknown simulator scenario: ${scenario}` });
          return;
        }
        const result = await controller.handleIncomingTikTokEvent(
          built.eventType,
          built.payload,
          { isSimulated: true, streamer: targetStreamer }
        );
        res.json({ ok: true, result, snapshot: controller.getSnapshot() });
        return;
      }

      if (
        typeof customEventType === 'string' &&
        customPayload &&
        typeof customPayload === 'object'
      ) {
        const allowedTypes = new Set([
          'member',
          'social',
          'gift',
          'barrage',
          'chat',
          'roomUser',
          'superFan',
          'decoded:WebcastMemberMessage',
          'decoded:WebcastSocialMessage',
        ]);
        const safeType = allowedTypes.has(customEventType) ? customEventType : 'member';
        const result = await controller.handleIncomingTikTokEvent(safeType, customPayload, {
          isSimulated: true,
          streamer: targetStreamer,
        });
        res.json({ ok: true, result, snapshot: controller.getSnapshot() });
        return;
      }

      res.status(400).json({
        ok: false,
        error: 'Provide either a valid scenario or customEventType + customPayload.',
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Simulation failed',
        snapshot: controller.getSnapshot(),
      });
    }
  });

  router.post('/simulator/clear', (_req, res) => {
    controller.clearLogsAndCaches();
    res.json({ ok: true, snapshot: controller.getSnapshot() });
  });

  router.get('/export/env', async (_req, res) => {
    await controller.ensureLoadedFromDatabase();
    const safeConfig = sanitizePublicConfig(controller.config);
    const envText = generateEnvFileContent(safeConfig);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename=".env"');
    res.send(envText);
  });

  router.get('/files/info', async (_req, res) => {
    await controller.ensureLoadedFromDatabase();
    res.json({
      startBat: WINDOWS_START_BAT_TEMPLATE,
      envExample: TTLU_ENV_EXAMPLE_TEMPLATE,
      generatedEnv: generateEnvFileContent(sanitizePublicConfig(controller.config)),
      cliCommands: {
        startBot: 'node index.js',
        npmBot: 'npm run bot',
        testAlert: 'npm run test-alert',
        testAlertCli: 'node index.js --test',
        testAlertDry: 'node index.js --test --dry-run',
      },
    });
  });

  app.use('/api/ttlu', router);

  return {
    controller,
    stop: () => controller.stop({ persistStopped: false }),
  };
}
