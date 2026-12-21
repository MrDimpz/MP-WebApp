import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mysql, { type Pool, type PoolOptions } from "mysql2/promise";

// Ensure .env is loaded even when Hostinger launches Node from a parent working directory
try {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidateEnvPaths = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(currentDir, ".env"),
    path.resolve(currentDir, "..", ".env"),
  ];
  for (const envPath of candidateEnvPaths) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath, override: false });
    }
  }
} catch {
  // Ignore filesystem lookup issues on restricted runtimes
}

export interface MysqlDatabaseStatus {
  configured: boolean;
  connected: boolean;
  mode: "mysql" | "firestore-fallback";
  error: string | null;
  missingEnvVars?: string[];
  tables: {
    users: number;
    user_progress: number;
    registered_users: number;
    leaderboard: number;
    highscores: number;
    interactive_all_time?: number;
    interactive_viewer_credits?: number;
    collab_crossword_seats?: number;
    collab_crossword_cells?: number;
    collab_crossword_chat?: number;
    overlay_sessions?: number;
    ttlu_settings?: number;
  } | null;
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(60) NOT NULL DEFAULT 'Player',
    linked_tiktok_handle VARCHAR(40) NOT NULL DEFAULT '',
    avatar_url VARCHAR(512) NOT NULL DEFAULT '',
    preferred_language VARCHAR(8) NOT NULL DEFAULT 'en',
    dark_mode TINYINT(1) NOT NULL DEFAULT 1,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (user_id),
    KEY idx_users_updated_at (updated_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS user_progress (
    user_id VARCHAR(128) NOT NULL,
    bucket_id VARCHAR(40) NOT NULL,
    payload_json LONGTEXT NOT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (user_id, bucket_id),
    KEY idx_user_progress_updated_at (updated_at),
    CONSTRAINT fk_user_progress_user
      FOREIGN KEY (user_id) REFERENCES users (user_id)
      ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS registered_users (
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(60) NOT NULL DEFAULT 'Player',
    tiktok_connected TINYINT(1) NOT NULL DEFAULT 0,
    linked_tiktok_handle VARCHAR(40) NOT NULL DEFAULT '',
    avatar_url VARCHAR(512) NOT NULL DEFAULT '',
    auth_provider VARCHAR(16) NOT NULL DEFAULT 'email',
    short_fuse_loadout_json TEXT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (user_id),
    KEY idx_registered_users_updated_at (updated_at),
    KEY idx_registered_users_tiktok (linked_tiktok_handle)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS tiktok_avatars (
    username VARCHAR(40) NOT NULL,
    content_type VARCHAR(64) NOT NULL DEFAULT 'image/jpeg',
    data_url MEDIUMTEXT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (username),
    KEY idx_tiktok_avatars_updated_at (updated_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS leaderboard (
    entry_id VARCHAR(128) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(60) NOT NULL DEFAULT 'Player',
    game_id VARCHAR(32) NOT NULL,
    puzzle_id VARCHAR(64) NOT NULL,
    puzzle_title VARCHAR(100) NOT NULL,
    score INT NOT NULL DEFAULT 0,
    metric_label VARCHAR(60) NOT NULL,
    sub_metric_label VARCHAR(80) NOT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (entry_id),
    KEY idx_leaderboard_game_score (game_id, score DESC),
    KEY idx_leaderboard_score (score DESC),
    KEY idx_leaderboard_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS highscores (
    score_id VARCHAR(128) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(60) NOT NULL DEFAULT 'Player',
    puzzle_id VARCHAR(64) NOT NULL,
    mode VARCHAR(32) NOT NULL,
    score INT NOT NULL DEFAULT 0,
    words_found INT NOT NULL DEFAULT 0,
    total_words INT NOT NULL DEFAULT 1,
    bonus_words_count INT NOT NULL DEFAULT 0,
    found_featured TINYINT(1) NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (score_id),
    KEY idx_highscores_user_score (user_id, score DESC),
    KEY idx_highscores_score (score DESC)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS cakeping_users (
    id INT NOT NULL AUTO_INCREMENT,
    uid VARCHAR(128) NOT NULL,
    email VARCHAR(255) NOT NULL,
    display_name VARCHAR(120) NULL,
    photo_url VARCHAR(512) NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'admin',
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_cakeping_users_uid (uid)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS cakeping_guild_configs (
    id INT NOT NULL AUTO_INCREMENT,
    owner_uid VARCHAR(128) NOT NULL,
    guild_id VARCHAR(64) NOT NULL,
    guild_name VARCHAR(120) NOT NULL,
    notification_channel_id VARCHAR(64) NOT NULL,
    notification_channel_name VARCHAR(120) NOT NULL,
    upcoming_channel_id VARCHAR(64) NULL,
    upcoming_channel_name VARCHAR(120) NULL,
    upcoming_days_before INT NOT NULL DEFAULT 3,
    day_of_hour INT NOT NULL DEFAULT 9,
    default_timezone_offset INT NOT NULL DEFAULT 0,
    default_timezone_label VARCHAR(32) NOT NULL DEFAULT 'UTC+00:00',
    day_of_template TEXT NOT NULL,
    upcoming_template TEXT NOT NULL,
    mention_everyone TINYINT(1) NOT NULL DEFAULT 0,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    submission_slug VARCHAR(64) NULL,
    submission_enabled TINYINT(1) NOT NULL DEFAULT 1,
    require_approval TINYINT(1) NOT NULL DEFAULT 0,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_cakeping_guild_owner (owner_uid, guild_id),
    KEY idx_cakeping_guild_id (guild_id),
    KEY idx_cakeping_submission_slug (submission_slug)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS cakeping_birthdays (
    id INT NOT NULL AUTO_INCREMENT,
    guild_config_id INT NOT NULL,
    discord_user_id VARCHAR(64) NULL,
    username VARCHAR(120) NOT NULL,
    normalized_username VARCHAR(120) NOT NULL,
    birth_month INT NOT NULL,
    birth_day INT NOT NULL,
    birth_year INT NULL,
    timezone_offset INT NOT NULL DEFAULT 0,
    timezone_label VARCHAR(32) NOT NULL DEFAULT 'UTC+00:00',
    notes VARCHAR(255) NULL,
    source VARCHAR(32) NOT NULL DEFAULT 'dashboard',
    last_notified_upcoming_year INT NULL,
    last_notified_day_of_year INT NULL,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_cakeping_bday_guild_user (guild_config_id, normalized_username),
    KEY idx_cakeping_bday_guild_md (guild_config_id, birth_month, birth_day),
    CONSTRAINT fk_cakeping_bday_guild
      FOREIGN KEY (guild_config_id) REFERENCES cakeping_guild_configs (id)
      ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS cakeping_birthday_submissions (
    id INT NOT NULL AUTO_INCREMENT,
    guild_config_id INT NOT NULL,
    discord_user_id VARCHAR(64) NULL,
    username VARCHAR(120) NOT NULL,
    normalized_username VARCHAR(120) NOT NULL,
    birth_month INT NOT NULL,
    birth_day INT NOT NULL,
    birth_year INT NULL,
    timezone_offset INT NOT NULL DEFAULT 0,
    timezone_label VARCHAR(32) NOT NULL DEFAULT 'UTC+00:00',
    notes VARCHAR(255) NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    submitted_at BIGINT NOT NULL,
    reviewed_at BIGINT NULL,
    PRIMARY KEY (id),
    KEY idx_cakeping_sub_guild_status (guild_config_id, status),
    CONSTRAINT fk_cakeping_sub_guild
      FOREIGN KEY (guild_config_id) REFERENCES cakeping_guild_configs (id)
      ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS cakeping_notification_deliveries (
    id INT NOT NULL AUTO_INCREMENT,
    guild_config_id INT NOT NULL,
    birthday_id INT NULL,
    username VARCHAR(120) NOT NULL,
    notification_type VARCHAR(32) NOT NULL,
    channel_id VARCHAR(64) NOT NULL,
    channel_name VARCHAR(120) NOT NULL,
    message_content TEXT NOT NULL,
    status VARCHAR(32) NOT NULL,
    error_message TEXT NULL,
    sent_at BIGINT NOT NULL,
    PRIMARY KEY (id),
    KEY idx_cakeping_deliv_guild_sent (guild_config_id, sent_at),
    CONSTRAINT fk_cakeping_deliv_guild
      FOREIGN KEY (guild_config_id) REFERENCES cakeping_guild_configs (id)
      ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

  `CREATE TABLE IF NOT EXISTS cakeping_service_logs (
    id INT NOT NULL AUTO_INCREMENT,
    owner_uid VARCHAR(128) NULL,
    level VARCHAR(16) NOT NULL,
    service VARCHAR(32) NOT NULL,
    action VARCHAR(120) NOT NULL,
    message TEXT NOT NULL,
    metadata TEXT NULL,
    duration_ms INT NULL,
    created_at BIGINT NOT NULL,
    PRIMARY KEY (id),
    KEY idx_cakeping_logs_owner_created (owner_uid, created_at),
    KEY idx_cakeping_logs_level_service (level, service)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS interactive_all_time (
    game_id VARCHAR(40) NOT NULL,
    player_key VARCHAR(80) NOT NULL,
    display_name VARCHAR(64) NOT NULL DEFAULT 'Player',
    avatar_url VARCHAR(512) NOT NULL DEFAULT '',
    wins INT NOT NULL DEFAULT 0,
    points INT NOT NULL DEFAULT 0,
    best_score INT NOT NULL DEFAULT 0,
    rounds_scored INT NOT NULL DEFAULT 0,
    last_active_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (game_id, player_key),
    KEY idx_iat_game_points (game_id, points),
    KEY idx_iat_game_wins (game_id, wins),
    KEY idx_iat_updated (updated_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS interactive_viewer_credits (
    tiktok_handle VARCHAR(48) NOT NULL,
    display_name VARCHAR(64) NOT NULL DEFAULT '',
    avatar_url VARCHAR(512) NOT NULL DEFAULT '',
    total_points INT NOT NULL DEFAULT 0,
    games_json LONGTEXT NOT NULL,
    earned_fuse_coins INT NOT NULL DEFAULT 0,
    claimed_fuse_coins INT NOT NULL DEFAULT 0,
    claimed_by_uid VARCHAR(128) NOT NULL DEFAULT '',
    recent_events_json LONGTEXT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (tiktok_handle),
    KEY idx_ivc_claimed_uid (claimed_by_uid),
    KEY idx_ivc_updated (updated_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS collab_crossword_seats (
    color_id VARCHAR(16) NOT NULL,
    color_hex VARCHAR(16) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(64) NOT NULL DEFAULT 'Player',
    avatar_url VARCHAR(512) NOT NULL DEFAULT '',
    letters_placed INT NOT NULL DEFAULT 0,
    words_solved INT NOT NULL DEFAULT 0,
    color_changed TINYINT(1) NOT NULL DEFAULT 0,
    last_active_ms BIGINT NOT NULL,
    created_at_ms BIGINT NOT NULL,
    PRIMARY KEY (color_id),
    UNIQUE KEY uq_collab_seat_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS collab_crossword_cells (
    cell_key VARCHAR(24) NOT NULL,
    letter CHAR(1) NOT NULL,
    color_id VARCHAR(16) NOT NULL,
    color_hex VARCHAR(16) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(64) NOT NULL DEFAULT 'Player',
    updated_at_ms BIGINT NOT NULL,
    PRIMARY KEY (cell_key),
    KEY idx_collab_cells_updated (updated_at_ms),
    KEY idx_collab_cells_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS collab_crossword_chat (
    message_id VARCHAR(64) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(64) NOT NULL DEFAULT 'Player',
    avatar_url VARCHAR(512) NOT NULL DEFAULT '',
    color_id VARCHAR(16) NOT NULL DEFAULT '',
    color_hex VARCHAR(16) NOT NULL DEFAULT '#6D28D9',
    text VARCHAR(420) NOT NULL,
    created_at_ms BIGINT NOT NULL,
    PRIMARY KEY (message_id),
    KEY idx_collab_chat_created (created_at_ms)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS collab_crossword_meta (
    meta_key VARCHAR(32) NOT NULL,
    active_edition VARCHAR(8) NOT NULL DEFAULT 'v1',
    v1_completed TINYINT(1) NOT NULL DEFAULT 0,
    v1_completed_at_ms BIGINT NULL,
    updated_at_ms BIGINT NOT NULL,
    PRIMARY KEY (meta_key)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS collab_crossword_v2_seats (
    color_id VARCHAR(16) NOT NULL,
    color_hex VARCHAR(16) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(64) NOT NULL DEFAULT 'Player',
    avatar_url VARCHAR(512) NOT NULL DEFAULT '',
    letters_placed INT NOT NULL DEFAULT 0,
    words_solved INT NOT NULL DEFAULT 0,
    color_changed TINYINT(1) NOT NULL DEFAULT 0,
    last_active_ms BIGINT NOT NULL,
    created_at_ms BIGINT NOT NULL,
    PRIMARY KEY (color_id),
    UNIQUE KEY uq_collab_v2_seat_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS collab_crossword_v2_cells (
    cell_key VARCHAR(24) NOT NULL,
    letter CHAR(1) NOT NULL,
    color_id VARCHAR(16) NOT NULL,
    color_hex VARCHAR(16) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(64) NOT NULL DEFAULT 'Player',
    updated_at_ms BIGINT NOT NULL,
    PRIMARY KEY (cell_key),
    KEY idx_collab_v2_cells_updated (updated_at_ms),
    KEY idx_collab_v2_cells_user (user_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS collab_crossword_v2_chat (
    message_id VARCHAR(64) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    display_name VARCHAR(64) NOT NULL DEFAULT 'Player',
    avatar_url VARCHAR(512) NOT NULL DEFAULT '',
    color_id VARCHAR(16) NOT NULL DEFAULT '',
    color_hex VARCHAR(16) NOT NULL DEFAULT '#6D28D9',
    text VARCHAR(420) NOT NULL,
    created_at_ms BIGINT NOT NULL,
    PRIMARY KEY (message_id),
    KEY idx_collab_v2_chat_created (created_at_ms)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS overlay_sessions (
    doc_id VARCHAR(160) NOT NULL,
    game_id VARCHAR(64) NOT NULL,
    channel VARCHAR(80) NOT NULL DEFAULT '',
    streamer VARCHAR(80) NOT NULL DEFAULT '',
    host_session_id VARCHAR(128) NOT NULL DEFAULT '',
    seq INT NOT NULL DEFAULT 0,
    state_hash VARCHAR(64) NOT NULL DEFAULT '',
    state_json LONGTEXT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (doc_id),
    KEY idx_overlay_game_updated (game_id, updated_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS ttlu_settings (
    setting_key VARCHAR(64) NOT NULL,
    config_json LONGTEXT NOT NULL,
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (setting_key),
    KEY idx_ttlu_settings_updated (updated_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
  `CREATE TABLE IF NOT EXISTS introdrop_packs (
    pack_id VARCHAR(96) NOT NULL,
    name VARCHAR(160) NOT NULL,
    description TEXT,
    pack_json LONGTEXT NOT NULL,
    created_by VARCHAR(80) NOT NULL DEFAULT 'MPAdmin',
    updated_at BIGINT NOT NULL,
    PRIMARY KEY (pack_id),
    KEY idx_introdrop_packs_updated (updated_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

let pool: Pool | null = null;
let initPromise: Promise<boolean> | null = null;
let isConnected = false;
let lastError: string | null = null;
let nextRetryAt = 0;
let lastLoggedError: string | null = null;

const RETRY_COOLDOWN_MS = 60_000;

interface ResolvedPoolConfig {
  options: PoolOptions;
  targetHost: string;
  targetPort: number;
}

function readEnvTrimmed(key: string): string {
  const raw = String(process.env[key] || "").trim();
  if (
    raw.length >= 2 &&
    ((raw.startsWith('"') && raw.endsWith('"')) ||
      (raw.startsWith("'") && raw.endsWith("'")))
  ) {
    return raw.slice(1, -1).trim();
  }
  return raw;
}

function readFirstEnv(keys: string[]): string {
  for (const key of keys) {
    const val = readEnvTrimmed(key);
    if (val) return val;
  }
  return "";
}

function readFirstRawEnv(keys: string[]): string {
  for (const key of keys) {
    const raw = process.env[key];
    if (typeof raw === "string" && raw.length > 0) {
      return raw;
    }
  }
  return "";
}

function getMissingMysqlEnvVars(): string[] {
  const mysqlUrl = readFirstEnv(["MYSQL_URL", "DATABASE_URL"]);
  if (mysqlUrl && /^mysql2?:\/\//i.test(mysqlUrl)) {
    return [];
  }
  const missing: string[] = [];
  if (!readFirstEnv(["MYSQL_HOST", "DB_HOST", "HOSTINGER_MYSQL_HOST"])) {
    missing.push("MYSQL_HOST");
  }
  if (!readFirstEnv(["MYSQL_USER", "MYSQL_USERNAME", "DB_USER", "DB_USERNAME"])) {
    missing.push("MYSQL_USER");
  }
  if (!readFirstEnv(["MYSQL_DATABASE", "MYSQL_DB", "MYSQL_NAME", "DB_DATABASE", "DB_NAME"])) {
    missing.push("MYSQL_DATABASE");
  }
  if (!readFirstRawEnv(["MYSQL_PASSWORD", "MYSQL_PASS", "DB_PASSWORD", "DB_PASS"])) {
    missing.push("MYSQL_PASSWORD");
  }
  return missing;
}

function isLoopbackHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  return (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "[::1]" ||
    normalized === "0.0.0.0"
  );
}

function formatSafeMysqlError(
  err: unknown,
  targetHost: string,
  targetPort: number,
): string {
  const errObj = err as { code?: string; message?: string } | null;
  const code = String(errObj?.code || "").toUpperCase();
  const rawMsg = String(errObj?.message || "");
  const isRefused = code === "ECONNREFUSED" || rawMsg.includes("ECONNREFUSED");

  if (isRefused && isLoopbackHost(targetHost)) {
    return `Cannot reach MySQL at localhost:${targetPort} from this preview server (Firestore fallback is active). Keep MYSQL_HOST=localhost when deploying on Hostinger, or set MYSQL_HOST to Hostinger's Remote MySQL hostname (and enable Remote MySQL in Hostinger) to connect from preview.`;
  }
  if (isRefused) {
    return `MySQL server refused the connection on port ${targetPort} (Firestore fallback is active). Verify your MySQL host, port, and Remote MySQL access settings.`;
  }
  if (code === "ETIMEDOUT" || code === "ECONNRESET" || code === "ENOTFOUND") {
    return `MySQL server is unreachable (${code}; Firestore fallback is active). Verify MYSQL_HOST and Remote MySQL permissions in Hostinger.`;
  }
  if (code === "ER_ACCESS_DENIED_ERROR") {
    return "MySQL authentication failed (access denied; Firestore fallback is active). Check MYSQL_USER, MYSQL_PASSWORD, and Remote MySQL host permissions.";
  }
  if (code === "ER_BAD_DB_ERROR") {
    return "MySQL database name was not found (Firestore fallback is active). Verify MYSQL_DATABASE matches your Hostinger database name.";
  }
  const sanitized = rawMsg.replace(/mysql2?:\/\/[^\s]+/gi, "mysql://***").trim();
  return sanitized || "MySQL connection unavailable (Firestore fallback is active).";
}

function buildPoolConfig(): ResolvedPoolConfig | null {
  const mysqlUrl = readFirstEnv(["MYSQL_URL", "DATABASE_URL"]);
  const useSsl = readFirstEnv(["MYSQL_SSL", "DB_SSL"]).toLowerCase() === "true";

  if (mysqlUrl && /^mysql2?:\/\//i.test(mysqlUrl)) {
    let targetHost = "mysql";
    let targetPort = 3306;
    try {
      const parsed = new URL(mysqlUrl);
      targetHost = parsed.hostname || "mysql";
      const parsedPort = Number(parsed.port || 3306);
      targetPort = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3306;
    } catch {
      // Fall back to default host/port metadata for diagnostics
    }
    return {
      targetHost,
      targetPort,
      options: {
        uri: mysqlUrl,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        connectTimeout: 8000,
        enableKeepAlive: true,
        keepAliveInitialDelay: 10000,
        ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
      },
    };
  }

  let host = readFirstEnv(["MYSQL_HOST", "DB_HOST", "HOSTINGER_MYSQL_HOST"]);
  const user = readFirstEnv(["MYSQL_USER", "MYSQL_USERNAME", "DB_USER", "DB_USERNAME"]);
  const database = readFirstEnv([
    "MYSQL_DATABASE",
    "MYSQL_DB",
    "MYSQL_NAME",
    "DB_DATABASE",
    "DB_NAME",
  ]);
  const password = readFirstRawEnv(["MYSQL_PASSWORD", "MYSQL_PASS", "DB_PASSWORD", "DB_PASS"]);
  const portEnv = readFirstEnv(["MYSQL_PORT", "DB_PORT"]);
  let port = Number(portEnv || 3306);

  // If user and database are explicitly configured on Hostinger but MYSQL_HOST was left blank, default to localhost
  if (!host && user && database) {
    host = "localhost";
  }

  // Support accidental host:port format in MYSQL_HOST (non-IPv6)
  if (host && host.includes(":") && !host.startsWith("[")) {
    const colonIdx = host.lastIndexOf(":");
    const maybePort = Number(host.slice(colonIdx + 1));
    if (Number.isFinite(maybePort) && maybePort > 0 && maybePort <= 65535) {
      host = host.slice(0, colonIdx).trim();
      if (!portEnv) {
        port = maybePort;
      }
    }
  }

  if (!host || !user || !database) {
    return null;
  }

  const resolvedPort = Number.isFinite(port) && port > 0 ? port : 3306;

  return {
    targetHost: host,
    targetPort: resolvedPort,
    options: {
      host,
      port: resolvedPort,
      user,
      password,
      database,
      charset: "utf8mb4",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      connectTimeout: 8000,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
      ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    },
  };
}

export function isMysqlConfigured(): boolean {
  return buildPoolConfig() !== null;
}

export async function initMysqlDatabase(force = false): Promise<boolean> {
  if (isConnected && pool) return true;
  if (initPromise) return initPromise;

  const resolved = buildPoolConfig();
  if (!resolved) {
    isConnected = false;
    lastError = null;
    nextRetryAt = 0;
    return false;
  }

  if (!force && nextRetryAt > Date.now()) {
    return false;
  }

  initPromise = (async () => {
    let nextPool: Pool | null = null;
    try {
      nextPool = mysql.createPool(resolved.options);
      const conn = await nextPool.getConnection();
      try {
        await conn.ping();
        for (const sql of SCHEMA_STATEMENTS) {
          await conn.execute(sql);
        }
        // Safe idempotent column migration for existing MySQL databases
        for (const alterSql of [
          `ALTER TABLE users ADD COLUMN avatar_url VARCHAR(512) NOT NULL DEFAULT '' AFTER linked_tiktok_handle`,
          `ALTER TABLE registered_users ADD COLUMN avatar_url VARCHAR(512) NOT NULL DEFAULT '' AFTER linked_tiktok_handle`,
          `ALTER TABLE registered_users ADD COLUMN short_fuse_loadout_json TEXT NULL AFTER auth_provider`,
          `ALTER TABLE collab_crossword_seats ADD COLUMN color_changed TINYINT(1) NOT NULL DEFAULT 0 AFTER words_solved`,
          `ALTER TABLE collab_crossword_cells ADD INDEX idx_collab_cells_user (user_id)`,
        ]) {
          try {
            await conn.execute(alterSql);
          } catch {
            // Column already exists
          }
        }
      } finally {
        conn.release();
      }
      pool = nextPool;
      isConnected = true;
      lastError = null;
      nextRetryAt = 0;
      lastLoggedError = null;
      console.log("[MySQL] Connected to Hostinger MySQL and verified schema.");
      return true;
    } catch (err) {
      if (nextPool) {
        void nextPool.end().catch(() => {});
      }
      isConnected = false;
      pool = null;
      nextRetryAt = Date.now() + RETRY_COOLDOWN_MS;
      const friendlyError = formatSafeMysqlError(
        err,
        resolved.targetHost,
        resolved.targetPort,
      );
      lastError = friendlyError;
      if (lastLoggedError !== friendlyError) {
        lastLoggedError = friendlyError;
        console.warn("[MySQL] Fallback to Firestore:", friendlyError);
      }
      return false;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export function getMysqlPool(): Pool | null {
  return isConnected ? pool : null;
}

export function isMysqlActive(): boolean {
  return isConnected && pool !== null;
}

export async function getMysqlStatus(includeCounts = false): Promise<MysqlDatabaseStatus> {
  const configured = isMysqlConfigured();
  if (!configured) {
    return {
      configured: false,
      connected: false,
      mode: "firestore-fallback",
      error: null,
      missingEnvVars: getMissingMysqlEnvVars(),
      tables: null,
    };
  }

  if (!isConnected && !pool) {
    await initMysqlDatabase(includeCounts);
  }

  if (!isConnected || !pool) {
    return {
      configured: true,
      connected: false,
      mode: "firestore-fallback",
      error: lastError || "Could not connect to MySQL database.",
      tables: null,
    };
  }

  if (!includeCounts) {
    return {
      configured: true,
      connected: true,
      mode: "mysql",
      error: null,
      tables: null,
    };
  }

  try {
    const [
      [uRows],
      [pRows],
      [rRows],
      [lRows],
      [hRows],
      [iatRows],
      [ivcRows],
      [ccSeatsRows],
      [ccCellsRows],
      [ccChatRows],
      [ovRows],
      [ttluRows],
    ] = await Promise.all([
      pool.query("SELECT COUNT(*) AS cnt FROM users"),
      pool.query("SELECT COUNT(*) AS cnt FROM user_progress"),
      pool.query("SELECT COUNT(*) AS cnt FROM registered_users"),
      pool.query("SELECT COUNT(*) AS cnt FROM leaderboard"),
      pool.query("SELECT COUNT(*) AS cnt FROM highscores"),
      pool.query("SELECT COUNT(*) AS cnt FROM interactive_all_time"),
      pool.query("SELECT COUNT(*) AS cnt FROM interactive_viewer_credits"),
      pool.query("SELECT COUNT(*) AS cnt FROM collab_crossword_seats"),
      pool.query("SELECT COUNT(*) AS cnt FROM collab_crossword_cells"),
      pool.query("SELECT COUNT(*) AS cnt FROM collab_crossword_chat"),
      pool.query("SELECT COUNT(*) AS cnt FROM overlay_sessions"),
      pool.query("SELECT COUNT(*) AS cnt FROM ttlu_settings"),
    ]);

    const readCnt = (rows: unknown) =>
      Number((Array.isArray(rows) && (rows[0] as { cnt?: number })?.cnt) || 0);

    return {
      configured: true,
      connected: true,
      mode: "mysql",
      error: null,
      tables: {
        users: readCnt(uRows),
        user_progress: readCnt(pRows),
        registered_users: readCnt(rRows),
        leaderboard: readCnt(lRows),
        highscores: readCnt(hRows),
        interactive_all_time: readCnt(iatRows),
        interactive_viewer_credits: readCnt(ivcRows),
        collab_crossword_seats: readCnt(ccSeatsRows),
        collab_crossword_cells: readCnt(ccCellsRows),
        collab_crossword_chat: readCnt(ccChatRows),
        overlay_sessions: readCnt(ovRows),
        ttlu_settings: readCnt(ttluRows),
      },
    };
  } catch (err) {
    const resolved = buildPoolConfig();
    return {
      configured: true,
      connected: false,
      mode: "firestore-fallback",
      error: formatSafeMysqlError(
        err,
        resolved?.targetHost || "mysql",
        resolved?.targetPort || 3306,
      ),
      tables: null,
    };
  }
}
