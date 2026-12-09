import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getMysqlPool, getMysqlStatus, initMysqlDatabase, isMysqlConfigured } from '../mysql-db.ts';
import type {
  BirthdayRecord,
  BirthdaySubmissionRecord,
  GuildConfigRecord,
  NotificationDeliveryRecord,
  ServiceLogRecord,
  UserRecord,
} from './types.ts';
import {
  cleanUsername,
  formatTimezoneOffset,
  normalizeUsername,
  type CollatedRow,
} from './birthdayEngine.ts';
import { cacheService } from './cache.ts';
import { logger } from './logger.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', '..', '.relay_data');
const STORE_FILE = path.resolve(DATA_DIR, 'cakeping_store.json');

const CAKEPING_MYSQL_SCHEMA = [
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
    nickname VARCHAR(120) NULL,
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
    nickname VARCHAR(120) NULL,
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
];

export const CAKEPING_MYSQL_TABLES = [
  'cakeping_users',
  'cakeping_guild_configs',
  'cakeping_birthdays',
  'cakeping_birthday_submissions',
  'cakeping_notification_deliveries',
  'cakeping_service_logs',
] as const;

export interface CakePingStorageStatus {
  backend: 'hostinger_mysql' | 'local_fallback';
  configured: boolean;
  connected: boolean;
  error: string | null;
  missingEnvVars?: string[];
  tables: string[];
  counts: {
    users: number;
    guilds: number;
    birthdays: number;
    submissions: number;
    deliveries: number;
    logs: number;
  } | null;
}

let mysqlSchemaReady = false;
let mysqlSchemaPromise: Promise<boolean> | null = null;
let lastSchemaError: string | null = null;

async function getReadyMysqlPool(forceReconnect = false): Promise<Pool | null> {
  if (!isMysqlConfigured()) return null;
  if (forceReconnect) {
    mysqlSchemaReady = false;
    lastSchemaError = null;
  }
  let pool = getMysqlPool();
  if (!pool || forceReconnect) {
    const ok = await initMysqlDatabase(forceReconnect);
    if (!ok) return null;
    pool = getMysqlPool();
  }
  if (!pool) return null;
  if (mysqlSchemaReady) return pool;
  if (!mysqlSchemaPromise) {
    mysqlSchemaPromise = (async () => {
      try {
        for (const sql of CAKEPING_MYSQL_SCHEMA) {
          await pool!.execute(sql);
        }
        // Safe idempotent column migration for existing Hostinger MySQL tables
        const ensureNicknameCol = async (
          table: 'cakeping_birthdays' | 'cakeping_birthday_submissions'
        ) => {
          const [cols] = await pool!.query<RowDataPacket[]>(
            `SHOW COLUMNS FROM ${table} LIKE ?`,
            ['nickname']
          );
          if (cols.length === 0) {
            await pool!.execute(
              `ALTER TABLE ${table} ADD COLUMN nickname VARCHAR(120) NULL AFTER username`
            );
          }
        };
        await ensureNicknameCol('cakeping_birthdays');
        await ensureNicknameCol('cakeping_birthday_submissions');
        mysqlSchemaReady = true;
        lastSchemaError = null;
        return true;
      } catch (err) {
        lastSchemaError =
          err instanceof Error ? err.message : 'Unable to verify CakePing tables in MySQL.';
        console.warn('[CakePing] Hostinger MySQL schema init failed, using local fallback:', err);
        return false;
      } finally {
        mysqlSchemaPromise = null;
      }
    })();
  }
  const ok = await mysqlSchemaPromise;
  return ok ? pool : null;
}

export async function initCakePingStorage(): Promise<boolean> {
  const pool = await getReadyMysqlPool(false);
  if (pool) {
    console.log('[CakePing] Storage connected to Hostinger MySQL database.');
    return true;
  }
  return false;
}

export async function getCakePingStorageStatus(
  forceReconnect = false
): Promise<CakePingStorageStatus> {
  const configured = isMysqlConfigured();
  if (!configured) {
    const base = await getMysqlStatus(false);
    return {
      backend: 'local_fallback',
      configured: false,
      connected: false,
      error: null,
      missingEnvVars: base.missingEnvVars,
      tables: [...CAKEPING_MYSQL_TABLES],
      counts: null,
    };
  }

  const pool = await getReadyMysqlPool(forceReconnect);
  if (!pool) {
    const base = await getMysqlStatus(false);
    return {
      backend: 'local_fallback',
      configured: true,
      connected: false,
      error: lastSchemaError || base.error || 'Unable to connect to Hostinger MySQL database.',
      tables: [...CAKEPING_MYSQL_TABLES],
      counts: null,
    };
  }

  try {
    const [
      [uRows],
      [gRows],
      [bRows],
      [sRows],
      [dRows],
      [lRows],
    ] = await Promise.all([
      pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM cakeping_users'),
      pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM cakeping_guild_configs'),
      pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM cakeping_birthdays'),
      pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM cakeping_birthday_submissions'),
      pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM cakeping_notification_deliveries'),
      pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM cakeping_service_logs'),
    ]);
    const readCnt = (rows: RowDataPacket[]) => Number(rows[0]?.cnt ?? 0);
    return {
      backend: 'hostinger_mysql',
      configured: true,
      connected: true,
      error: null,
      tables: [...CAKEPING_MYSQL_TABLES],
      counts: {
        users: readCnt(uRows),
        guilds: readCnt(gRows),
        birthdays: readCnt(bRows),
        submissions: readCnt(sRows),
        deliveries: readCnt(dRows),
        logs: readCnt(lRows),
      },
    };
  } catch (err) {
    return {
      backend: 'local_fallback',
      configured: true,
      connected: false,
      error:
        err instanceof Error ? err.message : 'Hostinger MySQL query failed for CakePing tables.',
      tables: [...CAKEPING_MYSQL_TABLES],
      counts: null,
    };
  }
}

// ---------- Local JSON file fallback store (used when MySQL is unavailable) ----------

interface FileStoreData {
  nextIds: {
    users: number;
    guilds: number;
    birthdays: number;
    submissions: number;
    deliveries: number;
    logs: number;
  };
  users: Array<Omit<UserRecord, 'createdAt' | 'updatedAt'> & { createdAt: number; updatedAt: number }>;
  guilds: Array<Omit<GuildConfigRecord, 'createdAt' | 'updatedAt'> & { createdAt: number; updatedAt: number }>;
  birthdays: Array<Omit<BirthdayRecord, 'createdAt' | 'updatedAt'> & { createdAt: number; updatedAt: number }>;
  submissions: Array<
    Omit<BirthdaySubmissionRecord, 'submittedAt' | 'reviewedAt'> & {
      submittedAt: number;
      reviewedAt: number | null;
    }
  >;
  deliveries: Array<Omit<NotificationDeliveryRecord, 'sentAt'> & { sentAt: number }>;
  logs: Array<Omit<ServiceLogRecord, 'createdAt'> & { createdAt: number }>;
}

let memoryFileStore: FileStoreData | null = null;

function createEmptyFileStore(): FileStoreData {
  return {
    nextIds: { users: 1, guilds: 1, birthdays: 1, submissions: 1, deliveries: 1, logs: 1 },
    users: [],
    guilds: [],
    birthdays: [],
    submissions: [],
    deliveries: [],
    logs: [],
  };
}

