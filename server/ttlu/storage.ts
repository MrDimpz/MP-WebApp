import type { Pool, RowDataPacket } from 'mysql2/promise';
import { getMysqlPool, initMysqlDatabase, isMysqlConfigured } from '../mysql-db.ts';
import { sanitizePublicConfig, type TtluRuntimeConfig } from './config.ts';

const TTLU_SETTINGS_KEY = 'default';

let tableVerified = false;

async function getReadyTtluMysqlPool(): Promise<Pool | null> {
  if (!isMysqlConfigured()) return null;
  let pool = getMysqlPool();
  if (!pool) {
    const ok = await initMysqlDatabase();
    if (!ok) return null;
    pool = getMysqlPool();
  }
  if (!pool) return null;

  if (!tableVerified) {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS ttlu_settings (
        setting_key VARCHAR(64) NOT NULL,
        config_json LONGTEXT NOT NULL,
        updated_at BIGINT NOT NULL,
        PRIMARY KEY (setting_key),
        KEY idx_ttlu_settings_updated (updated_at)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    tableVerified = true;
  }

  return pool;
}

interface TtluSettingsRow extends RowDataPacket {
  config_json: string;
  updated_at: number;
}

export interface TtluMysqlLoadResult {
  source: 'mysql' | 'unavailable';
  patch: Record<string, unknown> | null;
  updatedAt: number | null;
}

export async function loadTtluConfigFromMysql(): Promise<TtluMysqlLoadResult> {
  try {
    const pool = await getReadyTtluMysqlPool();
    if (!pool) {
      return { source: 'unavailable', patch: null, updatedAt: null };
    }

    const [rows] = await pool.execute<TtluSettingsRow[]>(
      'SELECT config_json, updated_at FROM ttlu_settings WHERE setting_key = ? LIMIT 1',
      [TTLU_SETTINGS_KEY]
    );

    if (!Array.isArray(rows) || rows.length === 0) {
      return { source: 'mysql', patch: null, updatedAt: null };
    }

    const row = rows[0];
    const parsed = JSON.parse(String(row.config_json || '{}'));
    const patch =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    const updatedAt = Number(row.updated_at) || null;
    return { source: 'mysql', patch, updatedAt };
  } catch (err) {
    tableVerified = false;
    console.warn(
      '[TTLU MySQL] Failed to load settings from Hostinger MySQL:',
      err instanceof Error ? err.message : String(err)
    );
    return { source: 'unavailable', patch: null, updatedAt: null };
  }
}

export async function saveTtluConfigToMysql(
  config: TtluRuntimeConfig
): Promise<{ saved: boolean; updatedAt: number | null }> {
  try {
    const pool = await getReadyTtluMysqlPool();
    if (!pool) {
      return { saved: false, updatedAt: null };
    }

    // Never persist private tokens/keys (discordBotToken, tiktokSignApiKey) to the database
    const safePublic = sanitizePublicConfig(config);
    const payloadJson = JSON.stringify(safePublic);
    const now = Date.now();

    await pool.execute(
      `INSERT INTO ttlu_settings (setting_key, config_json, updated_at)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
         config_json = VALUES(config_json),
         updated_at = VALUES(updated_at)`,
      [TTLU_SETTINGS_KEY, payloadJson, now]
    );

    return { saved: true, updatedAt: now };
  } catch (err) {
    tableVerified = false;
    console.warn(
      '[TTLU MySQL] Failed to save settings to Hostinger MySQL:',
      err instanceof Error ? err.message : String(err)
    );
    return { saved: false, updatedAt: null };
  }
}

const TTLU_AVATAR_SYNC_KEY = 'bot_avatar_sync';

export async function loadTtluBotAvatarSyncMarker(): Promise<string | null> {
  try {
    const pool = await getReadyTtluMysqlPool();
    if (!pool) return null;
    const [rows] = await pool.execute<TtluSettingsRow[]>(
      'SELECT config_json FROM ttlu_settings WHERE setting_key = ? LIMIT 1',
      [TTLU_AVATAR_SYNC_KEY]
    );
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const parsed = JSON.parse(String(rows[0].config_json || '{}'));
    return typeof parsed?.marker === 'string' ? parsed.marker : null;
  } catch {
    return null;
  }
}

export async function saveTtluBotAvatarSyncMarker(marker: string): Promise<void> {
  try {
    const pool = await getReadyTtluMysqlPool();
    if (!pool) return;
    await pool.execute(
      `INSERT INTO ttlu_settings (setting_key, config_json, updated_at)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
         config_json = VALUES(config_json),
         updated_at = VALUES(updated_at)`,
      [TTLU_AVATAR_SYNC_KEY, JSON.stringify({ marker }), Date.now()]
    );
  } catch {
    // Non-fatal metadata write
  }
}

const TTLU_ANNOUNCED_ROOMS_KEY = 'live_announced_rooms';

export interface AnnouncedLiveRoomRecord {
  roomId: string;
  announcedAt: number;
  streamTitle?: string;
}

export async function loadTtluAnnouncedRoomsFromMysql(): Promise<Record<
  string,
  AnnouncedLiveRoomRecord
> | null> {
  try {
    const pool = await getReadyTtluMysqlPool();
    if (!pool) return null;
    const [rows] = await pool.execute<TtluSettingsRow[]>(
      'SELECT config_json FROM ttlu_settings WHERE setting_key = ? LIMIT 1',
      [TTLU_ANNOUNCED_ROOMS_KEY]
    );
    if (!Array.isArray(rows) || rows.length === 0) return {};
    const parsed = JSON.parse(String(rows[0].config_json || '{}'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const cleaned: Record<string, AnnouncedLiveRoomRecord> = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const rec = val as Record<string, unknown>;
      const roomId = typeof rec.roomId === 'string' ? rec.roomId.slice(0, 64) : '';
      const announcedAt = Number(rec.announcedAt) || 0;
      const streamTitle =
        typeof rec.streamTitle === 'string' ? rec.streamTitle.slice(0, 200) : undefined;
      if (key && announcedAt > 0) {
        cleaned[key.toLowerCase()] = { roomId, announcedAt, streamTitle };
      }
    }
    return cleaned;
  } catch {
    return null;
  }
}

export async function saveTtluAnnouncedRoomsToMysql(
  rooms: Record<string, AnnouncedLiveRoomRecord>
): Promise<void> {
  try {
    const pool = await getReadyTtluMysqlPool();
    if (!pool) return;
    await pool.execute(
      `INSERT INTO ttlu_settings (setting_key, config_json, updated_at)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
         config_json = VALUES(config_json),
         updated_at = VALUES(updated_at)`,
      [TTLU_ANNOUNCED_ROOMS_KEY, JSON.stringify(rooms), Date.now()]
    );
  } catch {
    // Non-fatal metadata write
  }
}

