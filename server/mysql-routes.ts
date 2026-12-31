import type { Express, Request, Response } from "express";
import type { RowDataPacket } from "mysql2";
import {
  getMysqlPool,
  getMysqlStatus,
  initMysqlDatabase,
} from "./mysql-db.ts";
import {
  isVerifiedAdminUser,
  verifyFirebaseBearerToken,
  type VerifiedFirebaseUser,
} from "./firebase-token.ts";

const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const TIKTOK_HANDLE_REGEX = /^(@[a-zA-Z0-9_.-]+)?$/;

const ALLOWED_LANGUAGES = new Set(["en", "es", "fr", "de", "it", "pt", "tl"]);
const ALLOWED_PROVIDERS = new Set(["email", "google", "site"]);
const ALLOWED_SQUARED_MODES = new Set(["express-3x3", "daily-4x4", "royal-5x5"]);
const ALLOWED_LEADERBOARD_GAMES = new Set([
  "crossword",
  "rebus",
  "squared",
  "thematix",
  "destack",
  "unolingo",
  "wikirec",
  "wikicon",
  "mpsearch",
  "mpdifference",
  "mpcolossal",
  "tekscodle",
  "wordhunt",
  "goingdeep",
  "wordlock",
  "crossjig",
  "grandwheel",
  "lexicube",
  "grandtier",
  "strata",
  "keypop",
]);
const ALLOWED_PROGRESS_BUCKETS = new Set([
  "daily_streaks",
  "interactive_scores",
  "interactive_all_time",
  "crossword",
  "rebus",
  "squared",
  "thematix",
  "destack",
  "unolingo",
  "mpsearch",
  "mpdifference",
  "mpcolossal",
  "tekscodle",
  "wordhunt",
  "goingdeep",
  "wordlock",
  "crossjig",
  "grandwheel",
  "lexicube",
  "grandtier",
  "strata",
  "wbr_cosmetics",
  "keypop",
]);

const ALLOWED_INTERACTIVE_GAMES = new Set([
  "wikirec",
  "wikicon",
  "squaredint",
  "destackint",
  "crowdle",
  "mpsearchint",
  "inkstream",
  "mpwh",
  "wbr",
  "tow",
  "grandwheelint",
  "feudint",
  "pointlessint",
  "flipgridint",
  "introdrop",
  "multiworm",
  "quizcity",
  "lexi",
]);

const INTERACTIVE_GAME_ALIAS_MAP: Record<string, string> = {
  "short-fuse": "wbr",
  grandwheel: "grandwheelint",
  feud: "feudint",
  pointless: "pointlessint",
  flipgrid: "flipgridint",
  squared: "squaredint",
  destack: "destackint",
  mpsearch: "mpsearchint",
};

function normalizeInteractiveGameId(raw: unknown): string {
  const cleaned = String(raw || "").trim().toLowerCase();
  return INTERACTIVE_GAME_ALIAS_MAP[cleaned] || cleaned;
}

const ALLOWED_SHORT_FUSE_HATS = new Set([
  "none",
  "neon_crown",
  "cyber_horns",
  "wizard_hat",
  "arcade_cap",
  "plasma_halo",
  "streamer_headset",
  "pixel_visor",
  "party_hat",
  "cat_ears",
  "beanie",
  "chef_toque",
  "pirate_hat",
  "top_hat",
  "viking_helm",
  "cowboy_hat",
  "astro_helmet",
  "samurai_kabuto",
  "propeller_cap",
  "frog_hat",
  "santa_hat",
  "bucket_hat",
  "grad_cap",
  "jester_hat",
  "sombrero",
  "detective_hat",
  "flower_crown",
  "pharaoh_nemes",
  "unicorn_horn",
  "devil_set",
  "thunder_cloud",
  "orbiting_stars",
  "ufo_beam",
  "angel_wings",
  "flaming_crown",
  "halo_horns",
  "fairy_wings",
  "bikini",
  "cyber_cat_ears",
  "dragon_horns",
  "cosmic_ring",
  "phoenix_crest",
]);

const ALLOWED_SHORT_FUSE_TRAILS = new Set([
  "none",
  "neon_comet",
  "blaze_fire",
  "prism_ribbon",
  "glitch_pixels",
  "royal_stardust",
  "bubble_pop",
  "cherry_petals",
  "frost_crystals",
  "toxic_slime",
  "fart_cloud",
  "electric_arcs",
  "galaxy_nebula",
  "music_waves",
  "butterfly_swarm",
  "devil_flames",
  "unicorn_rainbow",
  "double_helix",
  "orbit_rings",
  "heart_ribbon",
  "phoenix_feathers",
  "meteor_shower",
  "portal_sparks",
]);

const ALLOWED_SHORT_FUSE_ELIMS = new Set([
  "classic_sparks",
  "pixel_shatter",
  "void_implosion",
  "party_confetti",
  "lightning_bolt",
  "plasma_supernova",
  "heart_burst",
  "frost_shatter",
  "sakura_storm",
  "matrix_rain",
  "cosmic_firework",
  "ghost_ascend",
  "rainbow_prism",
  "dragon_breath",
  "black_hole",
]);

const ALLOWED_SHORT_FUSE_TOMBSTONES = new Set([
  "classic_stone",
  "mossy_slab",
  "wooden_cross",
  "celtic_cross",
  "pixel_grave",
  "pirate_anchor",
  "viking_runestone",
  "cherry_shrine",
  "sword_in_stone",
  "skull_shrine",
  "pharaoh_obelisk",
  "crystal_spire",
  "neon_holo",
  "cyber_terminal",
  "lava_obsidian",
  "angel_statue",
  "gold_monument",
  "royal_throne",
  "ufo_beam_grave",
  "dragon_totem",
  "diamond_trophy",
]);

function isDefaultShortFuseLoadout(loadout: MysqlShortFuseLoadout | null | undefined): boolean {
  if (!loadout) return true;
  return (
    loadout.hat === "none" &&
    loadout.trail === "none" &&
    loadout.elimEffect === "classic_sparks" &&
    (!loadout.tombstone || loadout.tombstone === "classic_stone")
  );
}

function isValidCosmeticKey(key: string): boolean {
  if (typeof key !== "string") return false;
  const idx = key.indexOf(":");
  if (idx <= 0) return false;
  const cat = key.slice(0, idx);
  const id = key.slice(idx + 1);
  if (cat === "hat") return ALLOWED_SHORT_FUSE_HATS.has(id);
  if (cat === "trail") return ALLOWED_SHORT_FUSE_TRAILS.has(id);
  if (cat === "elimEffect") return ALLOWED_SHORT_FUSE_ELIMS.has(id);
  if (cat === "tombstone") return ALLOWED_SHORT_FUSE_TOMBSTONES.has(id);
  return false;
}

function getAllValidCosmeticKeys(): string[] {
  const keys: string[] = [];
  for (const id of ALLOWED_SHORT_FUSE_HATS) keys.push(`hat:${id}`);
  for (const id of ALLOWED_SHORT_FUSE_TRAILS) keys.push(`trail:${id}`);
  for (const id of ALLOWED_SHORT_FUSE_ELIMS) keys.push(`elimEffect:${id}`);
  for (const id of ALLOWED_SHORT_FUSE_TOMBSTONES) keys.push(`tombstone:${id}`);
  return keys;
}

function makeHandleProfileUserId(cleanHandle: string): string {
  const slug = cleanHandle
    .replace(/^@+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "_")
    .slice(0, 48);
  return `tiktok_${slug || "viewer"}`;
}

export interface MysqlShortFuseLoadout {
  hat: string;
  trail: string;
  elimEffect: string;
  tombstone?: string;
}

function sanitizeShortFuseLoadout(raw: unknown): MysqlShortFuseLoadout | null {
  let obj: unknown = raw;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      obj = JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return null;
  }
  const rec = obj as Record<string, unknown>;
  const hat =
    typeof rec.hat === "string" && ALLOWED_SHORT_FUSE_HATS.has(rec.hat)
      ? rec.hat
      : "none";
  const trail =
    typeof rec.trail === "string" && ALLOWED_SHORT_FUSE_TRAILS.has(rec.trail)
      ? rec.trail
      : "none";
  const elimEffect =
    typeof rec.elimEffect === "string" && ALLOWED_SHORT_FUSE_ELIMS.has(rec.elimEffect)
      ? rec.elimEffect
      : "classic_sparks";
  const tombstone =
    typeof rec.tombstone === "string" && ALLOWED_SHORT_FUSE_TOMBSTONES.has(rec.tombstone)
      ? rec.tombstone
      : "classic_stone";
  return { hat, trail, elimEffect, tombstone };
}

function isValidId(val: unknown, maxLen = 128): val is string {
  return (
    typeof val === "string" &&
    val.length >= 1 &&
    val.length <= maxLen &&
    ID_REGEX.test(val)
  );
}

function sanitizeDisplayName(raw: unknown): string {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "Player";
  if (trimmed.toLowerCase().includes("phreakfrog")) {
    return "Missing Piece Host";
  }
  const clean = trimmed.includes("@") ? trimmed.split("@")[0] || "Player" : trimmed;
  return clean.slice(0, 60) || "Player";
}

function sanitizeTikTokHandle(raw: unknown): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^@+/, "")
    .toLowerCase();
  if (!cleaned) return "";
  const formatted = `@${cleaned}`;
  if (formatted.length > 40 || !TIKTOK_HANDLE_REGEX.test(formatted)) return "";
  return formatted;
}

function sanitizeLanguage(raw: unknown): string {
  const code = String(raw || "en").trim().toLowerCase();
  return ALLOWED_LANGUAGES.has(code) ? code : "en";
}

function sanitizeProvider(raw: unknown, fallback = "email"): string {
  const p = String(raw || fallback).trim().toLowerCase();
  return ALLOWED_PROVIDERS.has(p) ? p : fallback;
}

function toSafeTimestamp(raw: unknown, fallback = Date.now()): number {
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0) return Math.floor(num);
  return fallback;
}

async function requireAuthUser(
  req: Request,
  res: Response,
): Promise<VerifiedFirebaseUser | null> {
  const authUser = await verifyFirebaseBearerToken(req);
  if (!authUser || !isValidId(authUser.uid, 128)) {
    res.status(401).json({ ok: false, error: "Valid Firebase sign-in token required." });
    return null;
  }
  return authUser;
}

const requireAuth = requireAuthUser;
const normalizeTikTokHandle = sanitizeTikTokHandle;

async function requirePool(res: Response) {
  let pool = getMysqlPool();
  if (!pool) {
    await initMysqlDatabase();
    pool = getMysqlPool();
  }
  if (!pool) {
    res.status(503).json({ ok: false, error: "Hostinger MySQL database not connected." });
    return null;
  }
  return pool;
}

export interface MysqlRegisteredUserRow {
  uid: string;
  displayName: string;
  tiktokConnected: boolean;
  linkedTikTokHandle: string;
  avatarUrl?: string;
  authProvider: "email" | "google" | "site";
  shortFuseLoadout?: MysqlShortFuseLoadout;
  createdAt: number;
  updatedAt: number;
}

function sanitizeAvatarUrl(raw: unknown, linkedTikTokHandle?: string): string {
  const cleanHandle = sanitizeTikTokHandle(linkedTikTokHandle);
  if (cleanHandle) {
    return `/api/tiktok/avatar/${encodeURIComponent(cleanHandle.replace(/^@+/, ""))}`;
  }
  const s = String(raw || "").trim().slice(0, 512);
  if (!s) return "";
  if (s.startsWith("https://") && !s.includes(" ")) return s;
  if (/^\/api\/tiktok\/avatar\/[a-z0-9_.-]+$/i.test(s)) return s;
  return "";
}