function loadFileStore(): FileStoreData {
  if (memoryFileStore) return memoryFileStore;
  try {
    if (STORE_FILE.startsWith(DATA_DIR + path.sep) && fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<FileStoreData>;
      memoryFileStore = {
        nextIds: {
          users: Number(parsed.nextIds?.users) || 1,
          guilds: Number(parsed.nextIds?.guilds) || 1,
          birthdays: Number(parsed.nextIds?.birthdays) || 1,
          submissions: Number(parsed.nextIds?.submissions) || 1,
          deliveries: Number(parsed.nextIds?.deliveries) || 1,
          logs: Number(parsed.nextIds?.logs) || 1,
        },
        users: Array.isArray(parsed.users) ? parsed.users : [],
        guilds: Array.isArray(parsed.guilds) ? parsed.guilds : [],
        birthdays: Array.isArray(parsed.birthdays) ? parsed.birthdays : [],
        submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
        deliveries: Array.isArray(parsed.deliveries) ? parsed.deliveries : [],
        logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      };
      return memoryFileStore;
    }
  } catch {
    // Fall back to empty store
  }
  memoryFileStore = createEmptyFileStore();
  return memoryFileStore;
}

function persistFileStore(): void {
  if (!memoryFileStore) return;
  try {
    if (!STORE_FILE.startsWith(DATA_DIR + path.sep)) return;
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    // Cap logs to last 1000 entries to keep disk compact
    if (memoryFileStore.logs.length > 1000) {
      memoryFileStore.logs = memoryFileStore.logs.slice(-1000);
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(memoryFileStore), 'utf8');
  } catch {
    // Ignore disk write failure on read-only filesystems
  }
}

// ---------- Row mappers ----------

function mapMysqlUser(r: RowDataPacket): UserRecord {
  return {
    id: Number(r.id),
    uid: String(r.uid),
    email: String(r.email),
    displayName: r.display_name ? String(r.display_name) : null,
    photoUrl: r.photo_url ? String(r.photo_url) : null,
    role: String(r.role || 'admin'),
    createdAt: new Date(Number(r.created_at)),
    updatedAt: new Date(Number(r.updated_at)),
  };
}

function mapMysqlGuild(r: RowDataPacket): GuildConfigRecord {
  return {
    id: Number(r.id),
    ownerUid: String(r.owner_uid),
    guildId: String(r.guild_id),
    guildName: String(r.guild_name),
    notificationChannelId: String(r.notification_channel_id),
    notificationChannelName: String(r.notification_channel_name),
    upcomingChannelId: r.upcoming_channel_id ? String(r.upcoming_channel_id) : null,
    upcomingChannelName: r.upcoming_channel_name ? String(r.upcoming_channel_name) : null,
    upcomingDaysBefore: Number(r.upcoming_days_before),
    dayOfHour: Number(r.day_of_hour),
    defaultTimezoneOffset: Number(r.default_timezone_offset),
    defaultTimezoneLabel: String(r.default_timezone_label),
    dayOfTemplate: String(r.day_of_template),
    upcomingTemplate: String(r.upcoming_template),
    mentionEveryone: Boolean(r.mention_everyone),
    isActive: Boolean(r.is_active),
    submissionSlug: r.submission_slug ? String(r.submission_slug) : null,
    submissionEnabled: Boolean(r.submission_enabled),
    requireApproval: Boolean(r.require_approval),
    createdAt: new Date(Number(r.created_at)),
    updatedAt: new Date(Number(r.updated_at)),
  };
}

function mapMysqlBirthday(r: RowDataPacket): BirthdayRecord {
  return {
    id: Number(r.id),
    guildConfigId: Number(r.guild_config_id),
    discordUserId: r.discord_user_id ? String(r.discord_user_id) : null,
    username: String(r.username),
    nickname: r.nickname ? String(r.nickname) : null,
    normalizedUsername: String(r.normalized_username),
    birthMonth: Number(r.birth_month),
    birthDay: Number(r.birth_day),
    birthYear: r.birth_year !== null && r.birth_year !== undefined ? Number(r.birth_year) : null,
    timezoneOffset: Number(r.timezone_offset),
    timezoneLabel: String(r.timezone_label),
    notes: r.notes ? String(r.notes) : null,
    source: String(r.source || 'dashboard'),
    lastNotifiedUpcomingYear:
      r.last_notified_upcoming_year !== null && r.last_notified_upcoming_year !== undefined
        ? Number(r.last_notified_upcoming_year)
        : null,
    lastNotifiedDayOfYear:
      r.last_notified_day_of_year !== null && r.last_notified_day_of_year !== undefined
        ? Number(r.last_notified_day_of_year)
        : null,
    createdAt: new Date(Number(r.created_at)),
    updatedAt: new Date(Number(r.updated_at)),
  };
}

function mapMysqlSubmission(r: RowDataPacket): BirthdaySubmissionRecord {
  return {
    id: Number(r.id),
    guildConfigId: Number(r.guild_config_id),
    discordUserId: r.discord_user_id ? String(r.discord_user_id) : null,
    username: String(r.username),
    nickname: r.nickname ? String(r.nickname) : null,
    normalizedUsername: String(r.normalized_username),
    birthMonth: Number(r.birth_month),
    birthDay: Number(r.birth_day),
    birthYear: r.birth_year !== null && r.birth_year !== undefined ? Number(r.birth_year) : null,
    timezoneOffset: Number(r.timezone_offset),
    timezoneLabel: String(r.timezone_label),
    notes: r.notes ? String(r.notes) : null,
    status: String(r.status || 'pending'),
    submittedAt: new Date(Number(r.submitted_at)),
    reviewedAt: r.reviewed_at ? new Date(Number(r.reviewed_at)) : null,
  };
}

function mapMysqlDelivery(r: RowDataPacket): NotificationDeliveryRecord {
  return {
    id: Number(r.id),
    guildConfigId: Number(r.guild_config_id),
    birthdayId: r.birthday_id !== null && r.birthday_id !== undefined ? Number(r.birthday_id) : null,
    username: String(r.username),
    notificationType: String(r.notification_type),
    channelId: String(r.channel_id),
    channelName: String(r.channel_name),
    messageContent: String(r.message_content),
    status: String(r.status),
    errorMessage: r.error_message ? String(r.error_message) : null,
    sentAt: new Date(Number(r.sent_at)),
  };
}

function mapMysqlLog(r: RowDataPacket): ServiceLogRecord {
  return {
    id: Number(r.id),
    ownerUid: r.owner_uid ? String(r.owner_uid) : null,
    level: String(r.level),
    service: String(r.service),
    action: String(r.action),
    message: String(r.message),
    metadata: r.metadata ? String(r.metadata) : null,
    durationMs: r.duration_ms !== null && r.duration_ms !== undefined ? Number(r.duration_ms) : null,
    createdAt: new Date(Number(r.created_at)),
  };
}

function toUserRecord(u: FileStoreData['users'][number]): UserRecord {
  return { ...u, createdAt: new Date(u.createdAt), updatedAt: new Date(u.updatedAt) };
}
function toGuildRecord(g: FileStoreData['guilds'][number]): GuildConfigRecord {
  return { ...g, createdAt: new Date(g.createdAt), updatedAt: new Date(g.updatedAt) };
}
function toBirthdayRecord(b: FileStoreData['birthdays'][number]): BirthdayRecord {
  return {
    ...b,
    nickname: b.nickname ?? null,
    createdAt: new Date(b.createdAt),
    updatedAt: new Date(b.updatedAt),
  };
}
function toSubmissionRecord(s: FileStoreData['submissions'][number]): BirthdaySubmissionRecord {
  return {
    ...s,
    nickname: s.nickname ?? null,
    submittedAt: new Date(s.submittedAt),
    reviewedAt: s.reviewedAt ? new Date(s.reviewedAt) : null,
  };
}
function toDeliveryRecord(d: FileStoreData['deliveries'][number]): NotificationDeliveryRecord {
  return { ...d, sentAt: new Date(d.sentAt) };
}
function toLogRecord(l: FileStoreData['logs'][number]): ServiceLogRecord {
  return { ...l, createdAt: new Date(l.createdAt) };
}

// ---------- Helpers ----------

export function generateSubmissionSlug(): string {
  return crypto.randomBytes(9).toString('base64url');
}

async function invalidateGuildCaches(ownerUid: string, guildConfigId?: number): Promise<void> {
  await cacheService.del(`cakeping:guilds:${ownerUid}`);
  if (guildConfigId !== undefined) {
    await cacheService.del(`cakeping:birthdays:${guildConfigId}`);
  }
}

export interface CreateGuildInput {
  ownerUid: string;
  guildId: string;
  guildName: string;
  notificationChannelId: string;
  notificationChannelName: string;
  upcomingChannelId?: string | null;
  upcomingChannelName?: string | null;
  upcomingDaysBefore?: number;
  dayOfHour?: number;
  defaultTimezoneOffset?: number;
  dayOfTemplate?: string;
  upcomingTemplate?: string;
  mentionEveryone?: boolean;
  isActive?: boolean;
}

export interface UpdateGuildInput {
  guildName?: string;
  notificationChannelId?: string;
  notificationChannelName?: string;
  upcomingChannelId?: string | null;
  upcomingChannelName?: string | null;
  upcomingDaysBefore?: number;
  dayOfHour?: number;
  defaultTimezoneOffset?: number;
  dayOfTemplate?: string;
  upcomingTemplate?: string;
  mentionEveryone?: boolean;
  isActive?: boolean;
  submissionEnabled?: boolean;
  requireApproval?: boolean;
}

export interface UpsertBirthdayInput {
  guildConfigId: number;
  username: string;
  nickname?: string | null;
  discordUserId?: string | null;
  birthMonth: number;
  birthDay: number;
  birthYear?: number | null;
  timezoneOffset: number;
  notes?: string | null;
  source?: string;
}

// ---------- Persist logger hook ----------

logger.registerPersistHandler(async (entry) => {
  const now = Date.now();
  const pool = await getReadyMysqlPool();
  if (pool) {
    await pool.execute(
      `INSERT INTO cakeping_service_logs
        (owner_uid, level, service, action, message, metadata, duration_ms, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entry.ownerUid,
        entry.level,
        entry.service,
        entry.action,
        entry.message,
        entry.metadata,
        entry.durationMs,
        now,
      ]
    );
    return;
  }
  const store = loadFileStore();
  store.logs.push({
    id: store.nextIds.logs++,
    ownerUid: entry.ownerUid,
    level: entry.level,
    service: entry.service,
    action: entry.action,
    message: entry.message,
    metadata: entry.metadata,
    durationMs: entry.durationMs,
    createdAt: now,
  });
  persistFileStore();
});

// ---------- Users ----------

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string | null,
  photoUrl?: string | null
): Promise<UserRecord> {
  const now = Date.now();
  const pool = await getReadyMysqlPool();
  if (pool) {
    await pool.execute(
      `INSERT INTO cakeping_users (uid, email, display_name, photo_url, role, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'admin', ?, ?)
       ON DUPLICATE KEY UPDATE
         email = VALUES(email),
         display_name = COALESCE(VALUES(display_name), display_name),
         photo_url = COALESCE(VALUES(photo_url), photo_url),
         updated_at = VALUES(updated_at)`,
      [uid, email, displayName ?? null, photoUrl ?? null, now, now]
    );
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_users WHERE uid = ? LIMIT 1`,
      [uid]
    );
    return mapMysqlUser(rows[0]);
  }

  const store = loadFileStore();
  let existing = store.users.find((u) => u.uid === uid);
  if (existing) {
    existing.email = email;
    if (displayName !== undefined && displayName !== null) existing.displayName = displayName;
    if (photoUrl !== undefined && photoUrl !== null) existing.photoUrl = photoUrl;
    existing.updatedAt = now;
  } else {
    existing = {
      id: store.nextIds.users++,
      uid,
      email,
      displayName: displayName ?? null,
      photoUrl: photoUrl ?? null,
      role: 'admin',
      createdAt: now,
      updatedAt: now,
    };
    store.users.push(existing);
  }
  persistFileStore();
  return toUserRecord(existing);
}

// ---------- Guilds ----------

export const AUTO_BOT_OWNER_UID = 'cakeping_auto_bot';

export async function getPrimaryAdminUid(): Promise<string> {
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT uid FROM cakeping_users ORDER BY created_at ASC LIMIT 1`
    );
    if (rows[0]?.uid) {
      return String(rows[0].uid);
    }
    return AUTO_BOT_OWNER_UID;
  }
  const store = loadFileStore();
  if (store.users.length > 0) {
    const earliest = [...store.users].sort((a, b) => a.createdAt - b.createdAt)[0];
    if (earliest?.uid) return earliest.uid;
  }
  return AUTO_BOT_OWNER_UID;
}

export async function claimAutoConnectedGuildsForOwner(ownerUid: string): Promise<number> {
  if (!ownerUid || ownerUid === AUTO_BOT_OWNER_UID) return 0;
  const now = Date.now();
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [autoRows] = await pool.query<RowDataPacket[]>(
      `SELECT id, guild_id FROM cakeping_guild_configs WHERE owner_uid = ?`,
      [AUTO_BOT_OWNER_UID]
    );
    if (autoRows.length === 0) return 0;
    const [ownedRows] = await pool.query<RowDataPacket[]>(
      `SELECT guild_id FROM cakeping_guild_configs WHERE owner_uid = ?`,
      [ownerUid]
    );
    const ownedIds = new Set(ownedRows.map((r) => String(r.guild_id)));
    let claimed = 0;
    for (const row of autoRows) {
      const gid = String(row.guild_id);
      if (ownedIds.has(gid)) continue;
      await pool.execute(
        `UPDATE cakeping_guild_configs SET owner_uid = ?, updated_at = ? WHERE id = ?`,
        [ownerUid, now, Number(row.id)]
      );
      claimed += 1;
    }
    if (claimed > 0) {
      await invalidateGuildCaches(AUTO_BOT_OWNER_UID);
      await invalidateGuildCaches(ownerUid);
    }
    return claimed;
  }

  const store = loadFileStore();
  const ownedIds = new Set(
    store.guilds.filter((g) => g.ownerUid === ownerUid).map((g) => g.guildId)
  );
  let claimed = 0;
  for (const g of store.guilds) {
    if (g.ownerUid === AUTO_BOT_OWNER_UID && !ownedIds.has(g.guildId)) {
      g.ownerUid = ownerUid;
      g.updatedAt = now;
      ownedIds.add(g.guildId);
      claimed += 1;
    }
  }
  if (claimed > 0) {
    persistFileStore();
    await invalidateGuildCaches(AUTO_BOT_OWNER_UID);
    await invalidateGuildCaches(ownerUid);
  }
  return claimed;
}

export async function ensureGuildRegistered(input: {
  guildId: string;
  guildName: string;
  notificationChannelId: string;
  notificationChannelName: string;
  ownerUid?: string;
}): Promise<{ guild: GuildConfigRecord; created: boolean }> {
  const existing = await findGuildByDiscordId(input.guildId.trim());
  if (existing) {
    if (
      existing.ownerUid === AUTO_BOT_OWNER_UID &&
      input.ownerUid &&
      input.ownerUid !== AUTO_BOT_OWNER_UID
    ) {
      await claimAutoConnectedGuildsForOwner(input.ownerUid);
      const refreshed = await findGuildByDiscordId(input.guildId.trim());
      return { guild: refreshed ?? existing, created: false };
    }
    return { guild: existing, created: false };
  }

  const resolvedOwnerUid = input.ownerUid || (await getPrimaryAdminUid());
  try {
    const created = await createGuildConfig({
      ownerUid: resolvedOwnerUid,
      guildId: input.guildId.trim(),
      guildName: input.guildName.trim().slice(0, 80) || 'Discord Server',
      notificationChannelId: input.notificationChannelId.trim(),
      notificationChannelName: input.notificationChannelName.trim().slice(0, 64) || '#birthdays',
      upcomingDaysBefore: 3,
      dayOfHour: 9,
      defaultTimezoneOffset: 0,
    });
    return { guild: created, created: true };
  } catch {
    // Handle concurrent auto-registration race cleanly
    const concurrent = await findGuildByDiscordId(input.guildId.trim());
    if (concurrent) {
      return { guild: concurrent, created: false };
    }
    throw new Error(`Unable to auto-register Discord server ${input.guildId}.`);
  }
}

export async function listGuildsForOwner(ownerUid: string): Promise<GuildConfigRecord[]> {
  return cacheService.getOrSet(`cakeping:guilds:${ownerUid}`, 60, async () => {
    const pool = await getReadyMysqlPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM cakeping_guild_configs WHERE owner_uid = ? ORDER BY created_at ASC`,
        [ownerUid]
      );
      return rows.map(mapMysqlGuild);
    }
    const store = loadFileStore();
    return store.guilds
      .filter((g) => g.ownerUid === ownerUid)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map(toGuildRecord);
  });
}