export async function getMysqlTikTokAvatar(
  cleanUsername: string,
): Promise<{ username: string; contentType: string; dataUrl: string; updatedAt: number } | null> {
  const pool = getMysqlPool();
  if (!pool || !cleanUsername) return null;
  try {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT username, content_type, data_url, updated_at
       FROM tiktok_avatars
       WHERE username = ?
       LIMIT 1`,
      [cleanUsername],
    );
    if (rows.length === 0) return null;
    const r = rows[0];
    if (typeof r.data_url !== "string" || !r.data_url.startsWith("data:image/")) {
      return null;
    }
    return {
      username: `@${cleanUsername}`,
      contentType: String(r.content_type || "image/jpeg"),
      dataUrl: r.data_url,
      updatedAt: Number(r.updated_at) || Date.now(),
    };
  } catch {
    return null;
  }
}

export async function saveMysqlTikTokAvatar(record: {
  cleanUsername: string;
  contentType: string;
  dataUrl: string;
  updatedAt: number;
}): Promise<void> {
  const pool = getMysqlPool();
  if (!pool || !record.cleanUsername || !record.dataUrl.startsWith("data:image/")) return;
  try {
    await pool.execute(
      `INSERT INTO tiktok_avatars (username, content_type, data_url, updated_at)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         content_type = VALUES(content_type),
         data_url = VALUES(data_url),
         updated_at = VALUES(updated_at)`,
      [
        record.cleanUsername.slice(0, 40),
        record.contentType.slice(0, 64),
        record.dataUrl,
        record.updatedAt,
      ],
    );
  } catch {
    // Ignore MySQL write errors when falling back
  }
}

export async function getMysqlRegisteredUsersForAdmin(): Promise<
  MysqlRegisteredUserRow[] | null
> {
  const pool = getMysqlPool();
  if (!pool) return null;
  try {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT ru.user_id,
              ru.display_name,
              ru.tiktok_connected,
              ru.linked_tiktok_handle,
              ru.avatar_url,
              ru.auth_provider,
              ru.short_fuse_loadout_json,
              ru.created_at,
              ru.updated_at,
              up.payload_json AS cosmetics_payload_json,
              up.updated_at AS cosmetics_updated_at
       FROM registered_users ru
       LEFT JOIN user_progress up
         ON up.user_id = ru.user_id AND up.bucket_id = 'wbr_cosmetics'
       ORDER BY ru.updated_at DESC
       LIMIT 1000`,
    );
    return rows.map((r) => {
      const handle = sanitizeTikTokHandle(r.linked_tiktok_handle);
      const ruLoadout = sanitizeShortFuseLoadout(r.short_fuse_loadout_json);
      let progressLoadout: MysqlShortFuseLoadout | null = null;
      let progressPayloadUpdatedAt = 0;
      if (r.cosmetics_payload_json) {
        try {
          const parsed =
            typeof r.cosmetics_payload_json === "string"
              ? JSON.parse(r.cosmetics_payload_json)
              : r.cosmetics_payload_json;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            progressLoadout = sanitizeShortFuseLoadout(
              (parsed as Record<string, unknown>).loadout,
            );
            const rawUpd = Number((parsed as Record<string, unknown>).updatedAt || 0);
            if (Number.isFinite(rawUpd) && rawUpd > 0) {
              progressPayloadUpdatedAt = rawUpd;
            }
          }
        } catch {
          progressLoadout = null;
        }
      }
      const ruUpdatedAt = Number(r.updated_at) || 0;
      const cosmeticsUpdatedAt = Math.max(
        Number(r.cosmetics_updated_at) || 0,
        progressPayloadUpdatedAt,
      );
      const shortFuseLoadout =
        progressLoadout &&
        (!ruLoadout ||
          cosmeticsUpdatedAt >= ruUpdatedAt ||
          (isDefaultShortFuseLoadout(ruLoadout) && !isDefaultShortFuseLoadout(progressLoadout)))
          ? progressLoadout
          : ruLoadout || progressLoadout;

      return {
        uid: String(r.user_id),
        displayName: sanitizeDisplayName(r.display_name),
        tiktokConnected: Boolean(r.tiktok_connected || handle),
        linkedTikTokHandle: handle,
        avatarUrl: sanitizeAvatarUrl(r.avatar_url, handle),
        authProvider: sanitizeProvider(r.auth_provider, "email") as
          | "email"
          | "google"
          | "site",
        ...(shortFuseLoadout ? { shortFuseLoadout } : {}),
        createdAt: Number(r.created_at) || Date.now(),
        updatedAt: Math.max(ruUpdatedAt, cosmeticsUpdatedAt) || Date.now(),
      };
    });
  } catch {
    return null;
  }
}