export async function getGuildForOwner(
  ownerUid: string,
  guildConfigId: number
): Promise<GuildConfigRecord | null> {
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_guild_configs WHERE id = ? AND owner_uid = ? LIMIT 1`,
      [guildConfigId, ownerUid]
    );
    return rows[0] ? mapMysqlGuild(rows[0]) : null;
  }
  const store = loadFileStore();
  const found = store.guilds.find((g) => g.id === guildConfigId && g.ownerUid === ownerUid);
  return found ? toGuildRecord(found) : null;
}

export async function findGuildByDiscordId(guildId: string): Promise<GuildConfigRecord | null> {
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_guild_configs WHERE guild_id = ? LIMIT 1`,
      [guildId]
    );
    return rows[0] ? mapMysqlGuild(rows[0]) : null;
  }
  const store = loadFileStore();
  const found = store.guilds.find((g) => g.guildId === guildId);
  return found ? toGuildRecord(found) : null;
}

export async function listActiveGuilds(): Promise<GuildConfigRecord[]> {
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_guild_configs WHERE is_active = 1`
    );
    return rows.map(mapMysqlGuild);
  }
  const store = loadFileStore();
  return store.guilds.filter((g) => g.isActive).map(toGuildRecord);
}

export async function createGuildConfig(input: CreateGuildInput): Promise<GuildConfigRecord> {
  const now = Date.now();
  const offset = input.defaultTimezoneOffset ?? 0;
  const tzLabel = formatTimezoneOffset(offset);
  const notifName = input.notificationChannelName.trim().startsWith('#')
    ? input.notificationChannelName.trim()
    : `#${input.notificationChannelName.trim()}`;
  const upNameRaw = input.upcomingChannelName?.trim() || null;
  const upName = upNameRaw ? (upNameRaw.startsWith('#') ? upNameRaw : `#${upNameRaw}`) : null;
  const dayOfTemplate =
    input.dayOfTemplate?.trim() ||
    'Happy Birthday, {mention}! Wishing you a fantastic year ahead!';
  const upcomingTemplate =
    input.upcomingTemplate?.trim() ||
    'Upcoming birthday alert: {username} celebrates in {days} day(s) on {date}.';
  const slug = generateSubmissionSlug();

  const pool = await getReadyMysqlPool();
  if (pool) {
    try {
      const [res] = await pool.execute<ResultSetHeader>(
        `INSERT INTO cakeping_guild_configs
          (owner_uid, guild_id, guild_name, notification_channel_id, notification_channel_name,
           upcoming_channel_id, upcoming_channel_name, upcoming_days_before, day_of_hour,
           default_timezone_offset, default_timezone_label, day_of_template, upcoming_template,
           mention_everyone, is_active, submission_slug, submission_enabled, require_approval,
           created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?)`,
        [
          input.ownerUid,
          input.guildId.trim(),
          input.guildName.trim(),
          input.notificationChannelId.trim(),
          notifName,
          input.upcomingChannelId?.trim() || null,
          upName,
          input.upcomingDaysBefore ?? 3,
          input.dayOfHour ?? 9,
          offset,
          tzLabel,
          dayOfTemplate,
          upcomingTemplate,
          input.mentionEveryone ? 1 : 0,
          input.isActive === false ? 0 : 1,
          slug,
          now,
          now,
        ]
      );
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM cakeping_guild_configs WHERE id = ? LIMIT 1`,
        [res.insertId]
      );
      const created = mapMysqlGuild(rows[0]);
      await invalidateGuildCaches(input.ownerUid, created.id);
      return created;
    } catch (error) {
      throw new Error(
        'Unable to create Discord server configuration. Check if this Server ID already exists.',
        { cause: error }
      );
    }
  }

  const store = loadFileStore();
  if (store.guilds.some((g) => g.ownerUid === input.ownerUid && g.guildId === input.guildId.trim())) {
    throw new Error(
      'Unable to create Discord server configuration. Check if this Server ID already exists.'
    );
  }
  const createdObj = {
    id: store.nextIds.guilds++,
    ownerUid: input.ownerUid,
    guildId: input.guildId.trim(),
    guildName: input.guildName.trim(),
    notificationChannelId: input.notificationChannelId.trim(),
    notificationChannelName: notifName,
    upcomingChannelId: input.upcomingChannelId?.trim() || null,
    upcomingChannelName: upName,
    upcomingDaysBefore: input.upcomingDaysBefore ?? 3,
    dayOfHour: input.dayOfHour ?? 9,
    defaultTimezoneOffset: offset,
    defaultTimezoneLabel: tzLabel,
    dayOfTemplate,
    upcomingTemplate,
    mentionEveryone: input.mentionEveryone ?? false,
    isActive: input.isActive ?? true,
    submissionSlug: slug,
    submissionEnabled: true,
    requireApproval: false,
    createdAt: now,
    updatedAt: now,
  };
  store.guilds.push(createdObj);
  persistFileStore();
  await invalidateGuildCaches(input.ownerUid, createdObj.id);
  return toGuildRecord(createdObj);
}

export async function updateGuildConfig(
  ownerUid: string,
  guildConfigId: number,
  input: UpdateGuildInput
): Promise<GuildConfigRecord | null> {
  const now = Date.now();
  const pool = await getReadyMysqlPool();
  if (pool) {
    const sets: string[] = ['updated_at = ?'];
    const params: Array<string | number | boolean | null> = [now];
    if (input.guildName !== undefined) {
      sets.push('guild_name = ?');
      params.push(input.guildName.trim());
    }
    if (input.notificationChannelId !== undefined) {
      sets.push('notification_channel_id = ?');
      params.push(input.notificationChannelId.trim());
    }
    if (input.notificationChannelName !== undefined) {
      const name = input.notificationChannelName.trim();
      sets.push('notification_channel_name = ?');
      params.push(name.startsWith('#') ? name : `#${name}`);
    }
    if (input.upcomingChannelId !== undefined) {
      sets.push('upcoming_channel_id = ?');
      params.push(input.upcomingChannelId ? input.upcomingChannelId.trim() : null);
    }
    if (input.upcomingChannelName !== undefined) {
      const name = input.upcomingChannelName?.trim();
      sets.push('upcoming_channel_name = ?');
      params.push(name ? (name.startsWith('#') ? name : `#${name}`) : null);
    }
    if (input.upcomingDaysBefore !== undefined) {
      sets.push('upcoming_days_before = ?');
      params.push(input.upcomingDaysBefore);
    }
    if (input.dayOfHour !== undefined) {
      sets.push('day_of_hour = ?');
      params.push(input.dayOfHour);
    }
    if (input.defaultTimezoneOffset !== undefined) {
      sets.push('default_timezone_offset = ?', 'default_timezone_label = ?');
      params.push(input.defaultTimezoneOffset, formatTimezoneOffset(input.defaultTimezoneOffset));
    }
    if (input.dayOfTemplate !== undefined) {
      sets.push('day_of_template = ?');
      params.push(input.dayOfTemplate.trim());
    }
    if (input.upcomingTemplate !== undefined) {
      sets.push('upcoming_template = ?');
      params.push(input.upcomingTemplate.trim());
    }
    if (input.mentionEveryone !== undefined) {
      sets.push('mention_everyone = ?');
      params.push(input.mentionEveryone ? 1 : 0);
    }
    if (input.isActive !== undefined) {
      sets.push('is_active = ?');
      params.push(input.isActive ? 1 : 0);
    }
    if (input.submissionEnabled !== undefined) {
      sets.push('submission_enabled = ?');
      params.push(input.submissionEnabled ? 1 : 0);
    }
    if (input.requireApproval !== undefined) {
      sets.push('require_approval = ?');
      params.push(input.requireApproval ? 1 : 0);
    }
    params.push(guildConfigId, ownerUid);
    await pool.execute(
      `UPDATE cakeping_guild_configs SET ${sets.join(', ')} WHERE id = ? AND owner_uid = ?`,
      params
    );
    const updated = await getGuildForOwner(ownerUid, guildConfigId);
    if (updated) await invalidateGuildCaches(ownerUid, guildConfigId);
    return updated;
  }

  const store = loadFileStore();
  const g = store.guilds.find((x) => x.id === guildConfigId && x.ownerUid === ownerUid);
  if (!g) return null;
  g.updatedAt = now;
  if (input.guildName !== undefined) g.guildName = input.guildName.trim();
  if (input.notificationChannelId !== undefined) g.notificationChannelId = input.notificationChannelId.trim();
  if (input.notificationChannelName !== undefined) {
    const name = input.notificationChannelName.trim();
    g.notificationChannelName = name.startsWith('#') ? name : `#${name}`;
  }
  if (input.upcomingChannelId !== undefined) {
    g.upcomingChannelId = input.upcomingChannelId ? input.upcomingChannelId.trim() : null;
  }
  if (input.upcomingChannelName !== undefined) {
    const name = input.upcomingChannelName?.trim();
    g.upcomingChannelName = name ? (name.startsWith('#') ? name : `#${name}`) : null;
  }
  if (input.upcomingDaysBefore !== undefined) g.upcomingDaysBefore = input.upcomingDaysBefore;
  if (input.dayOfHour !== undefined) g.dayOfHour = input.dayOfHour;
  if (input.defaultTimezoneOffset !== undefined) {
    g.defaultTimezoneOffset = input.defaultTimezoneOffset;
    g.defaultTimezoneLabel = formatTimezoneOffset(input.defaultTimezoneOffset);
  }
  if (input.dayOfTemplate !== undefined) g.dayOfTemplate = input.dayOfTemplate.trim();
  if (input.upcomingTemplate !== undefined) g.upcomingTemplate = input.upcomingTemplate.trim();
  if (input.mentionEveryone !== undefined) g.mentionEveryone = input.mentionEveryone;
  if (input.isActive !== undefined) g.isActive = input.isActive;
  if (input.submissionEnabled !== undefined) g.submissionEnabled = input.submissionEnabled;
  if (input.requireApproval !== undefined) g.requireApproval = input.requireApproval;
  persistFileStore();
  await invalidateGuildCaches(ownerUid, guildConfigId);
  return toGuildRecord(g);
}

export async function deleteGuildConfig(ownerUid: string, guildConfigId: number): Promise<boolean> {
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [res] = await pool.execute<ResultSetHeader>(
      `DELETE FROM cakeping_guild_configs WHERE id = ? AND owner_uid = ?`,
      [guildConfigId, ownerUid]
    );
    if (res.affectedRows > 0) {
      await invalidateGuildCaches(ownerUid, guildConfigId);
      return true;
    }
    return false;
  }

  const store = loadFileStore();
  const idx = store.guilds.findIndex((g) => g.id === guildConfigId && g.ownerUid === ownerUid);
  if (idx === -1) return false;
  store.guilds.splice(idx, 1);
  store.birthdays = store.birthdays.filter((b) => b.guildConfigId !== guildConfigId);
  store.submissions = store.submissions.filter((s) => s.guildConfigId !== guildConfigId);
  store.deliveries = store.deliveries.filter((d) => d.guildConfigId !== guildConfigId);
  persistFileStore();
  await invalidateGuildCaches(ownerUid, guildConfigId);
  return true;
}

export async function ensureStarterGuildForOwner(ownerUid: string): Promise<GuildConfigRecord[]> {
  const existing = await listGuildsForOwner(ownerUid);
  if (existing.length > 0) {
    return existing;
  }

  const starterGuild = await createGuildConfig({
    ownerUid,
    guildId: '120488291047281920',
    guildName: 'Community HQ',
    notificationChannelId: '120488291047281924',
    notificationChannelName: '#birthdays',
    upcomingDaysBefore: 3,
    dayOfHour: 9,
    defaultTimezoneOffset: -480,
  });

  const now = new Date();
  const addDays = (d: number) => {
    const dt = new Date(now.getTime() + d * 24 * 60 * 60 * 1000);
    return { month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
  };
  const today = addDays(0);
  const inTwoDays = addDays(2);
  const inFiveDays = addDays(5);
  const inTwelveDays = addDays(12);
  const inTwentyNineDays = addDays(29);

  const starterEntries: UpsertBirthdayInput[] = [
    {
      guildConfigId: starterGuild.id,
      username: 'maya_chen',
      nickname: 'Maya',
      discordUserId: '892341098234109821',
      birthMonth: today.month,
      birthDay: today.day,
      birthYear: 1996,
      timezoneOffset: -480,
      notes: 'Core moderator · Design channel',
      source: 'bulk_import',
    },
    {
      guildConfigId: starterGuild.id,
      username: 'devon_brooks',
      nickname: 'Dev',
      discordUserId: '892341098234109822',
      birthMonth: inTwoDays.month,
      birthDay: inTwoDays.day,
      birthYear: 1994,
      timezoneOffset: -300,
      notes: 'Weekend event organizer',
      source: 'slash_command',
    },
    {
      guildConfigId: starterGuild.id,
      username: 'priya_nair',
      nickname: 'Priya',
      discordUserId: '892341098234109823',
      birthMonth: inFiveDays.month,
      birthDay: inFiveDays.day,
      birthYear: 1998,
      timezoneOffset: 330,
      notes: 'APAC community lead',
      source: 'bulk_import',
    },
    {
      guildConfigId: starterGuild.id,
      username: 'lukas_weber',
      nickname: 'Lukas',
      discordUserId: '892341098234109824',
      birthMonth: inTwelveDays.month,
      birthDay: inTwelveDays.day,
      birthYear: 1991,
      timezoneOffset: 60,
      notes: 'EU timezone host',
      source: 'dashboard',
    },
    {
      guildConfigId: starterGuild.id,
      username: 'kenji_sato',
      nickname: 'Kenji',
      discordUserId: '892341098234109825',
      birthMonth: inTwentyNineDays.month,
      birthDay: inTwentyNineDays.day,
      birthYear: null,
      timezoneOffset: 540,
      notes: 'Prefers year hidden',
      source: 'slash_command',
    },
  ];

  for (const entry of starterEntries) {
    await upsertBirthday(ownerUid, entry);
  }

  return listGuildsForOwner(ownerUid);
}

// ---------- Birthdays ----------

export async function listBirthdaysForGuild(guildConfigId: number): Promise<BirthdayRecord[]> {
  return cacheService.getOrSet(`cakeping:birthdays:${guildConfigId}`, 60, async () => {
    const pool = await getReadyMysqlPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM cakeping_birthdays WHERE guild_config_id = ? ORDER BY birth_month ASC, birth_day ASC, username ASC`,
        [guildConfigId]
      );
      return rows.map(mapMysqlBirthday);
    }
    const store = loadFileStore();
    return store.birthdays
      .filter((b) => b.guildConfigId === guildConfigId)
      .sort(
        (a, b) =>
          a.birthMonth - b.birthMonth ||
          a.birthDay - b.birthDay ||
          a.username.localeCompare(b.username)
      )
      .map(toBirthdayRecord);
  });
}

export async function upsertBirthday(
  ownerUid: string,
  input: UpsertBirthdayInput
): Promise<BirthdayRecord> {
  const now = Date.now();
  const cleaned = cleanUsername(input.username);
  const cleanedNickname = input.nickname?.trim().slice(0, 120) || null;
  const normalized = normalizeUsername(cleaned);
  const tzLabel = formatTimezoneOffset(input.timezoneOffset);

  const pool = await getReadyMysqlPool();
  if (pool) {
    await pool.execute(
      `INSERT INTO cakeping_birthdays
        (guild_config_id, discord_user_id, username, nickname, normalized_username, birth_month, birth_day,
         birth_year, timezone_offset, timezone_label, notes, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         username = VALUES(username),
         nickname = COALESCE(VALUES(nickname), nickname),
         discord_user_id = COALESCE(VALUES(discord_user_id), discord_user_id),
         birth_month = VALUES(birth_month),
         birth_day = VALUES(birth_day),
         birth_year = VALUES(birth_year),
         timezone_offset = VALUES(timezone_offset),
         timezone_label = VALUES(timezone_label),
         notes = VALUES(notes),
         source = VALUES(source),
         updated_at = VALUES(updated_at)`,
      [
        input.guildConfigId,
        input.discordUserId?.trim() || null,
        cleaned,
        cleanedNickname,
        normalized,
        input.birthMonth,
        input.birthDay,
        input.birthYear ?? null,
        input.timezoneOffset,
        tzLabel,
        input.notes?.trim() || null,
        input.source ?? 'dashboard',
        now,
        now,
      ]
    );
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_birthdays WHERE guild_config_id = ? AND normalized_username = ? LIMIT 1`,
      [input.guildConfigId, normalized]
    );
    await invalidateGuildCaches(ownerUid, input.guildConfigId);
    return mapMysqlBirthday(rows[0]);
  }

  const store = loadFileStore();
  let existing = store.birthdays.find(
    (b) => b.guildConfigId === input.guildConfigId && b.normalizedUsername === normalized
  );
  if (existing) {
    existing.username = cleaned;
    if (cleanedNickname !== null) {
      existing.nickname = cleanedNickname;
    }
    if (input.discordUserId !== undefined) {
      existing.discordUserId = input.discordUserId?.trim() || null;
    }
    existing.birthMonth = input.birthMonth;
    existing.birthDay = input.birthDay;
    existing.birthYear = input.birthYear ?? null;
    existing.timezoneOffset = input.timezoneOffset;
    existing.timezoneLabel = tzLabel;
    existing.notes = input.notes?.trim() || null;
    existing.source = input.source ?? existing.source;
    existing.updatedAt = now;
  } else {
    existing = {
      id: store.nextIds.birthdays++,
      guildConfigId: input.guildConfigId,
      discordUserId: input.discordUserId?.trim() || null,
      username: cleaned,
      nickname: cleanedNickname,
      normalizedUsername: normalized,
      birthMonth: input.birthMonth,
      birthDay: input.birthDay,
      birthYear: input.birthYear ?? null,
      timezoneOffset: input.timezoneOffset,
      timezoneLabel: tzLabel,
      notes: input.notes?.trim() || null,
      source: input.source ?? 'dashboard',
      lastNotifiedUpcomingYear: null,
      lastNotifiedDayOfYear: null,
      createdAt: now,
      updatedAt: now,
    };
    store.birthdays.push(existing);
  }
  persistFileStore();
  await invalidateGuildCaches(ownerUid, input.guildConfigId);
  return toBirthdayRecord(existing);
}

export async function updateBirthdayById(
  ownerUid: string,
  guildConfigId: number,
  birthdayId: number,
  input: {
    username: string;
    nickname?: string | null;
    discordUserId?: string | null;
    birthMonth: number;
    birthDay: number;
    birthYear?: number | null;
    timezoneOffset: number;
    notes?: string | null;
  }
): Promise<BirthdayRecord | null> {
  const now = Date.now();
  const cleaned = cleanUsername(input.username);
  const cleanedNickname = input.nickname?.trim().slice(0, 120) || null;
  const normalized = normalizeUsername(cleaned);
  const tzLabel = formatTimezoneOffset(input.timezoneOffset);

  const pool = await getReadyMysqlPool();
  if (pool) {
    const [res] = await pool.execute<ResultSetHeader>(
      `UPDATE cakeping_birthdays
       SET username = ?, nickname = ?, normalized_username = ?, discord_user_id = ?,
           birth_month = ?, birth_day = ?, birth_year = ?,
           timezone_offset = ?, timezone_label = ?, notes = ?, updated_at = ?
       WHERE id = ? AND guild_config_id = ?`,
      [
        cleaned,
        cleanedNickname,
        normalized,
        input.discordUserId?.trim() || null,
        input.birthMonth,
        input.birthDay,
        input.birthYear ?? null,
        input.timezoneOffset,
        tzLabel,
        input.notes?.trim() || null,
        now,
        birthdayId,
        guildConfigId,
      ]
    );
    if (res.affectedRows === 0) return null;
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_birthdays WHERE id = ? LIMIT 1`,
      [birthdayId]
    );
    await invalidateGuildCaches(ownerUid, guildConfigId);
    return rows[0] ? mapMysqlBirthday(rows[0]) : null;
  }

  const store = loadFileStore();
  const b = store.birthdays.find((x) => x.id === birthdayId && x.guildConfigId === guildConfigId);
  if (!b) return null;
  b.username = cleaned;
  b.nickname = cleanedNickname;
  b.normalizedUsername = normalized;
  b.discordUserId = input.discordUserId?.trim() || null;
  b.birthMonth = input.birthMonth;
  b.birthDay = input.birthDay;
  b.birthYear = input.birthYear ?? null;
  b.timezoneOffset = input.timezoneOffset;
  b.timezoneLabel = tzLabel;
  b.notes = input.notes?.trim() || null;
  b.updatedAt = now;
  persistFileStore();
  await invalidateGuildCaches(ownerUid, guildConfigId);
  return toBirthdayRecord(b);
}

export async function backfillBirthdayNickname(
  ownerUid: string,
  guildConfigId: number,
  birthdayId: number,
  nickname: string
): Promise<void> {
  const cleanedNickname = nickname.trim().slice(0, 120);
  if (!cleanedNickname) return;
  const now = Date.now();
  const pool = await getReadyMysqlPool();
  if (pool) {
    await pool.execute(
      `UPDATE cakeping_birthdays
       SET nickname = ?, updated_at = ?
       WHERE id = ? AND guild_config_id = ? AND (nickname IS NULL OR nickname = '')`,
      [cleanedNickname, now, birthdayId, guildConfigId]
    );
    await invalidateGuildCaches(ownerUid, guildConfigId);
    return;
  }
  const store = loadFileStore();
  const b = store.birthdays.find((x) => x.id === birthdayId && x.guildConfigId === guildConfigId);
  if (b && !b.nickname) {
    b.nickname = cleanedNickname;
    b.updatedAt = now;
    persistFileStore();
    await invalidateGuildCaches(ownerUid, guildConfigId);
  }
}

export async function deleteBirthdayById(
  ownerUid: string,
  guildConfigId: number,
  birthdayId: number
): Promise<boolean> {
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [res] = await pool.execute<ResultSetHeader>(
      `DELETE FROM cakeping_birthdays WHERE id = ? AND guild_config_id = ?`,
      [birthdayId, guildConfigId]
    );
    if (res.affectedRows > 0) {
      await invalidateGuildCaches(ownerUid, guildConfigId);
      return true;
    }
    return false;
  }

  const store = loadFileStore();
  const idx = store.birthdays.findIndex(
    (b) => b.id === birthdayId && b.guildConfigId === guildConfigId
  );
  if (idx === -1) return false;
  store.birthdays.splice(idx, 1);
  persistFileStore();
  await invalidateGuildCaches(ownerUid, guildConfigId);
  return true;
}

export async function deleteBirthdayByUsername(
  ownerUid: string,
  guildConfigId: number,
  username: string
): Promise<boolean> {
  const normalized = normalizeUsername(cleanUsername(username));
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [res] = await pool.execute<ResultSetHeader>(
      `DELETE FROM cakeping_birthdays WHERE guild_config_id = ? AND normalized_username = ?`,
      [guildConfigId, normalized]
    );
    if (res.affectedRows > 0) {
      await invalidateGuildCaches(ownerUid, guildConfigId);
      return true;
    }
    return false;
  }

  const store = loadFileStore();
  const idx = store.birthdays.findIndex(
    (b) => b.guildConfigId === guildConfigId && b.normalizedUsername === normalized
  );
  if (idx === -1) return false;
  store.birthdays.splice(idx, 1);
  persistFileStore();
  await invalidateGuildCaches(ownerUid, guildConfigId);
  return true;
}

export async function bulkCollateBirthdays(
  ownerUid: string,
  guildConfigId: number,
  rows: CollatedRow[],
  strategy: 'overwrite' | 'skip' = 'overwrite',
  source = 'bulk_import'
): Promise<{ inserted: number; updated: number; skipped: number }> {
  const existing = await listBirthdaysForGuild(guildConfigId);
  const existingSet = new Set(existing.map((b) => b.normalizedUsername));
  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  for (const row of rows) {
    if (row.status === 'duplicate_in_batch') {
      skipped += 1;
      continue;
    }
    const alreadyExists = existingSet.has(row.normalizedUsername);
    if (alreadyExists && strategy === 'skip') {
      skipped += 1;
      continue;
    }
    await upsertBirthday(ownerUid, {
      guildConfigId,
      username: row.username,
      nickname: row.nickname ?? null,
      discordUserId: row.discordUserId ?? null,
      birthMonth: row.birthMonth,
      birthDay: row.birthDay,
      birthYear: row.birthYear ?? null,
      timezoneOffset: row.timezoneOffset,
      notes: row.notes ?? null,
      source,
    });
    if (alreadyExists) {
      updated += 1;
    } else {
      inserted += 1;
      existingSet.add(row.normalizedUsername);
    }
  }

  return { inserted, updated, skipped };
}

export async function markBirthdayNotified(
  ownerUid: string,
  guildConfigId: number,
  birthdayId: number,
  notificationType: 'upcoming' | 'day_of',
  localYear: number
): Promise<void> {
  const now = Date.now();
  const pool = await getReadyMysqlPool();
  if (pool) {
    const col =
      notificationType === 'day_of' ? 'last_notified_day_of_year' : 'last_notified_upcoming_year';
    await pool.execute(
      `UPDATE cakeping_birthdays SET ${col} = ?, updated_at = ? WHERE id = ? AND guild_config_id = ?`,
      [localYear, now, birthdayId, guildConfigId]
    );
    await invalidateGuildCaches(ownerUid, guildConfigId);
    return;
  }

  const store = loadFileStore();
  const b = store.birthdays.find((x) => x.id === birthdayId && x.guildConfigId === guildConfigId);
  if (b) {
    if (notificationType === 'day_of') b.lastNotifiedDayOfYear = localYear;
    else b.lastNotifiedUpcomingYear = localYear;
    b.updatedAt = now;
    persistFileStore();
    await invalidateGuildCaches(ownerUid, guildConfigId);
  }
}

// ---------- Notification Deliveries ----------

export async function recordNotificationDelivery(input: {
  guildConfigId: number;
  birthdayId?: number | null;
  username: string;
  notificationType: 'upcoming' | 'day_of';
  channelId: string;
  channelName: string;
  messageContent: string;
  status: 'sent' | 'simulated' | 'failed';
  errorMessage?: string | null;
}): Promise<NotificationDeliveryRecord> {
  const now = Date.now();
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [res] = await pool.execute<ResultSetHeader>(
      `INSERT INTO cakeping_notification_deliveries
        (guild_config_id, birthday_id, username, notification_type, channel_id, channel_name,
         message_content, status, error_message, sent_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.guildConfigId,
        input.birthdayId ?? null,
        input.username,
        input.notificationType,
        input.channelId,
        input.channelName,
        input.messageContent,
        input.status,
        input.errorMessage ?? null,
        now,
      ]
    );
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_notification_deliveries WHERE id = ? LIMIT 1`,
      [res.insertId]
    );
    return mapMysqlDelivery(rows[0]);
  }

  const store = loadFileStore();
  const rec = {
    id: store.nextIds.deliveries++,
    guildConfigId: input.guildConfigId,
    birthdayId: input.birthdayId ?? null,
    username: input.username,
    notificationType: input.notificationType,
    channelId: input.channelId,
    channelName: input.channelName,
    messageContent: input.messageContent,
    status: input.status,
    errorMessage: input.errorMessage ?? null,
    sentAt: now,
  };
  store.deliveries.push(rec);
  persistFileStore();
  return toDeliveryRecord(rec);
}

export async function listDeliveriesForGuild(
  guildConfigId: number,
  limit = 50
): Promise<NotificationDeliveryRecord[]> {
  const safeLimit = Math.min(200, Math.max(1, Math.floor(limit)));
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_notification_deliveries
       WHERE guild_config_id = ?
       ORDER BY sent_at DESC
       LIMIT ?`,
      [guildConfigId, safeLimit]
    );
    return rows.map(mapMysqlDelivery);
  }

  const store = loadFileStore();
  return store.deliveries
    .filter((d) => d.guildConfigId === guildConfigId)
    .sort((a, b) => b.sentAt - a.sentAt)
    .slice(0, safeLimit)
    .map(toDeliveryRecord);
}