export function registerMysqlRoutes(app: Express): void {
  // Kick off background MySQL connection check if env vars are present
  void initMysqlDatabase();

  // 1) Public non-sensitive DB status check (never leaks credentials/hosts)
  app.get("/api/db/status", async (req, res) => {
    const includeCounts = req.query.counts === "1" || req.query.counts === "true";
    const status = await getMysqlStatus(includeCounts);
    res.setHeader("Cache-Control", "no-store");
    res.json({ ok: true, ...status });
  });

  // 2) Authenticated user profile (GET + PUT)
  app.get("/api/db/me/profile", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;

    try {
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT user_id, display_name, linked_tiktok_handle, avatar_url, preferred_language, dark_mode, created_at, updated_at
         FROM users
         WHERE user_id = ?
         LIMIT 1`,
        [authUser.uid],
      );
      if (rows.length === 0) {
        res.json({ ok: true, profile: null });
        return;
      }
      const r = rows[0];
      const handle = sanitizeTikTokHandle(r.linked_tiktok_handle);
      res.json({
        ok: true,
        profile: {
          userId: String(r.user_id),
          displayName: sanitizeDisplayName(r.display_name),
          linkedTikTokHandle: handle,
          avatarUrl: sanitizeAvatarUrl(r.avatar_url, handle),
          preferredLanguage: sanitizeLanguage(r.preferred_language),
          darkMode: Boolean(r.dark_mode),
          createdAt: Number(r.created_at),
          updatedAt: Number(r.updated_at),
        },
      });
    } catch (err) {
      console.error("[MySQL] GET /api/db/me/profile error:", err);
      res.status(500).json({ ok: false, error: "Failed to load user profile." });
    }
  });

  app.put("/api/db/me/profile", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const now = Date.now();

    try {
      const [existingRows] = await pool.execute<RowDataPacket[]>(
        `SELECT user_id, display_name, linked_tiktok_handle, avatar_url, preferred_language, dark_mode, created_at
         FROM users
         WHERE user_id = ?
         LIMIT 1`,
        [authUser.uid],
      );

      if (existingRows.length === 0) {
        const displayName = sanitizeDisplayName(
          body.displayName ?? authUser.name ?? authUser.email?.split("@")[0],
        );
        const linkedTikTokHandle = sanitizeTikTokHandle(body.linkedTikTokHandle);
        const avatarUrl = sanitizeAvatarUrl(body.avatarUrl, linkedTikTokHandle);
        const preferredLanguage = sanitizeLanguage(body.preferredLanguage);
        const darkMode = typeof body.darkMode === "boolean" ? body.darkMode : true;

        await pool.execute(
          `INSERT INTO users (user_id, display_name, linked_tiktok_handle, avatar_url, preferred_language, dark_mode, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            authUser.uid,
            displayName,
            linkedTikTokHandle,
            avatarUrl,
            preferredLanguage,
            darkMode ? 1 : 0,
            now,
            now,
          ],
        );
        res.json({
          ok: true,
          profile: {
            userId: authUser.uid,
            displayName,
            linkedTikTokHandle,
            avatarUrl,
            preferredLanguage,
            darkMode,
            createdAt: now,
            updatedAt: now,
          },
        });
        return;
      }

      const prev = existingRows[0];
      const displayName =
        body.displayName !== undefined
          ? sanitizeDisplayName(body.displayName)
          : sanitizeDisplayName(prev.display_name);
      const linkedTikTokHandle =
        body.linkedTikTokHandle !== undefined
          ? sanitizeTikTokHandle(body.linkedTikTokHandle)
          : sanitizeTikTokHandle(prev.linked_tiktok_handle);
      const avatarUrl =
        body.avatarUrl !== undefined || body.linkedTikTokHandle !== undefined
          ? sanitizeAvatarUrl(body.avatarUrl ?? prev.avatar_url, linkedTikTokHandle)
          : sanitizeAvatarUrl(prev.avatar_url, linkedTikTokHandle);
      const preferredLanguage =
        body.preferredLanguage !== undefined
          ? sanitizeLanguage(body.preferredLanguage)
          : sanitizeLanguage(prev.preferred_language);
      const darkMode =
        typeof body.darkMode === "boolean" ? body.darkMode : Boolean(prev.dark_mode);

      await pool.execute(
        `UPDATE users
         SET display_name = ?, linked_tiktok_handle = ?, avatar_url = ?, preferred_language = ?, dark_mode = ?, updated_at = ?
         WHERE user_id = ?`,
        [
          displayName,
          linkedTikTokHandle,
          avatarUrl,
          preferredLanguage,
          darkMode ? 1 : 0,
          now,
          authUser.uid,
        ],
      );

      res.json({
        ok: true,
        profile: {
          userId: authUser.uid,
          displayName,
          linkedTikTokHandle,
          avatarUrl,
          preferredLanguage,
          darkMode,
          createdAt: Number(prev.created_at),
          updatedAt: now,
        },
      });
    } catch (err) {
      console.error("[MySQL] PUT /api/db/me/profile error:", err);
      res.status(500).json({ ok: false, error: "Failed to save user profile." });
    }
  });

  // 3) Authenticated user progress buckets (GET all + PUT single bucket)
  app.get("/api/db/me/progress", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;

    try {
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT bucket_id, payload_json, created_at, updated_at
         FROM user_progress
         WHERE user_id = ?`,
        [authUser.uid],
      );
      const buckets: Record<string, Record<string, unknown>> = {};
      for (const r of rows) {
        const bId = String(r.bucket_id);
        if (!ALLOWED_PROGRESS_BUCKETS.has(bId)) continue;
        try {
          const parsed =
            typeof r.payload_json === "string"
              ? JSON.parse(r.payload_json)
              : r.payload_json;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            buckets[bId] = parsed as Record<string, unknown>;
          }
        } catch {
          // Ignore malformed JSON row
        }
      }
      res.json({ ok: true, buckets });
    } catch (err) {
      console.error("[MySQL] GET /api/db/me/progress error:", err);
      res.status(500).json({ ok: false, error: "Failed to load saved progress." });
    }
  });

  app.get("/api/db/me/progress/:bucketId", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;

    const bucketId = String(req.params.bucketId || "").trim();
    if (!ALLOWED_PROGRESS_BUCKETS.has(bucketId)) {
      res.status(400).json({ ok: false, error: "Invalid progress bucket ID." });
      return;
    }

    try {
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT payload_json, updated_at
         FROM user_progress
         WHERE user_id = ? AND bucket_id = ?
         LIMIT 1`,
        [authUser.uid, bucketId],
      );
      if (rows.length === 0) {
        res.json({ ok: true, bucketId, payload: null, updatedAt: null });
        return;
      }
      let parsed: Record<string, unknown> | null = null;
      try {
        const raw =
          typeof rows[0].payload_json === "string"
            ? JSON.parse(rows[0].payload_json)
            : rows[0].payload_json;
        if (raw && typeof raw === "object" && !Array.isArray(raw)) {
          parsed = raw as Record<string, unknown>;
        }
      } catch {
        parsed = null;
      }
      res.json({
        ok: true,
        bucketId,
        payload: parsed,
        updatedAt: Number(rows[0].updated_at) || null,
      });
    } catch (err) {
      console.error("[MySQL] GET /api/db/me/progress/:bucketId error:", err);
      res.status(500).json({ ok: false, error: "Failed to load saved progress bucket." });
    }
  });

  app.put("/api/db/me/progress/:bucketId", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;

    const bucketId = String(req.params.bucketId || "").trim();
    if (!ALLOWED_PROGRESS_BUCKETS.has(bucketId)) {
      res.status(400).json({ ok: false, error: "Invalid progress bucket ID." });
      return;
    }

    const payload = req.body?.payload;
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      res.status(400).json({ ok: false, error: "Valid JSON object payload required." });
      return;
    }

    let serialized = "";
    try {
      serialized = JSON.stringify(payload);
    } catch {
      res.status(400).json({ ok: false, error: "Payload is not JSON serializable." });
      return;
    }
    if (serialized.length > 1024 * 1024) {
      res.status(413).json({ ok: false, error: "Progress payload exceeds 1 MB limit." });
      return;
    }

    const now = Date.now();
    try {
      // Ensure parent user row exists so FK constraint always holds
      const fallbackName = sanitizeDisplayName(
        authUser.name ?? authUser.email?.split("@")[0],
      );
      await pool.execute(
        `INSERT IGNORE INTO users (user_id, display_name, linked_tiktok_handle, preferred_language, dark_mode, created_at, updated_at)
         VALUES (?, ?, '', 'en', 1, ?, ?)`,
        [authUser.uid, fallbackName, now, now],
      );

      await pool.execute(
        `INSERT INTO user_progress (user_id, bucket_id, payload_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           payload_json = VALUES(payload_json),
           updated_at = VALUES(updated_at)`,
        [authUser.uid, bucketId, serialized, now, now],
      );

      // Keep the public Short Fuse loadout in registered_users aligned with wbr_cosmetics
      if (bucketId === "wbr_cosmetics") {
        const cleanLoadout = sanitizeShortFuseLoadout(
          (payload as Record<string, unknown>).loadout,
        );
        if (cleanLoadout) {
          const [uInfo] = await pool.execute<RowDataPacket[]>(
            `SELECT display_name, linked_tiktok_handle, avatar_url FROM users WHERE user_id = ? LIMIT 1`,
            [authUser.uid],
          );
          const uHandle = sanitizeTikTokHandle(uInfo[0]?.linked_tiktok_handle);
          const uName = sanitizeDisplayName(uInfo[0]?.display_name || fallbackName);
          const uAvatar = sanitizeAvatarUrl(uInfo[0]?.avatar_url, uHandle);
          const defaultProvider =
            authUser.signInProvider === "google.com" ? "google" : "email";
          await pool.execute(
            `INSERT INTO registered_users
               (user_id, display_name, tiktok_connected, linked_tiktok_handle, avatar_url, auth_provider, short_fuse_loadout_json, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
               short_fuse_loadout_json = VALUES(short_fuse_loadout_json),
               updated_at = VALUES(updated_at)`,
            [
              authUser.uid,
              uName,
              uHandle ? 1 : 0,
              uHandle,
              uAvatar,
              defaultProvider,
              JSON.stringify(cleanLoadout),
              now,
              now,
            ],
          );
        }
      }

      res.json({ ok: true, bucketId, updatedAt: now });
    } catch (err) {
      console.error("[MySQL] PUT /api/db/me/progress error:", err);
      res.status(500).json({ ok: false, error: "Failed to save progress bucket." });
    }
  });

  // 4) Unified Leaderboard (public GET, authenticated POST)
  app.get("/api/db/leaderboard", async (_req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    try {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT entry_id, user_id, display_name, game_id, puzzle_id, puzzle_title, score, metric_label, sub_metric_label, created_at, updated_at
         FROM leaderboard
         ORDER BY score DESC
         LIMIT 500`,
      );
      res.json({
        ok: true,
        entries: rows.map((r) => ({
          id: String(r.entry_id),
          userId: String(r.user_id),
          displayName: sanitizeDisplayName(r.display_name),
          gameId: String(r.game_id),
          puzzleId: String(r.puzzle_id),
          puzzleTitle: String(r.puzzle_title),
          score: Number(r.score) || 0,
          metricLabel: String(r.metric_label),
          subMetricLabel: String(r.sub_metric_label),
          createdAt: Number(r.created_at) || Date.now(),
          updatedAt: Number(r.updated_at) || Date.now(),
        })),
      });
    } catch (err) {
      console.error("[MySQL] GET /api/db/leaderboard error:", err);
      res.status(500).json({ ok: false, error: "Failed to load leaderboard." });
    }
  });

  app.post("/api/db/leaderboard", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const gameId = String(body.gameId || "").trim().toLowerCase();
    if (!ALLOWED_LEADERBOARD_GAMES.has(gameId)) {
      res.status(400).json({ ok: false, error: "Invalid gameId." });
      return;
    }

    const safeUid = authUser.uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    const puzzleId = String(body.puzzleId || gameId)
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 64);
    const entryId = isValidId(body.entryId, 128)
      ? body.entryId
      : `${gameId}_${safeUid}`.slice(0, 128);

    // Ensure callers can only write entries scoped to their own UID
    if (!entryId.endsWith(`_${safeUid}`)) {
      res.status(403).json({ ok: false, error: "Entry ID must belong to signed-in user." });
      return;
    }

    const displayName = sanitizeDisplayName(body.displayName ?? authUser.name);
    const puzzleTitle = String(body.puzzleTitle || gameId).trim().slice(0, 100) || gameId;
    const score = Math.max(0, Math.min(1000000, Math.round(Number(body.score) || 0)));
    const metricLabel = String(body.metricLabel || `${score} pts`).trim().slice(0, 60);
    const subMetricLabel = String(body.subMetricLabel || metricLabel).trim().slice(0, 80);
    const now = Date.now();

    try {
      const [existing] = await pool.execute<RowDataPacket[]>(
        `SELECT user_id, score FROM leaderboard WHERE entry_id = ? LIMIT 1`,
        [entryId],
      );
      if (existing.length > 0) {
        if (String(existing[0].user_id) !== authUser.uid) {
          res.status(403).json({ ok: false, error: "Cannot modify another player's score." });
          return;
        }
        const prevScore = Number(existing[0].score) || 0;
        if (score >= prevScore) {
          await pool.execute(
            `UPDATE leaderboard
             SET display_name = ?, puzzle_title = ?, score = ?, metric_label = ?, sub_metric_label = ?, updated_at = ?
             WHERE entry_id = ? AND user_id = ?`,
            [
              displayName,
              puzzleTitle,
              score,
              metricLabel,
              subMetricLabel,
              now,
              entryId,
              authUser.uid,
            ],
          );
        }
      } else {
        await pool.execute(
          `INSERT INTO leaderboard
             (entry_id, user_id, display_name, game_id, puzzle_id, puzzle_title, score, metric_label, sub_metric_label, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            entryId,
            authUser.uid,
            displayName,
            gameId,
            puzzleId || gameId,
            puzzleTitle,
            score,
            metricLabel,
            subMetricLabel,
            now,
            now,
          ],
        );
      }
      res.json({ ok: true, entryId, score });
    } catch (err) {
      console.error("[MySQL] POST /api/db/leaderboard error:", err);
      res.status(500).json({ ok: false, error: "Failed to save leaderboard score." });
    }
  });

  // 5) Squared High Scores (public GET with optional ?userId=, authenticated POST)
  app.get("/api/db/highscores", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const rawUserId = typeof req.query.userId === "string" ? req.query.userId.trim() : "";
    if (rawUserId && !isValidId(rawUserId, 128)) {
      res.status(400).json({ ok: false, error: "Invalid userId filter." });
      return;
    }

    try {
      const [rows] = rawUserId
        ? await pool.execute<RowDataPacket[]>(
            `SELECT score_id, user_id, display_name, puzzle_id, mode, score, words_found, total_words, bonus_words_count, found_featured, created_at, updated_at
             FROM highscores
             WHERE user_id = ?
             ORDER BY score DESC
             LIMIT 500`,
            [rawUserId],
          )
        : await pool.query<RowDataPacket[]>(
            `SELECT score_id, user_id, display_name, puzzle_id, mode, score, words_found, total_words, bonus_words_count, found_featured, created_at, updated_at
             FROM highscores
             ORDER BY score DESC
             LIMIT 500`,
          );

      res.json({
        ok: true,
        scores: rows.map((r) => ({
          id: String(r.score_id),
          userId: String(r.user_id),
          displayName: sanitizeDisplayName(r.display_name),
          puzzleId: String(r.puzzle_id),
          mode: String(r.mode),
          score: Number(r.score) || 0,
          wordsFound: Number(r.words_found) || 0,
          totalWords: Number(r.total_words) || 1,
          bonusWordsCount: Number(r.bonus_words_count) || 0,
          foundFeatured: Boolean(r.found_featured),
          createdAt: Number(r.created_at) || Date.now(),
          updatedAt: Number(r.updated_at) || Date.now(),
        })),
      });
    } catch (err) {
      console.error("[MySQL] GET /api/db/highscores error:", err);
      res.status(500).json({ ok: false, error: "Failed to load high scores." });
    }
  });

  app.post("/api/db/highscores", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const mode = String(body.mode || "").trim();
    if (!ALLOWED_SQUARED_MODES.has(mode)) {
      res.status(400).json({ ok: false, error: "Invalid Squared mode." });
      return;
    }

    const safeUid = authUser.uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 60);
    const safePuzzleId = String(body.puzzleId || "")
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 64);
    if (!safePuzzleId) {
      res.status(400).json({ ok: false, error: "Valid puzzleId required." });
      return;
    }

    const scoreId = `${safeUid}_${safePuzzleId}`.slice(0, 128);
    const displayName = sanitizeDisplayName(body.displayName ?? authUser.name);
    const score = Math.max(0, Math.min(100000, Math.floor(Number(body.score) || 0)));
    const totalWords = Math.max(1, Math.min(500, Math.floor(Number(body.totalWords) || 1)));
    const wordsFound = Math.max(
      0,
      Math.min(totalWords, Math.floor(Number(body.wordsFound) || 0)),
    );
    const bonusWordsCount = Math.max(
      0,
      Math.min(500, Math.floor(Number(body.bonusWordsCount) || 0)),
    );
    const foundFeatured = Boolean(body.foundFeatured);
    const now = Date.now();

    try {
      const [existing] = await pool.execute<RowDataPacket[]>(
        `SELECT user_id, score, words_found, bonus_words_count, found_featured FROM highscores WHERE score_id = ? LIMIT 1`,
        [scoreId],
      );
      if (existing.length > 0) {
        if (String(existing[0].user_id) !== authUser.uid) {
          res.status(403).json({ ok: false, error: "Cannot modify another player's high score." });
          return;
        }
        const prevScore = Number(existing[0].score) || 0;
        const prevWords = Number(existing[0].words_found) || 0;
        const prevBonus = Number(existing[0].bonus_words_count) || 0;
        const prevFeatured = Boolean(existing[0].found_featured);
        if (
          score >= prevScore &&
          (score > prevScore ||
            wordsFound > prevWords ||
            bonusWordsCount > prevBonus ||
            (foundFeatured && !prevFeatured))
        ) {
          await pool.execute(
            `UPDATE highscores
             SET display_name = ?, score = ?, words_found = ?, bonus_words_count = ?, found_featured = ?, updated_at = ?
             WHERE score_id = ? AND user_id = ?`,
            [
              displayName,
              score,
              wordsFound,
              bonusWordsCount,
              foundFeatured || prevFeatured ? 1 : 0,
              now,
              scoreId,
              authUser.uid,
            ],
          );
        }
      } else {
        await pool.execute(
          `INSERT INTO highscores
             (score_id, user_id, display_name, puzzle_id, mode, score, words_found, total_words, bonus_words_count, found_featured, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            scoreId,
            authUser.uid,
            displayName,
            safePuzzleId,
            mode,
            score,
            wordsFound,
            totalWords,
            bonusWordsCount,
            foundFeatured ? 1 : 0,
            now,
            now,
          ],
        );
      }
      res.json({ ok: true, scoreId, score });
    } catch (err) {
      console.error("[MySQL] POST /api/db/highscores error:", err);
      res.status(500).json({ ok: false, error: "Failed to save high score." });
    }
  });

  // 6) Registered Users Directory (public non-PII GET, authenticated POST for own UID)
  app.get("/api/db/registered-users", async (_req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    try {
      const users = await getMysqlRegisteredUsersForAdmin();
      res.setHeader("Cache-Control", "no-store");
      res.json({ ok: true, users: users || [] });
    } catch (err) {
      console.error("[MySQL] GET /api/db/registered-users error:", err);
      res.status(500).json({ ok: false, error: "Failed to load registered users." });
    }
  });

  app.post("/api/db/registered-users", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const explicitTikTokUpdate = Boolean(body.explicitTikTokUpdate);
    const incomingName = sanitizeDisplayName(body.displayName ?? authUser.name);
    const incomingHandle = sanitizeTikTokHandle(body.linkedTikTokHandle);
    const incomingLoadout =
      body.shortFuseLoadout !== undefined
        ? sanitizeShortFuseLoadout(body.shortFuseLoadout)
        : null;
    const defaultProvider =
      authUser.signInProvider === "google.com" ? "google" : "email";
    const incomingProvider = sanitizeProvider(body.authProvider, defaultProvider);
    const now = Date.now();

    try {
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT display_name, linked_tiktok_handle, avatar_url, auth_provider, short_fuse_loadout_json FROM registered_users WHERE user_id = ? LIMIT 1`,
        [authUser.uid],
      );
      if (rows.length === 0) {
        const finalAvatar = sanitizeAvatarUrl(body.avatarUrl, incomingHandle);
        const loadoutJson = incomingLoadout ? JSON.stringify(incomingLoadout) : null;
        await pool.execute(
          `INSERT INTO registered_users
             (user_id, display_name, tiktok_connected, linked_tiktok_handle, avatar_url, auth_provider, short_fuse_loadout_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            authUser.uid,
            incomingName,
            incomingHandle ? 1 : 0,
            incomingHandle,
            finalAvatar,
            incomingProvider,
            loadoutJson,
            now,
            now,
          ],
        );
      } else {
        const prev = rows[0];
        const prevHandle = sanitizeTikTokHandle(prev.linked_tiktok_handle);
        const finalHandle = explicitTikTokUpdate
          ? incomingHandle
          : incomingHandle || prevHandle;
        const prevName = sanitizeDisplayName(prev.display_name);
        const isGeneric =
          incomingName === "Player" || incomingName === "Puzzle Seeker";
        const finalName = isGeneric && prevName !== "Player" ? prevName : incomingName;
        const finalAvatar = sanitizeAvatarUrl(
          body.avatarUrl ?? prev.avatar_url,
          finalHandle,
        );
        const finalProvider =
          incomingProvider !== "site"
            ? incomingProvider
            : sanitizeProvider(prev.auth_provider, "site");
        const finalLoadoutJson = incomingLoadout
          ? JSON.stringify(incomingLoadout)
          : typeof prev.short_fuse_loadout_json === "string"
            ? prev.short_fuse_loadout_json
            : null;

        await pool.execute(
          `UPDATE registered_users
           SET display_name = ?, tiktok_connected = ?, linked_tiktok_handle = ?, avatar_url = ?, auth_provider = ?, short_fuse_loadout_json = ?, updated_at = ?
           WHERE user_id = ?`,
          [
            finalName,
            finalHandle ? 1 : 0,
            finalHandle,
            finalAvatar,
            finalProvider,
            finalLoadoutJson,
            now,
            authUser.uid,
          ],
        );
      }

      // If an admin pre-granted avatar cosmetics to this @TikTokHandle before the player registered,
      // automatically merge them into the player's real account and clean up the placeholder profile.
      const effectiveHandle = incomingHandle;
      if (effectiveHandle && !authUser.uid.startsWith("tiktok_")) {
        const placeholderUid = makeHandleProfileUserId(effectiveHandle);
        if (placeholderUid !== authUser.uid) {
          const [phRows] = await pool.execute<RowDataPacket[]>(
            `SELECT payload_json FROM user_progress WHERE user_id = ? AND bucket_id = 'wbr_cosmetics' LIMIT 1`,
            [placeholderUid],
          );
          if (phRows.length > 0) {
            try {
              const phParsed =
                typeof phRows[0].payload_json === "string"
                  ? JSON.parse(phRows[0].payload_json)
                  : phRows[0].payload_json;
              if (phParsed && typeof phParsed === "object" && !Array.isArray(phParsed)) {
                const phUnlocked = Array.isArray(phParsed.unlockedCosmetics)
                  ? phParsed.unlockedCosmetics.filter((k: unknown): k is string => typeof k === "string" && isValidCosmeticKey(k))
                  : [];
                const phLoadout = sanitizeShortFuseLoadout(phParsed.loadout);

                const [realRows] = await pool.execute<RowDataPacket[]>(
                  `SELECT payload_json FROM user_progress WHERE user_id = ? AND bucket_id = 'wbr_cosmetics' LIMIT 1`,
                  [authUser.uid],
                );
                let realParsed: Record<string, unknown> | null = null;
                if (realRows.length > 0) {
                  const r =
                    typeof realRows[0].payload_json === "string"
                      ? JSON.parse(realRows[0].payload_json)
                      : realRows[0].payload_json;
                  if (r && typeof r === "object" && !Array.isArray(r)) {
                    realParsed = r as Record<string, unknown>;
                  }
                }
                const realCoinsRaw = Number(realParsed?.coins);
                const realCoins =
                  Number.isFinite(realCoinsRaw) && realCoinsRaw >= 0 ? Math.floor(realCoinsRaw) : 450;
                const realUnlocked = Array.isArray(realParsed?.unlockedCosmetics)
                  ? realParsed!.unlockedCosmetics.filter((k): k is string => typeof k === "string" && k.length > 0)
                  : [];
                const realLoadout = sanitizeShortFuseLoadout(realParsed?.loadout);
                const mergedLoadout =
                  realLoadout && !isDefaultShortFuseLoadout(realLoadout)
                    ? realLoadout
                    : phLoadout || realLoadout || { hat: "none", trail: "none", elimEffect: "classic_sparks", tombstone: "classic_stone" };
                const mergedUpdatedAt = Math.max(
                  now,
                  Number(realParsed?.updatedAt || 0) + 1000,
                  Number(phParsed.updatedAt || 0) + 1000,
                );
                const mergedCosmetics = {
                  coins: realCoins,
                  unlockedCosmetics: Array.from(
                    new Set([
                      "hat:none",
                      "trail:none",
                      "elimEffect:classic_sparks",
                      "tombstone:classic_stone",
                      ...realUnlocked,
                      ...phUnlocked,
                      `hat:${mergedLoadout.hat}`,
                      `trail:${mergedLoadout.trail}`,
                      `elimEffect:${mergedLoadout.elimEffect}`,
                      `tombstone:${mergedLoadout.tombstone || "classic_stone"}`,
                    ]),
                  ),
                  loadout: mergedLoadout,
                  updatedAt: mergedUpdatedAt,
                };
                await pool.execute(
                  `INSERT IGNORE INTO users (user_id, display_name, linked_tiktok_handle, preferred_language, dark_mode, created_at, updated_at)
                   VALUES (?, ?, ?, 'en', 1, ?, ?)`,
                  [authUser.uid, incomingName, effectiveHandle, now, now],
                );
                await pool.execute(
                  `INSERT INTO user_progress (user_id, bucket_id, payload_json, created_at, updated_at)
                   VALUES (?, 'wbr_cosmetics', ?, ?, ?)
                   ON DUPLICATE KEY UPDATE payload_json = VALUES(payload_json), updated_at = VALUES(updated_at)`,
                  [authUser.uid, JSON.stringify(mergedCosmetics), now, now],
                );
                await pool.execute(
                  `UPDATE registered_users SET short_fuse_loadout_json = ?, updated_at = ? WHERE user_id = ?`,
                  [JSON.stringify(mergedLoadout), now, authUser.uid],
                );
                await pool.execute(`DELETE FROM user_progress WHERE user_id = ? AND bucket_id = 'wbr_cosmetics'`, [placeholderUid]);
                await pool.execute(`DELETE FROM registered_users WHERE user_id = ?`, [placeholderUid]);
              }
            } catch {
              // Ignore merge error on placeholder row
            }
          }
        }
      }

      res.json({ ok: true, uid: authUser.uid });
    } catch (err) {
      console.error("[MySQL] POST /api/db/registered-users error:", err);
      res.status(500).json({ ok: false, error: "Failed to sync registered user." });
    }
  });

  // 6b) Authenticated Short Fuse equipped avatar loadout sync (publicly visible via /api/db/registered-users)
  app.put("/api/db/me/shortfuse-loadout", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ ok: false, error: "MySQL backend not configured." });
      return;
    }
    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const cleanLoadout = sanitizeShortFuseLoadout(body.loadout ?? body);
    if (!cleanLoadout) {
      res.status(400).json({ ok: false, error: "Valid Short Fuse loadout required." });
      return;
    }

    const loadoutJson = JSON.stringify(cleanLoadout);
    const now = Date.now();
    const fallbackName = sanitizeDisplayName(
      body.displayName ?? authUser.name ?? authUser.email?.split("@")[0],
    );
    const fallbackHandle = sanitizeTikTokHandle(body.linkedTikTokHandle);
    const defaultProvider =
      authUser.signInProvider === "google.com" ? "google" : "email";

    try {
      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT user_id FROM registered_users WHERE user_id = ? LIMIT 1`,
        [authUser.uid],
      );
      if (rows.length === 0) {
        const fallbackAvatar = sanitizeAvatarUrl(body.avatarUrl, fallbackHandle);
        await pool.execute(
          `INSERT INTO registered_users
             (user_id, display_name, tiktok_connected, linked_tiktok_handle, avatar_url, auth_provider, short_fuse_loadout_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            authUser.uid,
            fallbackName,
            fallbackHandle ? 1 : 0,
            fallbackHandle,
            fallbackAvatar,
            defaultProvider,
            loadoutJson,
            now,
            now,
          ],
        );
      } else {
        await pool.execute(
          `UPDATE registered_users
           SET short_fuse_loadout_json = ?, updated_at = ?
           WHERE user_id = ?`,
          [loadoutJson, now, authUser.uid],
        );
      }
      res.json({ ok: true, loadout: cleanLoadout, updatedAt: now });
    } catch (err) {
      console.error("[MySQL] PUT /api/db/me/shortfuse-loadout error:", err);
      res.status(500).json({ ok: false, error: "Failed to save Short Fuse avatar loadout." });
    }
  });

  // 7) Admin-Only Direct Snapshot Import (Firestore -> Hostinger MySQL inside a transaction)
  app.post("/api/db/admin/import", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        ok: false,
        error: "Hostinger MySQL is not connected yet. Set MYSQL_* environment variables first.",
      });
      return;
    }

    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    if (!isVerifiedAdminUser(authUser)) {
      res.status(403).json({
        ok: false,
        error: "Verified Firebase Admin account required for direct database import.",
      });
      return;
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const usersList = Array.isArray(body.users) ? body.users : [];
    const progressList = Array.isArray(body.userProgress) ? body.userProgress : [];
    const registeredList = Array.isArray(body.registeredUsers) ? body.registeredUsers : [];
    const leaderboardList = Array.isArray(body.leaderboard) ? body.leaderboard : [];
    const highscoresList = Array.isArray(body.highscores) ? body.highscores : [];
    const collabSeatsList = Array.isArray(body.collabSeats) ? body.collabSeats : [];
    const collabCellsList = Array.isArray(body.collabCells) ? body.collabCells : [];
    const collabChatList = Array.isArray(body.collabChat) ? body.collabChat : [];

    const now = Date.now();
    const counts = {
      users: 0,
      userProgress: 0,
      registeredUsers: 0,
      leaderboard: 0,
      highscores: 0,
      collabSeats: 0,
      collabCells: 0,
      collabChat: 0,
    };

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      // 1. Users
      for (const raw of usersList) {
        const uid = String(raw?.userId || raw?.uid || "").trim();
        if (!isValidId(uid, 128)) continue;
        await conn.execute(
          `INSERT INTO users
             (user_id, display_name, linked_tiktok_handle, preferred_language, dark_mode, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             display_name = VALUES(display_name),
             linked_tiktok_handle = IF(VALUES(linked_tiktok_handle) != '', VALUES(linked_tiktok_handle), linked_tiktok_handle),
             preferred_language = VALUES(preferred_language),
             dark_mode = VALUES(dark_mode),
             updated_at = GREATEST(updated_at, VALUES(updated_at))`,
          [
            uid,
            sanitizeDisplayName(raw?.displayName),
            sanitizeTikTokHandle(raw?.linkedTikTokHandle),
            sanitizeLanguage(raw?.preferredLanguage),
            raw?.darkMode === false ? 0 : 1,
            toSafeTimestamp(raw?.createdAt, now),
            toSafeTimestamp(raw?.updatedAt, now),
          ],
        );
        counts.users += 1;
      }

      // 2. User Progress Buckets (auto-ensure parent user row exists)
      for (const raw of progressList) {
        const uid = String(raw?.userId || "").trim();
        const bucketId = String(raw?.bucketId || "").trim();
        if (!isValidId(uid, 128) || !ALLOWED_PROGRESS_BUCKETS.has(bucketId)) continue;
        if (!raw?.payload || typeof raw.payload !== "object") continue;
        let payloadJson = "";
        try {
          payloadJson = JSON.stringify(raw.payload);
        } catch {
          continue;
        }
        const createdAt = toSafeTimestamp(raw?.createdAt, now);
        const updatedAt = toSafeTimestamp(raw?.updatedAt, now);

        await conn.execute(
          `INSERT IGNORE INTO users (user_id, display_name, linked_tiktok_handle, preferred_language, dark_mode, created_at, updated_at)
           VALUES (?, 'Player', '', 'en', 1, ?, ?)`,
          [uid, createdAt, updatedAt],
        );
        await conn.execute(
          `INSERT INTO user_progress (user_id, bucket_id, payload_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             payload_json = IF(VALUES(updated_at) >= updated_at, VALUES(payload_json), payload_json),
             updated_at = GREATEST(updated_at, VALUES(updated_at))`,
          [uid, bucketId, payloadJson, createdAt, updatedAt],
        );
        counts.userProgress += 1;
      }

      // 3. Registered Users
      for (const raw of registeredList) {
        const uid = String(raw?.userId || raw?.uid || "").trim();
        if (!isValidId(uid, 128)) continue;
        const handle = sanitizeTikTokHandle(raw?.linkedTikTokHandle);
        const cleanLoadout = sanitizeShortFuseLoadout(raw?.shortFuseLoadout);
        const loadoutJson = cleanLoadout ? JSON.stringify(cleanLoadout) : null;
        await conn.execute(
          `INSERT INTO registered_users
             (user_id, display_name, tiktok_connected, linked_tiktok_handle, auth_provider, short_fuse_loadout_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             display_name = VALUES(display_name),
             tiktok_connected = IF(VALUES(linked_tiktok_handle) != '', 1, tiktok_connected),
             linked_tiktok_handle = IF(VALUES(linked_tiktok_handle) != '', VALUES(linked_tiktok_handle), linked_tiktok_handle),
             auth_provider = VALUES(auth_provider),
             short_fuse_loadout_json = COALESCE(VALUES(short_fuse_loadout_json), short_fuse_loadout_json),
             updated_at = GREATEST(updated_at, VALUES(updated_at))`,
          [
            uid,
            sanitizeDisplayName(raw?.displayName),
            handle ? 1 : 0,
            handle,
            sanitizeProvider(raw?.authProvider, "email"),
            loadoutJson,
            toSafeTimestamp(raw?.createdAt, now),
            toSafeTimestamp(raw?.updatedAt, now),
          ],
        );
        counts.registeredUsers += 1;
      }

      // 4. Leaderboard
      for (const raw of leaderboardList) {
        const entryId = String(raw?.entryId || raw?.id || "").trim();
        const uid = String(raw?.userId || "").trim();
        const gameId = String(raw?.gameId || "").trim().toLowerCase();
        if (
          !isValidId(entryId, 128) ||
          !isValidId(uid, 128) ||
          !ALLOWED_LEADERBOARD_GAMES.has(gameId)
        ) {
          continue;
        }
        const score = Math.max(0, Math.min(1000000, Math.round(Number(raw?.score) || 0)));
        await conn.execute(
          `INSERT INTO leaderboard
             (entry_id, user_id, display_name, game_id, puzzle_id, puzzle_title, score, metric_label, sub_metric_label, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             display_name = IF(VALUES(score) >= score, VALUES(display_name), display_name),
             puzzle_title = IF(VALUES(score) >= score, VALUES(puzzle_title), puzzle_title),
             metric_label = IF(VALUES(score) >= score, VALUES(metric_label), metric_label),
             sub_metric_label = IF(VALUES(score) >= score, VALUES(sub_metric_label), sub_metric_label),
             score = GREATEST(score, VALUES(score)),
             updated_at = GREATEST(updated_at, VALUES(updated_at))`,
          [
            entryId,
            uid,
            sanitizeDisplayName(raw?.displayName),
            gameId,
            String(raw?.puzzleId || gameId).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) ||
              gameId,
            String(raw?.puzzleTitle || gameId).slice(0, 100),
            score,
            String(raw?.metricLabel || `${score} pts`).slice(0, 60),
            String(raw?.subMetricLabel || "").slice(0, 80),
            toSafeTimestamp(raw?.createdAt, now),
            toSafeTimestamp(raw?.updatedAt, now),
          ],
        );
        counts.leaderboard += 1;
      }

      // 5. High Scores
      for (const raw of highscoresList) {
        const scoreId = String(raw?.scoreId || raw?.id || "").trim();
        const uid = String(raw?.userId || "").trim();
        const mode = String(raw?.mode || "").trim();
        if (
          !isValidId(scoreId, 128) ||
          !isValidId(uid, 128) ||
          !ALLOWED_SQUARED_MODES.has(mode)
        ) {
          continue;
        }
        const score = Math.max(0, Math.min(100000, Math.floor(Number(raw?.score) || 0)));
        const totalWords = Math.max(1, Math.min(500, Math.floor(Number(raw?.totalWords) || 1)));
        const wordsFound = Math.max(
          0,
          Math.min(totalWords, Math.floor(Number(raw?.wordsFound) || 0)),
        );
        const bonusWordsCount = Math.max(
          0,
          Math.min(500, Math.floor(Number(raw?.bonusWordsCount) || 0)),
        );
        const foundFeatured = raw?.foundFeatured ? 1 : 0;

        await conn.execute(
          `INSERT INTO highscores
             (score_id, user_id, display_name, puzzle_id, mode, score, words_found, total_words, bonus_words_count, found_featured, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             display_name = IF(VALUES(score) >= score, VALUES(display_name), display_name),
             words_found = GREATEST(words_found, VALUES(words_found)),
             bonus_words_count = GREATEST(bonus_words_count, VALUES(bonus_words_count)),
             found_featured = GREATEST(found_featured, VALUES(found_featured)),
             score = GREATEST(score, VALUES(score)),
             updated_at = GREATEST(updated_at, VALUES(updated_at))`,
          [
            scoreId,
            uid,
            sanitizeDisplayName(raw?.displayName),
            String(raw?.puzzleId || "daily").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) ||
              "daily",
            mode,
            score,
            wordsFound,
            totalWords,
            bonusWordsCount,
            foundFeatured,
            toSafeTimestamp(raw?.createdAt, now),
            toSafeTimestamp(raw?.updatedAt, now),
          ],
        );
        counts.highscores += 1;
      }

      // 6. Colossal Co-Op Seats, Cells & Chat
      const VALID_COLOR_ID_RE = /^c(0[1-9]|[1-3][0-9]|4[0-8])$/;
      const VALID_HEX_RE = /^#[0-9a-fA-F]{6}$/;
      const VALID_CELL_KEY_RE = /^\d{1,3},\d{1,3}$/;

      for (const raw of collabSeatsList) {
        const colorId = String(raw?.colorId || "").trim();
        const colorHex = String(raw?.colorHex || "").trim();
        const uid = String(raw?.userId || "").trim();
        if (!VALID_COLOR_ID_RE.test(colorId) || !VALID_HEX_RE.test(colorHex) || !isValidId(uid, 128)) {
          continue;
        }
        const lettersPlaced = Math.max(0, Math.min(1000000, Math.floor(Number(raw?.lettersPlaced) || 0)));
        const wordsSolved = Math.max(0, Math.min(100000, Math.floor(Number(raw?.wordsSolved) || 0)));
        const colorChanged = raw?.colorChanged ? 1 : 0;
        const lastActiveMs = toSafeTimestamp(raw?.lastActiveMs, now);
        const createdAtMs = toSafeTimestamp(raw?.createdAtMs, now);
        const avatarUrl =
          typeof raw?.avatarUrl === "string" && (raw.avatarUrl.startsWith("https://") || raw.avatarUrl.startsWith("/api/tiktok/avatar/"))
            ? raw.avatarUrl.slice(0, 512)
            : "";

        await conn.execute(
          `INSERT IGNORE INTO collab_crossword_seats
             (color_id, color_hex, user_id, display_name, avatar_url, letters_placed, words_solved, color_changed, last_active_ms, created_at_ms)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            colorId,
            colorHex,
            uid,
            sanitizeDisplayName(raw?.displayName),
            avatarUrl,
            lettersPlaced,
            wordsSolved,
            colorChanged,
            lastActiveMs,
            createdAtMs,
          ],
        );
        await conn.execute(
          `UPDATE collab_crossword_seats
              SET letters_placed = GREATEST(letters_placed, ?),
                  words_solved = GREATEST(words_solved, ?),
                  color_changed = GREATEST(color_changed, ?),
                  last_active_ms = GREATEST(last_active_ms, ?)
            WHERE user_id = ?`,
          [lettersPlaced, wordsSolved, colorChanged, lastActiveMs, uid],
        );
        counts.collabSeats += 1;
      }

      const cleanCells: Array<[string, string, string, string, string, string, number]> = [];
      for (const raw of collabCellsList) {
        const cellKey = String(raw?.cellKey || "").trim();
        const letter = String(raw?.letter || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 1);
        if (!VALID_CELL_KEY_RE.test(cellKey) || !letter) continue;
        const colorIdRaw = String(raw?.colorId || "").trim();
        const colorId = VALID_COLOR_ID_RE.test(colorIdRaw) ? colorIdRaw : "c01";
        const colorHexRaw = String(raw?.colorHex || "").trim();
        const colorHex = VALID_HEX_RE.test(colorHexRaw) ? colorHexRaw : "#1F2937";
        const uidRaw = String(raw?.userId || "").trim();
        const uid = isValidId(uidRaw, 128) ? uidRaw : "recovered";
        cleanCells.push([
          cellKey,
          letter,
          colorId,
          colorHex,
          uid,
          sanitizeDisplayName(raw?.displayName),
          toSafeTimestamp(raw?.updatedAtMs, now),
        ]);
      }

      const CELL_CHUNK = 200;
      for (let i = 0; i < cleanCells.length; i += CELL_CHUNK) {
        const chunk = cleanCells.slice(i, i + CELL_CHUNK);
        const placeholders = chunk.map(() => "(?, ?, ?, ?, ?, ?, ?)").join(", ");
        const params: Array<string | number> = [];
        for (const row of chunk) {
          params.push(...row);
        }
        await conn.execute(
          `INSERT IGNORE INTO collab_crossword_cells
             (cell_key, letter, color_id, color_hex, user_id, display_name, updated_at_ms)
           VALUES ${placeholders}`,
          params,
        );
        counts.collabCells += chunk.length;
      }

      for (const raw of collabChatList) {
        const messageId = String(raw?.messageId || "").trim().slice(0, 64);
        const uid = String(raw?.userId || "").trim();
        const text = typeof raw?.text === "string" ? raw.text.trim().slice(0, 400) : "";
        if (
          !messageId ||
          !isValidId(uid, 128) ||
          !text ||
          /^\s*#?\d{1,5}\s*(?:[ad]|across|down)\s*$/i.test(text)
        ) {
          continue;
        }
        const colorIdRaw = String(raw?.colorId || "").trim();
        const colorHexRaw = String(raw?.colorHex || "").trim();
        const avatarUrl =
          typeof raw?.avatarUrl === "string" && (raw.avatarUrl.startsWith("https://") || raw.avatarUrl.startsWith("/api/tiktok/avatar/"))
            ? raw.avatarUrl.slice(0, 512)
            : "";
        await conn.execute(
          `INSERT IGNORE INTO collab_crossword_chat
             (message_id, user_id, display_name, avatar_url, color_id, color_hex, text, created_at_ms)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            messageId,
            uid,
            sanitizeDisplayName(raw?.displayName),
            avatarUrl,
            VALID_COLOR_ID_RE.test(colorIdRaw) ? colorIdRaw : "",
            VALID_HEX_RE.test(colorHexRaw) ? colorHexRaw : "#6D28D9",
            text,
            toSafeTimestamp(raw?.createdAtMs, now),
          ],
        );
        counts.collabChat += 1;
      }

      await conn.commit();
      res.json({ ok: true, imported: counts });
    } catch (err) {
      await conn.rollback();
      console.error("[MySQL] POST /api/db/admin/import error:", err);
      res.status(500).json({ ok: false, error: "Failed to import snapshot into MySQL." });
    } finally {
      conn.release();
    }
  });

  // 7b) Admin-Only Fuse Coin Balances & Award Coins (Avatar Store)
  app.get("/api/db/admin/user-coins", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        ok: false,
        error: "Hostinger MySQL is not connected yet.",
      });
      return;
    }

    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    if (!isVerifiedAdminUser(authUser)) {
      res.status(403).json({
        ok: false,
        error: "Verified Firebase Admin account required.",
      });
      return;
    }

    try {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT user_id, payload_json
           FROM user_progress
          WHERE bucket_id = 'wbr_cosmetics'`,
      );
      const balances: Record<string, number> = {};
      for (const r of rows) {
        const uid = String(r.user_id || "").trim();
        if (!uid) continue;
        try {
          const parsed =
            typeof r.payload_json === "string"
              ? JSON.parse(r.payload_json)
              : r.payload_json;
          const rawCoins = Number(parsed?.coins);
          if (Number.isFinite(rawCoins) && rawCoins >= 0) {
            balances[uid] = Math.floor(rawCoins);
          }
        } catch {
          // Ignore malformed row
        }
      }
      res.json({ ok: true, balances });
    } catch (err) {
      console.error("[MySQL] GET /api/db/admin/user-coins error:", err);
      res.status(500).json({ ok: false, error: "Failed to load user coin balances." });
    }
  });

  app.post("/api/db/admin/award-coins", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        ok: false,
        error: "Hostinger MySQL is not connected yet.",
      });
      return;
    }

    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    if (!isVerifiedAdminUser(authUser)) {
      res.status(403).json({
        ok: false,
        error: "Verified Firebase Admin account required to award Fuse Coins.",
      });
      return;
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const rawAmount = Number(body.amount);
    if (
      !Number.isFinite(rawAmount) ||
      !Number.isInteger(rawAmount) ||
      rawAmount < 1 ||
      rawAmount > 1_000_000
    ) {
      res.status(400).json({
        ok: false,
        error: "Amount must be a whole number between 1 and 1,000,000.",
      });
      return;
    }
    const amount = rawAmount;

    const rawUid = typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";
    const explicitUid =
      rawUid && !rawUid.startsWith("streamkey_") && isValidId(rawUid, 128) ? rawUid : "";
    const cleanHandle = sanitizeTikTokHandle(body.tiktokHandle);
    const note =
      typeof body.note === "string"
        ? body.note.trim().slice(0, 120)
        : "";

    if (!explicitUid && !cleanHandle) {
      res.status(400).json({
        ok: false,
        error: "A valid registered user or @TikTok handle is required.",
      });
      return;
    }

    const now = Date.now();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      let resolvedUid = explicitUid;
      let resolvedName =
        typeof body.displayName === "string" && body.displayName.trim()
          ? sanitizeDisplayName(body.displayName)
          : "";
      let resolvedHandle = cleanHandle;

      if (resolvedUid) {
        const [uRows] = await conn.query<RowDataPacket[]>(
          `SELECT display_name, linked_tiktok_handle
             FROM users
            WHERE user_id = ?
            LIMIT 1`,
          [resolvedUid],
        );
        const [rRows] = await conn.query<RowDataPacket[]>(
          `SELECT display_name, linked_tiktok_handle
             FROM registered_users
            WHERE user_id = ?
            LIMIT 1`,
          [resolvedUid],
        );
        if (uRows.length === 0 && rRows.length === 0 && !resolvedName) {
          resolvedName = "Player";
        } else {
          resolvedName =
            sanitizeDisplayName(
              rRows[0]?.display_name || uRows[0]?.display_name || resolvedName,
            );
          resolvedHandle =
            sanitizeTikTokHandle(
              rRows[0]?.linked_tiktok_handle || uRows[0]?.linked_tiktok_handle || resolvedHandle,
            );
        }
      } else if (cleanHandle) {
        const [uRows] = await conn.query<RowDataPacket[]>(
          `SELECT user_id, display_name, linked_tiktok_handle
             FROM users
            WHERE LOWER(linked_tiktok_handle) = ?
            LIMIT 1`,
          [cleanHandle.toLowerCase()],
        );
        const [rRows] = await conn.query<RowDataPacket[]>(
          `SELECT user_id, display_name, linked_tiktok_handle
             FROM registered_users
            WHERE LOWER(linked_tiktok_handle) = ?
            LIMIT 1`,
          [cleanHandle.toLowerCase()],
        );
        const matched = uRows[0] || rRows[0];
        if (matched && isValidId(matched.user_id, 128)) {
          resolvedUid = String(matched.user_id);
          resolvedName = sanitizeDisplayName(matched.display_name || cleanHandle.replace(/^@+/, ""));
          resolvedHandle = sanitizeTikTokHandle(matched.linked_tiktok_handle || cleanHandle);
        }
      }

      if (resolvedUid) {
        await conn.execute(
          `INSERT IGNORE INTO users (user_id, display_name, linked_tiktok_handle, preferred_language, dark_mode, created_at, updated_at)
           VALUES (?, ?, ?, 'en', 1, ?, ?)`,
          [resolvedUid, resolvedName || "Player", resolvedHandle, now, now],
        );

        const [pRows] = await conn.query<RowDataPacket[]>(
          `SELECT payload_json
             FROM user_progress
            WHERE user_id = ? AND bucket_id = 'wbr_cosmetics'
            LIMIT 1
            FOR UPDATE`,
          [resolvedUid],
        );

        let existingPayload: Record<string, unknown> | null = null;
        if (pRows.length > 0) {
          try {
            const parsed =
              typeof pRows[0].payload_json === "string"
                ? JSON.parse(pRows[0].payload_json)
                : pRows[0].payload_json;
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
              existingPayload = parsed as Record<string, unknown>;
            }
          } catch {
            existingPayload = null;
          }
        }

        const baseUnlocked = [
          "hat:none",
          "trail:none",
          "elimEffect:classic_sparks",
          "tombstone:classic_stone",
        ];
        const prevCoinsRaw = Number(existingPayload?.coins);
        const previousCoins =
          Number.isFinite(prevCoinsRaw) && prevCoinsRaw >= 0
            ? Math.floor(prevCoinsRaw)
            : 450;
        const newCoins = Math.min(10_000_000, previousCoins + amount);
        const existingUnlocked = Array.isArray(existingPayload?.unlockedCosmetics)
          ? existingPayload!.unlockedCosmetics.filter(
              (k): k is string => typeof k === "string" && k.length > 0,
            )
          : [];
        const cleanLoadout =
          sanitizeShortFuseLoadout(existingPayload?.loadout) || {
            hat: "none",
            trail: "none",
            elimEffect: "classic_sparks",
            tombstone: "classic_stone",
          };
        const prevUpdated = Number(existingPayload?.updatedAt || 0);
        const nextUpdatedAt = Math.max(now, prevUpdated + 1);
        const nextCosmetics: Record<string, unknown> = {
          coins: newCoins,
          unlockedCosmetics: Array.from(
            new Set([
              ...baseUnlocked,
              ...existingUnlocked,
              `hat:${cleanLoadout.hat}`,
              `trail:${cleanLoadout.trail}`,
              `elimEffect:${cleanLoadout.elimEffect}`,
              `tombstone:${cleanLoadout.tombstone || "classic_stone"}`,
            ]),
          ),
          loadout: cleanLoadout,
          updatedAt: nextUpdatedAt,
        };

        await conn.execute(
          `INSERT INTO user_progress (user_id, bucket_id, payload_json, created_at, updated_at)
           VALUES (?, 'wbr_cosmetics', ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             payload_json = VALUES(payload_json),
             updated_at = VALUES(updated_at)`,
          [resolvedUid, JSON.stringify(nextCosmetics), now, now],
        );

        await conn.commit();
        res.json({
          ok: true,
          mode: "user_wallet",
          targetUserId: resolvedUid,
          displayName: resolvedName || "Player",
          tiktokHandle: resolvedHandle,
          previousCoins,
          newCoins,
          awardedAmount: amount,
          updatedAt: nextUpdatedAt,
          cosmetics: nextCosmetics,
        });
        return;
      }

      // Fallback for a @TikTok handle that hasn't linked a website account yet:
      // credit interactive_viewer_credits so coins auto-claim once they link their handle.
      const handleLower = cleanHandle.toLowerCase();
      const [cRows] = await conn.query<RowDataPacket[]>(
        `SELECT total_points, games_json, earned_fuse_coins, claimed_fuse_coins, recent_events_json, display_name
           FROM interactive_viewer_credits
          WHERE tiktok_handle = ?
          FOR UPDATE`,
        [handleLower],
      );

      let prevEarned = 0;
      let prevClaimed = 0;
      let totalPoints = 0;
      let gamesJson = "{}";
      let recentEvents: Array<Record<string, unknown>> = [];
      let creditName = cleanHandle.replace(/^@+/, "");

      if (cRows.length > 0) {
        prevEarned = Math.max(0, Number(cRows[0].earned_fuse_coins) || 0);
        prevClaimed = Math.max(0, Number(cRows[0].claimed_fuse_coins) || 0);
        totalPoints = Math.max(0, Number(cRows[0].total_points) || 0);
        gamesJson = String(cRows[0].games_json || "{}");
        creditName = sanitizeDisplayName(cRows[0].display_name || creditName);
        try {
          const parsedEvents = JSON.parse(String(cRows[0].recent_events_json || "[]"));
          if (Array.isArray(parsedEvents)) recentEvents = parsedEvents;
        } catch {
          recentEvents = [];
        }
      }

      const nextEarned = Math.min(10_000_000, prevEarned + amount);
      const nextUnclaimed = Math.max(0, nextEarned - prevClaimed);
      recentEvents.unshift({
        gameId: "wbr",
        points: 0,
        coins: amount,
        timestamp: now,
        note: note || "Admin Coin Award",
      });
      const trimmedEvents = recentEvents.slice(0, 25);

      await conn.execute(
        `INSERT INTO interactive_viewer_credits
           (tiktok_handle, display_name, avatar_url, total_points, games_json, earned_fuse_coins, claimed_fuse_coins, claimed_by_uid, recent_events_json, created_at, updated_at)
         VALUES (?, ?, '', ?, ?, ?, ?, '', ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           earned_fuse_coins = VALUES(earned_fuse_coins),
           recent_events_json = VALUES(recent_events_json),
           updated_at = VALUES(updated_at)`,
        [
          handleLower,
          creditName,
          totalPoints,
          gamesJson,
          nextEarned,
          prevClaimed,
          JSON.stringify(trimmedEvents),
          now,
          now,
        ],
      );

      await conn.commit();
      res.json({
        ok: true,
        mode: "pending_tiktok_handle",
        targetUserId: null,
        displayName: creditName,
        tiktokHandle: cleanHandle,
        previousCoins: Math.max(0, prevEarned - prevClaimed),
        newCoins: nextUnclaimed,
        awardedAmount: amount,
        updatedAt: now,
        cosmetics: null,
      });
    } catch (err) {
      await conn.rollback();
      console.error("[MySQL] POST /api/db/admin/award-coins error:", err);
      res.status(500).json({ ok: false, error: "Failed to award Fuse Coins." });
    } finally {
      conn.release();
    }
  });

  // 7c) Admin-Only Avatar Cosmetics Management (Give & Equip Items on Any Player)
  app.get("/api/db/admin/user-cosmetics", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        ok: false,
        error: "Hostinger MySQL is not connected yet.",
      });
      return;
    }

    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    if (!isVerifiedAdminUser(authUser)) {
      res.status(403).json({
        ok: false,
        error: "Verified Firebase Admin account required.",
      });
      return;
    }

    try {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT user_id, payload_json, updated_at
           FROM user_progress
          WHERE bucket_id = 'wbr_cosmetics'`,
      );
      const [ruRows] = await pool.query<RowDataPacket[]>(
        `SELECT user_id, short_fuse_loadout_json, updated_at
           FROM registered_users`,
      );

      const cosmeticsByUid: Record<
        string,
        {
          coins: number;
          unlockedCosmetics: string[];
          loadout: MysqlShortFuseLoadout;
          updatedAt: number;
        }
      > = {};

      for (const r of rows) {
        const uid = String(r.user_id || "").trim();
        if (!uid) continue;
        try {
          const parsed =
            typeof r.payload_json === "string"
              ? JSON.parse(r.payload_json)
              : r.payload_json;
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) continue;
          const rawCoins = Number(parsed.coins);
          const coins =
            Number.isFinite(rawCoins) && rawCoins >= 0 ? Math.floor(rawCoins) : 450;
          const cleanLoadout =
            sanitizeShortFuseLoadout(parsed.loadout) || {
              hat: "none",
              trail: "none",
              elimEffect: "classic_sparks",
              tombstone: "classic_stone",
            };
          const unlocked = Array.isArray(parsed.unlockedCosmetics)
            ? parsed.unlockedCosmetics.filter(
                (k: unknown): k is string => typeof k === "string" && isValidCosmeticKey(k),
              )
            : [];
          const unlockedSet = new Set<string>([
            "hat:none",
            "trail:none",
            "elimEffect:classic_sparks",
            "tombstone:classic_stone",
            ...unlocked,
            `hat:${cleanLoadout.hat}`,
            `trail:${cleanLoadout.trail}`,
            `elimEffect:${cleanLoadout.elimEffect}`,
            `tombstone:${cleanLoadout.tombstone || "classic_stone"}`,
          ]);
          const updatedAt = Math.max(
            Number(parsed.updatedAt || 0),
            Number(r.updated_at || 0),
          );
          cosmeticsByUid[uid] = {
            coins,
            unlockedCosmetics: Array.from(unlockedSet),
            loadout: cleanLoadout,
            updatedAt,
          };
        } catch {
          // Ignore malformed row
        }
      }

      for (const ru of ruRows) {
        const uid = String(ru.user_id || "").trim();
        if (!uid) continue;
        const ruLoadout = sanitizeShortFuseLoadout(ru.short_fuse_loadout_json);
        if (!ruLoadout) continue;
        const existing = cosmeticsByUid[uid];
        if (!existing) {
          cosmeticsByUid[uid] = {
            coins: 450,
            unlockedCosmetics: Array.from(
              new Set([
                "hat:none",
                "trail:none",
                "elimEffect:classic_sparks",
                "tombstone:classic_stone",
                `hat:${ruLoadout.hat}`,
                `trail:${ruLoadout.trail}`,
                `elimEffect:${ruLoadout.elimEffect}`,
                `tombstone:${ruLoadout.tombstone || "classic_stone"}`,
              ]),
            ),
            loadout: ruLoadout,
            updatedAt: Number(ru.updated_at || 0),
          };
        } else if (
          isDefaultShortFuseLoadout(existing.loadout) &&
          !isDefaultShortFuseLoadout(ruLoadout)
        ) {
          existing.loadout = ruLoadout;
          existing.unlockedCosmetics = Array.from(
            new Set([
              ...existing.unlockedCosmetics,
              `hat:${ruLoadout.hat}`,
              `trail:${ruLoadout.trail}`,
              `elimEffect:${ruLoadout.elimEffect}`,
              `tombstone:${ruLoadout.tombstone || "classic_stone"}`,
            ]),
          );
        }
      }

      res.setHeader("Cache-Control", "no-store");
      res.json({ ok: true, cosmeticsByUid });
    } catch (err) {
      console.error("[MySQL] GET /api/db/admin/user-cosmetics error:", err);
      res.status(500).json({ ok: false, error: "Failed to load user cosmetics." });
    }
  });

  app.post("/api/db/admin/manage-cosmetics", async (req, res) => {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        ok: false,
        error: "Hostinger MySQL is not connected yet.",
      });
      return;
    }

    const authUser = await requireAuthUser(req, res);
    if (!authUser) return;
    if (!isVerifiedAdminUser(authUser)) {
      res.status(403).json({
        ok: false,
        error: "Verified Firebase Admin account required to manage avatar items.",
      });
      return;
    }

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const rawUid = typeof body.targetUserId === "string" ? body.targetUserId.trim() : "";
    const explicitUid =
      rawUid && !rawUid.startsWith("streamkey_") && isValidId(rawUid, 128) ? rawUid : "";
    const cleanHandle = sanitizeTikTokHandle(body.tiktokHandle);
    const grantAll = Boolean(body.grantAll);

    const rawGrantKeys: unknown[] = Array.isArray(body.grantKeys) ? body.grantKeys : [];
    const validGrantKeys: string[] = [];
    for (const k of rawGrantKeys.slice(0, 100)) {
      if (typeof k === "string" && isValidCosmeticKey(k)) {
        validGrantKeys.push(k);
      }
    }

    const rawEquip =
      body.equipLoadout && typeof body.equipLoadout === "object" && !Array.isArray(body.equipLoadout)
        ? (body.equipLoadout as Record<string, unknown>)
        : null;
    const equipPatch: Partial<MysqlShortFuseLoadout> = {};
    if (rawEquip) {
      if (typeof rawEquip.hat === "string") {
        if (!ALLOWED_SHORT_FUSE_HATS.has(rawEquip.hat)) {
          res.status(400).json({ ok: false, error: "Invalid hat item ID." });
          return;
        }
        equipPatch.hat = rawEquip.hat;
      }
      if (typeof rawEquip.trail === "string") {
        if (!ALLOWED_SHORT_FUSE_TRAILS.has(rawEquip.trail)) {
          res.status(400).json({ ok: false, error: "Invalid trail item ID." });
          return;
        }
        equipPatch.trail = rawEquip.trail;
      }
      if (typeof rawEquip.elimEffect === "string") {
        if (!ALLOWED_SHORT_FUSE_ELIMS.has(rawEquip.elimEffect)) {
          res.status(400).json({ ok: false, error: "Invalid KO effect ID." });
          return;
        }
        equipPatch.elimEffect = rawEquip.elimEffect;
      }
      if (typeof rawEquip.tombstone === "string") {
        if (!ALLOWED_SHORT_FUSE_TOMBSTONES.has(rawEquip.tombstone)) {
          res.status(400).json({ ok: false, error: "Invalid tombstone item ID." });
          return;
        }
        equipPatch.tombstone = rawEquip.tombstone;
      }
    }

    const hasEquipChange = Object.keys(equipPatch).length > 0;
    if (!grantAll && validGrantKeys.length === 0 && !hasEquipChange) {
      res.status(400).json({
        ok: false,
        error: "Specify at least one avatar item to give or equip.",
      });
      return;
    }

    if (!explicitUid && !cleanHandle) {
      res.status(400).json({
        ok: false,
        error: "A valid registered user or @TikTok handle is required.",
      });
      return;
    }

    const now = Date.now();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      let resolvedUid = explicitUid;
      let resolvedName =
        typeof body.displayName === "string" && body.displayName.trim()
          ? sanitizeDisplayName(body.displayName)
          : "";
      let resolvedHandle = cleanHandle;
      let resolvedAvatar = "";
      let resolvedProvider = "site";
      let mode: "user_account" | "tiktok_handle_profile" = "user_account";

      if (resolvedUid) {
        const [uRows] = await conn.query<RowDataPacket[]>(
          `SELECT display_name, linked_tiktok_handle, avatar_url
             FROM users
            WHERE user_id = ?
            LIMIT 1`,
          [resolvedUid],
        );
        const [rRows] = await conn.query<RowDataPacket[]>(
          `SELECT display_name, linked_tiktok_handle, avatar_url, auth_provider
             FROM registered_users
            WHERE user_id = ?
            LIMIT 1`,
          [resolvedUid],
        );
        resolvedName = sanitizeDisplayName(
          rRows[0]?.display_name || uRows[0]?.display_name || resolvedName || "Player",
        );
        resolvedHandle = sanitizeTikTokHandle(
          rRows[0]?.linked_tiktok_handle || uRows[0]?.linked_tiktok_handle || resolvedHandle,
        );
        resolvedAvatar = sanitizeAvatarUrl(
          rRows[0]?.avatar_url || uRows[0]?.avatar_url,
          resolvedHandle,
        );
        resolvedProvider = sanitizeProvider(rRows[0]?.auth_provider, "email");
      } else if (cleanHandle) {
        const [rRows] = await conn.query<RowDataPacket[]>(
          `SELECT user_id, display_name, linked_tiktok_handle, avatar_url, auth_provider
             FROM registered_users
            WHERE LOWER(linked_tiktok_handle) = ?
            ORDER BY CASE WHEN user_id LIKE 'tiktok_%' THEN 1 ELSE 0 END ASC, updated_at DESC
            LIMIT 1`,
          [cleanHandle.toLowerCase()],
        );
        const [uRows] = await conn.query<RowDataPacket[]>(
          `SELECT user_id, display_name, linked_tiktok_handle, avatar_url
             FROM users
            WHERE LOWER(linked_tiktok_handle) = ?
            ORDER BY CASE WHEN user_id LIKE 'tiktok_%' THEN 1 ELSE 0 END ASC, updated_at DESC
            LIMIT 1`,
          [cleanHandle.toLowerCase()],
        );
        const matched = rRows[0] || uRows[0];
        if (matched && isValidId(matched.user_id, 128)) {
          resolvedUid = String(matched.user_id);
          resolvedName = sanitizeDisplayName(
            matched.display_name || cleanHandle.replace(/^@+/, ""),
          );
          resolvedHandle = sanitizeTikTokHandle(matched.linked_tiktok_handle || cleanHandle);
          resolvedAvatar = sanitizeAvatarUrl(matched.avatar_url, resolvedHandle);
          resolvedProvider = sanitizeProvider(rRows[0]?.auth_provider, "email");
          if (resolvedUid.startsWith("tiktok_")) {
            mode = "tiktok_handle_profile";
          }
        } else {
          // Create a handle-bound profile so even an unregistered TikTok viewer immediately wears their gear live
          resolvedUid = makeHandleProfileUserId(cleanHandle);
          resolvedName = sanitizeDisplayName(resolvedName || cleanHandle.replace(/^@+/, ""));
          resolvedHandle = cleanHandle;
          resolvedAvatar = sanitizeAvatarUrl("", cleanHandle);
          resolvedProvider = "site";
          mode = "tiktok_handle_profile";
        }
      }

      await conn.execute(
        `INSERT IGNORE INTO users (user_id, display_name, linked_tiktok_handle, avatar_url, preferred_language, dark_mode, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'en', 1, ?, ?)`,
        [resolvedUid, resolvedName || "Player", resolvedHandle, resolvedAvatar, now, now],
      );

      const [pRows] = await conn.query<RowDataPacket[]>(
        `SELECT payload_json
           FROM user_progress
          WHERE user_id = ? AND bucket_id = 'wbr_cosmetics'
          LIMIT 1
          FOR UPDATE`,
        [resolvedUid],
      );

      let existingPayload: Record<string, unknown> | null = null;
      if (pRows.length > 0) {
        try {
          const parsed =
            typeof pRows[0].payload_json === "string"
              ? JSON.parse(pRows[0].payload_json)
              : pRows[0].payload_json;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            existingPayload = parsed as Record<string, unknown>;
          }
        } catch {
          existingPayload = null;
        }
      }

      const [existingRuRows] = await conn.query<RowDataPacket[]>(
        `SELECT short_fuse_loadout_json FROM registered_users WHERE user_id = ? LIMIT 1 FOR UPDATE`,
        [resolvedUid],
      );
      const existingRuLoadout = sanitizeShortFuseLoadout(
        existingRuRows[0]?.short_fuse_loadout_json,
      );

      const baseUnlocked = [
        "hat:none",
        "trail:none",
        "elimEffect:classic_sparks",
        "tombstone:classic_stone",
      ];
      const prevCoinsRaw = Number(existingPayload?.coins);
      const coins =
        Number.isFinite(prevCoinsRaw) && prevCoinsRaw >= 0 ? Math.floor(prevCoinsRaw) : 450;

      const existingUnlocked = Array.isArray(existingPayload?.unlockedCosmetics)
        ? existingPayload!.unlockedCosmetics.filter(
            (k): k is string => typeof k === "string" && isValidCosmeticKey(k),
          )
        : [];

      const existingLoadout =
        sanitizeShortFuseLoadout(existingPayload?.loadout) ||
        existingRuLoadout || {
          hat: "none",
          trail: "none",
          elimEffect: "classic_sparks",
          tombstone: "classic_stone",
        };

      const nextLoadout: MysqlShortFuseLoadout = {
        hat: equipPatch.hat ?? existingLoadout.hat,
        trail: equipPatch.trail ?? existingLoadout.trail,
        elimEffect: equipPatch.elimEffect ?? existingLoadout.elimEffect,
        tombstone: equipPatch.tombstone ?? existingLoadout.tombstone ?? "classic_stone",
      };

      const unlockedSet = new Set<string>([
        ...baseUnlocked,
        ...existingUnlocked,
        ...(grantAll ? getAllValidCosmeticKeys() : []),
        ...validGrantKeys,
        `hat:${nextLoadout.hat}`,
        `trail:${nextLoadout.trail}`,
        `elimEffect:${nextLoadout.elimEffect}`,
        `tombstone:${nextLoadout.tombstone || "classic_stone"}`,
      ]);

      const prevUpdated = Number(existingPayload?.updatedAt || 0);
      // Stamp strictly newer than previous value so the player's open tabs immediately adopt admin changes
      const nextUpdatedAt = Math.max(now, prevUpdated + 1000);
      const nextCosmetics = {
        coins,
        unlockedCosmetics: Array.from(unlockedSet),
        loadout: nextLoadout,
        updatedAt: nextUpdatedAt,
      };

      await conn.execute(
        `INSERT INTO user_progress (user_id, bucket_id, payload_json, created_at, updated_at)
         VALUES (?, 'wbr_cosmetics', ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           payload_json = VALUES(payload_json),
           updated_at = VALUES(updated_at)`,
        [resolvedUid, JSON.stringify(nextCosmetics), now, now],
      );

      await conn.execute(
        `INSERT INTO registered_users
           (user_id, display_name, tiktok_connected, linked_tiktok_handle, avatar_url, auth_provider, short_fuse_loadout_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           short_fuse_loadout_json = VALUES(short_fuse_loadout_json),
           updated_at = VALUES(updated_at)`,
        [
          resolvedUid,
          resolvedName || "Player",
          resolvedHandle ? 1 : 0,
          resolvedHandle,
          resolvedAvatar,
          resolvedProvider,
          JSON.stringify(nextLoadout),
          now,
          now,
        ],
      );

      await conn.commit();
      res.json({
        ok: true,
        mode,
        targetUserId: resolvedUid,
        displayName: resolvedName || "Player",
        tiktokHandle: resolvedHandle,
        loadout: nextLoadout,
        cosmetics: nextCosmetics,
        updatedAt: nextUpdatedAt,
      });
    } catch (err) {
      await conn.rollback();
      console.error("[MySQL] POST /api/db/admin/manage-cosmetics error:", err);
      res.status(500).json({ ok: false, error: "Failed to update player avatar items." });
    } finally {
      conn.release();
    }
  });

  // ---------------------------------------------------------------------------
  // Global Interactive All-Time Scoreboards (Hostinger MySQL)
  // ---------------------------------------------------------------------------
  app.get("/api/db/interactive-all-time", async (req: Request, res: Response) => {
    const pool = await requirePool(res);
    if (!pool) return;

    const rawGameId = normalizeInteractiveGameId(req.query.gameId);
    try {
      let rows: RowDataPacket[] = [];
      if (rawGameId) {
        if (!ALLOWED_INTERACTIVE_GAMES.has(rawGameId)) {
          res.status(400).json({ ok: false, error: "Invalid interactive gameId" });
          return;
        }
        const [result] = await pool.query<RowDataPacket[]>(
          `SELECT game_id, player_key, display_name, avatar_url, wins, points, best_score, rounds_scored, last_active_at
             FROM interactive_all_time
            WHERE game_id = ?
            ORDER BY points DESC, wins DESC, last_active_at DESC
            LIMIT 120`,
          [rawGameId],
        );
        rows = result;
      } else {
        const [result] = await pool.query<RowDataPacket[]>(
          `SELECT game_id, player_key, display_name, avatar_url, wins, points, best_score, rounds_scored, last_active_at
             FROM interactive_all_time
            ORDER BY last_active_at DESC
            LIMIT 1500`,
        );
        rows = result;
      }

      const games: Record<
        string,
        Record<
          string,
          {
            key: string;
            name: string;
            avatarUrl?: string;
            wins: number;
            points: number;
            bestScore: number;
            roundsScored: number;
            lastActiveAt: number;
          }
        >
      > = {};

      for (const r of rows) {
        const gid = String(r.game_id || "");
        const pkey = String(r.player_key || "");
        if (!gid || !pkey) continue;
        if (!games[gid]) games[gid] = {};
        const avatar = typeof r.avatar_url === "string" && r.avatar_url.trim() ? r.avatar_url.trim() : undefined;
        games[gid][pkey] = {
          key: pkey,
          name: String(r.display_name || pkey),
          ...(avatar ? { avatarUrl: avatar } : {}),
          wins: Math.max(0, Number(r.wins) || 0),
          points: Math.max(0, Number(r.points) || 0),
          bestScore: Math.max(0, Number(r.best_score) || 0),
          roundsScored: Math.max(0, Number(r.rounds_scored) || 0),
          lastActiveAt: Number(r.last_active_at) || Date.now(),
        };
      }

      res.json({ ok: true, games, updatedAt: Date.now() });
    } catch (err) {
      console.error("[MySQL] GET /api/db/interactive-all-time error:", err);
      res.status(500).json({ ok: false, error: "Failed to load All-Time scoreboards" });
    }
  });

  app.post("/api/db/interactive-all-time/record", async (req: Request, res: Response) => {
    const pool = await requirePool(res);
    if (!pool) return;

    const body = req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : {};
    const gameId = normalizeInteractiveGameId(body.gameId);
    if (!ALLOWED_INTERACTIVE_GAMES.has(gameId)) {
      res.status(400).json({ ok: false, error: "Invalid interactive gameId" });
      return;
    }

    const rawEntries = Array.isArray(body.entries)
      ? body.entries.slice(0, 40)
      : [
          {
            playerName: body.playerName,
            pointsEarned: body.pointsEarned,
            winsEarned: body.winsEarned,
            avatarUrl: body.avatarUrl,
          },
        ];

    const now = Date.now();
    let recorded = 0;

    try {
      for (const item of rawEntries) {
        if (!item || typeof item !== "object") continue;
        const rec = item as Record<string, unknown>;
        const rawName = String(rec.playerName || "").trim();
        const playerKey = rawName.replace(/^@+/, "").toLowerCase().slice(0, 80);
        if (!playerKey) continue;
        const displayName = (rawName.replace(/^@+/, "") || rawName).slice(0, 60);
        const pointsEarned = Math.max(0, Math.min(25000, Math.floor(Number(rec.pointsEarned) || 0)));
        const winsEarned = Math.max(0, Math.min(5, Math.floor(Number(rec.winsEarned) || 0)));
        if (pointsEarned <= 0 && winsEarned <= 0) continue;

        const rawAvatar = typeof rec.avatarUrl === "string" ? rec.avatarUrl.trim().slice(0, 512) : "";
        const avatarUrl =
          rawAvatar &&
          !rawAvatar.startsWith("data:") &&
          !rawAvatar.includes("dicebear.com") &&
          (/^(https:\/\/[^ ]+|\/api\/tiktok\/avatar\/[a-z0-9_.-]+)$/i.test(rawAvatar))
            ? rawAvatar
            : "";

        await pool.execute(
          `INSERT INTO interactive_all_time
             (game_id, player_key, display_name, avatar_url, wins, points, best_score, rounds_scored, last_active_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             display_name = VALUES(display_name),
             avatar_url = IF(VALUES(avatar_url) != '', VALUES(avatar_url), avatar_url),
             wins = wins + VALUES(wins),
             points = points + VALUES(points),
             best_score = GREATEST(best_score, VALUES(best_score)),
             rounds_scored = rounds_scored + 1,
             last_active_at = GREATEST(last_active_at, VALUES(last_active_at)),
             updated_at = VALUES(updated_at)`,
          [
            gameId,
            playerKey,
            displayName,
            avatarUrl,
            winsEarned,
            pointsEarned,
            pointsEarned,
            1,
            now,
            now,
          ],
        );
        recorded += 1;
      }

      res.json({ ok: true, recorded });
    } catch (err) {
      console.error("[MySQL] POST /api/db/interactive-all-time/record error:", err);
      res.status(500).json({ ok: false, error: "Failed to save All-Time score" });
    }
  });

  app.post("/api/db/interactive-all-time/reset", async (req: Request, res: Response) => {
    const user = await requireAuth(req, res);
    if (!user) return;
    const pool = await requirePool(res);
    if (!pool) return;

    const body = req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : {};
    const gameId = normalizeInteractiveGameId(body.gameId);

    try {
      if (gameId && gameId !== "all") {
        if (!ALLOWED_INTERACTIVE_GAMES.has(gameId)) {
          res.status(400).json({ ok: false, error: "Invalid interactive gameId" });
          return;
        }
        await pool.execute(`DELETE FROM interactive_all_time WHERE game_id = ?`, [gameId]);
      } else {
        if (!isVerifiedAdminUser(user)) {
          res.status(403).json({ ok: false, error: "Admin privileges required to reset all games" });
          return;
        }
        await pool.execute(`DELETE FROM interactive_all_time`);
      }
      res.json({ ok: true });
    } catch (err) {
      console.error("[MySQL] POST /api/db/interactive-all-time/reset error:", err);
      res.status(500).json({ ok: false, error: "Failed to reset All-Time scoreboard" });
    }
  });

  // ---------------------------------------------------------------------------
  // Interactive Viewer Points & Short Fuse Coin Wallet (Hostinger MySQL)
  // ---------------------------------------------------------------------------
  app.post("/api/db/interactive/credit", async (req: Request, res: Response) => {
    const pool = await requirePool(res);
    if (!pool) return;

    const body = req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : {};
    const rawHandle = String(body.tiktokHandle || "").trim();
    const cleaned = rawHandle.replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 39);
    if (!cleaned) {
      res.status(400).json({ ok: false, error: "Missing valid TikTok handle" });
      return;
    }
    const normalizedHandle = `@${cleaned}`;

    const gameId = normalizeInteractiveGameId(body.gameId);
    if (!ALLOWED_INTERACTIVE_GAMES.has(gameId)) {
      res.status(400).json({ ok: false, error: "Invalid interactive gameId" });
      return;
    }

    const pointsEarned = Math.max(0, Math.min(25000, Math.floor(Number(body.pointsEarned) || 0)));
    const fuseCoinsEarned = Math.max(0, Math.min(500, Math.floor(Number(body.fuseCoinsEarned) || 0)));
    if (pointsEarned <= 0 && fuseCoinsEarned <= 0) {
      res.json({ ok: true, skipped: true });
      return;
    }

    const displayName = sanitizeDisplayName(body.displayName || cleaned);
    const rawAvatar = typeof body.avatarUrl === "string" ? body.avatarUrl.trim().slice(0, 512) : "";
    const avatarUrl =
      rawAvatar &&
      !rawAvatar.startsWith("data:") &&
      (/^(https:\/\/[^ ]+|\/api\/tiktok\/avatar\/[a-z0-9_.-]+)$/i.test(rawAvatar))
        ? rawAvatar
        : "";
    const note = typeof body.note === "string" ? body.note.trim().slice(0, 120) : "";
    const now = Date.now();

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT total_points, games_json, earned_fuse_coins, claimed_fuse_coins, claimed_by_uid, recent_events_json, display_name, avatar_url
           FROM interactive_viewer_credits
          WHERE tiktok_handle = ?
          FOR UPDATE`,
        [normalizedHandle],
      );

      let totalPoints = pointsEarned;
      let earnedCoins = fuseCoinsEarned;
      let claimedCoins = 0;
      let claimedByUid = "";
      let gamesMap: Record<
        string,
        {
          gameId: string;
          points: number;
          roundsScored: number;
          bestSingleScore: number;
          lastPlayedAt: number;
        }
      > = {};
      let recentEvents: Array<{
        gameId: string;
        points: number;
        coins?: number;
        timestamp: number;
        note?: string;
      }> = [];

      if (rows.length > 0) {
        const existing = rows[0];
        totalPoints = Math.max(0, Number(existing.total_points) || 0) + pointsEarned;
        earnedCoins = Math.max(0, Number(existing.earned_fuse_coins) || 0) + fuseCoinsEarned;
        claimedCoins = Math.max(0, Number(existing.claimed_fuse_coins) || 0);
        claimedByUid = String(existing.claimed_by_uid || "");
        try {
          const parsedGames = JSON.parse(String(existing.games_json || "{}"));
          if (parsedGames && typeof parsedGames === "object") {
            gamesMap = parsedGames;
          }
        } catch {
          gamesMap = {};
        }
        try {
          const parsedEvents = JSON.parse(String(existing.recent_events_json || "[]"));
          if (Array.isArray(parsedEvents)) {
            recentEvents = parsedEvents;
          }
        } catch {
          recentEvents = [];
        }
      }

      const prevGame = gamesMap[gameId];
      gamesMap[gameId] = {
        gameId,
        points: (prevGame?.points || 0) + pointsEarned,
        roundsScored: (prevGame?.roundsScored || 0) + 1,
        bestSingleScore: Math.max(prevGame?.bestSingleScore || 0, pointsEarned),
        lastPlayedAt: now,
      };

      recentEvents = [
        {
          gameId,
          points: pointsEarned,
          ...(fuseCoinsEarned > 0 ? { coins: fuseCoinsEarned } : {}),
          timestamp: now,
          ...(note ? { note } : {}),
        },
        ...recentEvents,
      ].slice(0, 30);

      await conn.execute(
        `INSERT INTO interactive_viewer_credits
           (tiktok_handle, display_name, avatar_url, total_points, games_json, earned_fuse_coins, claimed_fuse_coins, claimed_by_uid, recent_events_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           display_name = IF(VALUES(display_name) != '', VALUES(display_name), display_name),
           avatar_url = IF(VALUES(avatar_url) != '', VALUES(avatar_url), avatar_url),
           total_points = VALUES(total_points),
           games_json = VALUES(games_json),
           earned_fuse_coins = VALUES(earned_fuse_coins),
           recent_events_json = VALUES(recent_events_json),
           updated_at = VALUES(updated_at)`,
        [
          normalizedHandle,
          displayName,
          avatarUrl,
          totalPoints,
          JSON.stringify(gamesMap),
          earnedCoins,
          claimedCoins,
          claimedByUid,
          JSON.stringify(recentEvents),
          now,
        ],
      );

      await conn.commit();
      res.json({
        ok: true,
        tiktokHandle: normalizedHandle,
        totalPoints,
        earnedFuseCoins: earnedCoins,
        unclaimedFuseCoins: Math.max(0, earnedCoins - claimedCoins),
      });
    } catch (err) {
      await conn.rollback();
      console.error("[MySQL] POST /api/db/interactive/credit error:", err);
      res.status(500).json({ ok: false, error: "Failed to credit viewer points" });
    } finally {
      conn.release();
    }
  });

  app.get("/api/db/me/wallet", async (req: Request, res: Response) => {
    const user = await requireAuth(req, res);
    if (!user) return;
    const pool = await requirePool(res);
    if (!pool) return;

    try {
      const [uRows] = await pool.query<RowDataPacket[]>(
        `SELECT linked_tiktok_handle FROM users WHERE user_id = ? LIMIT 1`,
        [user.uid],
      );
      const [rRows] = await pool.query<RowDataPacket[]>(
        `SELECT linked_tiktok_handle FROM registered_users WHERE user_id = ? LIMIT 1`,
        [user.uid],
      );
      const handle =
        normalizeTikTokHandle(uRows[0]?.linked_tiktok_handle) ||
        normalizeTikTokHandle(rRows[0]?.linked_tiktok_handle);

      if (!handle) {
        res.json({
          ok: true,
          linkedTikTokHandle: "",
          totalPoints: 0,
          earnedFuseCoins: 0,
          claimedFuseCoins: 0,
          unclaimedFuseCoins: 0,
          games: {},
          recentEvents: [],
        });
        return;
      }

      const [cRows] = await pool.query<RowDataPacket[]>(
        `SELECT total_points, games_json, earned_fuse_coins, claimed_fuse_coins, recent_events_json, updated_at
           FROM interactive_viewer_credits
          WHERE tiktok_handle = ?
          LIMIT 1`,
        [handle],
      );

      if (cRows.length === 0) {
        res.json({
          ok: true,
          linkedTikTokHandle: handle,
          totalPoints: 0,
          earnedFuseCoins: 0,
          claimedFuseCoins: 0,
          unclaimedFuseCoins: 0,
          games: {},
          recentEvents: [],
        });
        return;
      }

      const row = cRows[0];
      const earnedCoins = Math.max(0, Number(row.earned_fuse_coins) || 0);
      const claimedCoins = Math.max(0, Number(row.claimed_fuse_coins) || 0);
      let games: Record<string, unknown> = {};
      let recentEvents: unknown[] = [];
      try {
        games = JSON.parse(String(row.games_json || "{}"));
      } catch {
        games = {};
      }
      try {
        recentEvents = JSON.parse(String(row.recent_events_json || "[]"));
      } catch {
        recentEvents = [];
      }

      res.json({
        ok: true,
        linkedTikTokHandle: handle,
        totalPoints: Math.max(0, Number(row.total_points) || 0),
        earnedFuseCoins: earnedCoins,
        claimedFuseCoins: claimedCoins,
        unclaimedFuseCoins: Math.max(0, earnedCoins - claimedCoins),
        games,
        recentEvents,
        updatedAt: Number(row.updated_at) || Date.now(),
      });
    } catch (err) {
      console.error("[MySQL] GET /api/db/me/wallet error:", err);
      res.status(500).json({ ok: false, error: "Failed to fetch viewer wallet" });
    }
  });

  app.post("/api/db/me/wallet/claim", async (req: Request, res: Response) => {
    const user = await requireAuth(req, res);
    if (!user) return;
    const pool = await requirePool(res);
    if (!pool) return;

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [uRows] = await conn.query<RowDataPacket[]>(
        `SELECT linked_tiktok_handle FROM users WHERE user_id = ? LIMIT 1`,
        [user.uid],
      );
      const [rRows] = await conn.query<RowDataPacket[]>(
        `SELECT linked_tiktok_handle FROM registered_users WHERE user_id = ? LIMIT 1`,
        [user.uid],
      );
      const handle =
        normalizeTikTokHandle(uRows[0]?.linked_tiktok_handle) ||
        normalizeTikTokHandle(rRows[0]?.linked_tiktok_handle);

      const readCosmeticsRow = async (): Promise<Record<string, unknown> | null> => {
        const [pRows] = await conn.query<RowDataPacket[]>(
          `SELECT payload_json
             FROM user_progress
            WHERE user_id = ? AND bucket_id = 'wbr_cosmetics'
            LIMIT 1
            FOR UPDATE`,
          [user.uid],
        );
        if (pRows.length === 0) return null;
        try {
          const parsed =
            typeof pRows[0].payload_json === "string"
              ? JSON.parse(pRows[0].payload_json)
              : pRows[0].payload_json;
          return parsed && typeof parsed === "object" && !Array.isArray(parsed)
            ? (parsed as Record<string, unknown>)
            : null;
        } catch {
          return null;
        }
      };

      if (!handle) {
        const cosmetics = await readCosmeticsRow();
        await conn.commit();
        res.json({
          ok: true,
          linkedTikTokHandle: "",
          claimedCoins: 0,
          totalPoints: 0,
          earnedFuseCoins: 0,
          games: {},
          recentEvents: [],
          cosmetics,
        });
        return;
      }

      const [cRows] = await conn.query<RowDataPacket[]>(
        `SELECT total_points, games_json, earned_fuse_coins, claimed_fuse_coins, claimed_by_uid, recent_events_json
           FROM interactive_viewer_credits
          WHERE tiktok_handle = ?
          FOR UPDATE`,
        [handle],
      );

      if (cRows.length === 0) {
        const cosmetics = await readCosmeticsRow();
        await conn.commit();
        res.json({
          ok: true,
          linkedTikTokHandle: handle,
          claimedCoins: 0,
          totalPoints: 0,
          earnedFuseCoins: 0,
          games: {},
          recentEvents: [],
          cosmetics,
        });
        return;
      }

      const row = cRows[0];
      const earnedCoins = Math.max(0, Number(row.earned_fuse_coins) || 0);
      const prevClaimed = Math.max(0, Number(row.claimed_fuse_coins) || 0);
      const deltaCoins = Math.max(0, earnedCoins - prevClaimed);
      const now = Date.now();

      if (deltaCoins > 0 || String(row.claimed_by_uid || "") !== user.uid) {
        await conn.execute(
          `UPDATE interactive_viewer_credits
              SET claimed_fuse_coins = ?, claimed_by_uid = ?, updated_at = ?
            WHERE tiktok_handle = ?`,
          [earnedCoins, user.uid, now, handle],
        );
      }

      // Atomically credit claimed LIVE coins straight into user_progress.wbr_cosmetics
      // inside this same transaction so coins can never be lost or added to a stale device cache.
      let cosmeticsPayload = await readCosmeticsRow();
      if (deltaCoins > 0) {
        const fallbackName = sanitizeDisplayName(
          user.name ?? user.email?.split("@")[0],
        );
        await conn.execute(
          `INSERT IGNORE INTO users (user_id, display_name, linked_tiktok_handle, preferred_language, dark_mode, created_at, updated_at)
           VALUES (?, ?, ?, 'en', 1, ?, ?)`,
          [user.uid, fallbackName, handle, now, now],
        );

        const baseUnlocked = [
          "hat:none",
          "trail:none",
          "elimEffect:classic_sparks",
          "tombstone:classic_stone",
        ];
        const existingCoinsRaw = Number(cosmeticsPayload?.coins);
        const existingCoins =
          Number.isFinite(existingCoinsRaw) && existingCoinsRaw >= 0
            ? Math.floor(existingCoinsRaw)
            : 450;
        const existingUnlocked = Array.isArray(cosmeticsPayload?.unlockedCosmetics)
          ? cosmeticsPayload!.unlockedCosmetics.filter(
              (k): k is string => typeof k === "string" && k.length > 0,
            )
          : [];
        const cleanLoadout =
          sanitizeShortFuseLoadout(cosmeticsPayload?.loadout) || {
            hat: "none",
            trail: "none",
            elimEffect: "classic_sparks",
            tombstone: "classic_stone",
          };
        const prevUpdated = Number(cosmeticsPayload?.updatedAt || 0);
        const nextCosmetics: Record<string, unknown> = {
          coins: Math.min(10_000_000, existingCoins + deltaCoins),
          unlockedCosmetics: Array.from(
            new Set([
              ...baseUnlocked,
              ...existingUnlocked,
              `hat:${cleanLoadout.hat}`,
              `trail:${cleanLoadout.trail}`,
              `elimEffect:${cleanLoadout.elimEffect}`,
              `tombstone:${cleanLoadout.tombstone || "classic_stone"}`,
            ]),
          ),
          loadout: cleanLoadout,
          updatedAt: Math.max(now, prevUpdated + 1),
        };

        await conn.execute(
          `INSERT INTO user_progress (user_id, bucket_id, payload_json, created_at, updated_at)
           VALUES (?, 'wbr_cosmetics', ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             payload_json = VALUES(payload_json),
             updated_at = VALUES(updated_at)`,
          [user.uid, JSON.stringify(nextCosmetics), now, now],
        );
        cosmeticsPayload = nextCosmetics;
      }

      await conn.commit();

      let games: Record<string, unknown> = {};
      let recentEvents: unknown[] = [];
      try {
        games = JSON.parse(String(row.games_json || "{}"));
      } catch {
        games = {};
      }
      try {
        recentEvents = JSON.parse(String(row.recent_events_json || "[]"));
      } catch {
        recentEvents = [];
      }

      res.json({
        ok: true,
        linkedTikTokHandle: handle,
        claimedCoins: deltaCoins,
        totalPoints: Math.max(0, Number(row.total_points) || 0),
        earnedFuseCoins: earnedCoins,
        games,
        recentEvents,
        cosmetics: cosmeticsPayload,
      });
    } catch (err) {
      await conn.rollback();
      console.error("[MySQL] POST /api/db/me/wallet/claim error:", err);
      res.status(500).json({ ok: false, error: "Failed to claim viewer coins" });
    } finally {
      conn.release();
    }
  });
}