// ---------- Service Logs ----------

export async function listServiceLogsForOwner(
  ownerUid: string,
  filters: {
    level?: string;
    service?: string;
    search?: string;
    limit?: number;
  } = {}
): Promise<ServiceLogRecord[]> {
  const safeLimit = Math.min(200, Math.max(1, Math.floor(filters.limit ?? 100)));
  const pool = await getReadyMysqlPool();
  if (pool) {
    const where: string[] = [`(owner_uid = ? OR service = 'scheduler')`];
    const params: Array<string | number | boolean | null> = [ownerUid];
    if (filters.level && ['info', 'warn', 'error'].includes(filters.level)) {
      where.push('level = ?');
      params.push(filters.level);
    }
    if (filters.service && filters.service !== 'all') {
      where.push('service = ?');
      params.push(filters.service);
    }
    if (filters.search && filters.search.trim().length > 0) {
      const pattern = `%${filters.search.trim().toLowerCase()}%`;
      where.push('(LOWER(message) LIKE ? OR LOWER(action) LIKE ?)');
      params.push(pattern, pattern);
    }
    params.push(safeLimit);
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_service_logs
       WHERE ${where.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT ?`,
      params
    );
    return rows.map(mapMysqlLog);
  }

  const store = loadFileStore();
  const q = filters.search?.trim().toLowerCase() || '';
  return store.logs
    .filter((l) => {
      if (l.ownerUid !== ownerUid && l.service !== 'scheduler') return false;
      if (filters.level && ['info', 'warn', 'error'].includes(filters.level) && l.level !== filters.level) {
        return false;
      }
      if (filters.service && filters.service !== 'all' && l.service !== filters.service) {
        return false;
      }
      if (q && !l.message.toLowerCase().includes(q) && !l.action.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, safeLimit)
    .map(toLogRecord);
}

// ---------- Submissions & Shareable Intake Link ----------

export async function rotateGuildSubmissionSlug(
  ownerUid: string,
  guildConfigId: number
): Promise<GuildConfigRecord | null> {
  const newSlug = generateSubmissionSlug();
  const now = Date.now();
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [res] = await pool.execute<ResultSetHeader>(
      `UPDATE cakeping_guild_configs SET submission_slug = ?, updated_at = ? WHERE id = ? AND owner_uid = ?`,
      [newSlug, now, guildConfigId, ownerUid]
    );
    if (res.affectedRows === 0) return null;
    await invalidateGuildCaches(ownerUid, guildConfigId);
    return getGuildForOwner(ownerUid, guildConfigId);
  }

  const store = loadFileStore();
  const g = store.guilds.find((x) => x.id === guildConfigId && x.ownerUid === ownerUid);
  if (!g) return null;
  g.submissionSlug = newSlug;
  g.updatedAt = now;
  persistFileStore();
  await invalidateGuildCaches(ownerUid, guildConfigId);
  return toGuildRecord(g);
}

export async function findGuildBySubmissionSlug(slug: string): Promise<GuildConfigRecord | null> {
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_guild_configs WHERE submission_slug = ? AND submission_enabled = 1 LIMIT 1`,
      [slug]
    );
    return rows[0] ? mapMysqlGuild(rows[0]) : null;
  }

  const store = loadFileStore();
  const g = store.guilds.find((x) => x.submissionSlug === slug && x.submissionEnabled);
  return g ? toGuildRecord(g) : null;
}

export async function createBirthdaySubmission(input: {
  guildConfigId: number;
  username: string;
  nickname?: string | null;
  discordUserId?: string | null;
  birthMonth: number;
  birthDay: number;
  birthYear?: number | null;
  timezoneOffset: number;
  notes?: string | null;
}): Promise<BirthdaySubmissionRecord> {
  const now = Date.now();
  const cleaned = cleanUsername(input.username);
  const cleanedNickname = input.nickname?.trim().slice(0, 120) || null;
  const normalized = normalizeUsername(cleaned);
  const tzLabel = formatTimezoneOffset(input.timezoneOffset);

  const pool = await getReadyMysqlPool();
  if (pool) {
    const [res] = await pool.execute<ResultSetHeader>(
      `INSERT INTO cakeping_birthday_submissions
        (guild_config_id, discord_user_id, username, nickname, normalized_username, birth_month, birth_day,
         birth_year, timezone_offset, timezone_label, notes, status, submitted_at, reviewed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, NULL)`,
      [
        input.guildConfigId,
        input.discordUserId?.trim() || null,
        cleaned,
        cleanedNickname,
        normalized,
        input.birthMonth,
        input.birthDay,
        input.birthYear ?? null,
        input.timezoneOffset,
        tzLabel,
        input.notes?.trim() || null,
        now,
      ]
    );
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_birthday_submissions WHERE id = ? LIMIT 1`,
      [res.insertId]
    );
    return mapMysqlSubmission(rows[0]);
  }

  const store = loadFileStore();
  const sub = {
    id: store.nextIds.submissions++,
    guildConfigId: input.guildConfigId,
    discordUserId: input.discordUserId?.trim() || null,
    username: cleaned,
    nickname: cleanedNickname,
    normalizedUsername: normalized,
    birthMonth: input.birthMonth,
    birthDay: input.birthDay,
    birthYear: input.birthYear ?? null,
    timezoneOffset: input.timezoneOffset,
    timezoneLabel: tzLabel,
    notes: input.notes?.trim() || null,
    status: 'pending',
    submittedAt: now,
    reviewedAt: null,
  };
  store.submissions.push(sub);
  persistFileStore();
  return toSubmissionRecord(sub);
}

export async function listSubmissionsForGuild(
  guildConfigId: number,
  status?: 'pending' | 'approved' | 'rejected'
): Promise<BirthdaySubmissionRecord[]> {
  const pool = await getReadyMysqlPool();
  if (pool) {
    const [rows] = status
      ? await pool.query<RowDataPacket[]>(
          `SELECT * FROM cakeping_birthday_submissions WHERE guild_config_id = ? AND status = ? ORDER BY submitted_at DESC LIMIT 100`,
          [guildConfigId, status]
        )
      : await pool.query<RowDataPacket[]>(
          `SELECT * FROM cakeping_birthday_submissions WHERE guild_config_id = ? ORDER BY submitted_at DESC LIMIT 100`,
          [guildConfigId]
        );
    return rows.map(mapMysqlSubmission);
  }

  const store = loadFileStore();
  return store.submissions
    .filter((s) => s.guildConfigId === guildConfigId && (!status || s.status === status))
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .slice(0, 100)
    .map(toSubmissionRecord);
}

export async function reviewBirthdaySubmission(
  ownerUid: string,
  guildConfigId: number,
  submissionId: number,
  decision: 'approve' | 'reject'
): Promise<{ submission: BirthdaySubmissionRecord; birthday?: BirthdayRecord } | null> {
  const now = Date.now();
  const nextStatus = decision === 'approve' ? 'approved' : 'rejected';
  const pool = await getReadyMysqlPool();

  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_birthday_submissions WHERE id = ? AND guild_config_id = ? LIMIT 1`,
      [submissionId, guildConfigId]
    );
    if (!rows[0]) return null;
    const submission = mapMysqlSubmission(rows[0]);
    let birthday: BirthdayRecord | undefined;
    if (decision === 'approve') {
      birthday = await upsertBirthday(ownerUid, {
        guildConfigId,
        username: submission.username,
        nickname: submission.nickname,
        discordUserId: submission.discordUserId,
        birthMonth: submission.birthMonth,
        birthDay: submission.birthDay,
        birthYear: submission.birthYear,
        timezoneOffset: submission.timezoneOffset,
        notes: submission.notes,
        source: 'web_form',
      });
    }
    await pool.execute(
      `UPDATE cakeping_birthday_submissions SET status = ?, reviewed_at = ? WHERE id = ?`,
      [nextStatus, now, submissionId]
    );
    const [updatedRows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM cakeping_birthday_submissions WHERE id = ? LIMIT 1`,
      [submissionId]
    );
    return { submission: mapMysqlSubmission(updatedRows[0]), birthday };
  }

  const store = loadFileStore();
  const sub = store.submissions.find(
    (s) => s.id === submissionId && s.guildConfigId === guildConfigId
  );
  if (!sub) return null;
  let birthday: BirthdayRecord | undefined;
  if (decision === 'approve') {
    birthday = await upsertBirthday(ownerUid, {
      guildConfigId,
      username: sub.username,
      nickname: sub.nickname ?? null,
      discordUserId: sub.discordUserId,
      birthMonth: sub.birthMonth,
      birthDay: sub.birthDay,
      birthYear: sub.birthYear,
      timezoneOffset: sub.timezoneOffset,
      notes: sub.notes,
      source: 'web_form',
    });
  }
  sub.status = nextStatus;
  sub.reviewedAt = now;
  persistFileStore();
  return { submission: toSubmissionRecord(sub), birthday };
}
