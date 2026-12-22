import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import * as tiktokLiveConnector from "tiktok-live-connector";
import {
  tiktokLivePool,
  type NormalizedRoomPresence,
  type UpstreamStatusSnapshot,
} from "./server/tiktok-live-pool.ts";
import { mountInkStream } from "./server/inkstream/mountInkStream.ts";
import { mountMpwh } from "./server/mpwh/mountMpwh.ts";
import { mountPopup } from "./server/popup/mountPopup.ts";
import { mountCollabCrossword } from "./server/collabcrossword/mountCollabCrossword.ts";
import { mountCakePing } from "./server/cakeping/mountCakePing.ts";
import { mountTtlu } from "./server/ttlu/mountTtlu.ts";
import {
  mountAntiScrapingMiddleware,
  mountProtectedContentRoutes,
} from "./server/content-protection.ts";
import { getMysqlPool, getMysqlStatus, initMysqlDatabase } from "./server/mysql-db.ts";
import {
  getMysqlRegisteredUsersForAdmin,
  getMysqlTikTokAvatar,
  registerMysqlRoutes,
  saveMysqlTikTokAvatar,
} from "./server/mysql-routes.ts";
import {
  getCatalogGames,
  isKnownSiteRoute,
  normalizePathname,
  ORGANIZATION_ADDRESS,
  ORGANIZATION_EMAIL,
  ORGANIZATION_LOCATION_LABEL,
  ORGANIZATION_TELEPHONE,
  renderMarkdownForPath,
  renderSeoHeadHtml,
  renderSeoNoscriptHtml,
  resolveSeoForPath,
  SITE_NAME,
  SITE_ORIGIN,
  TIKTOK_OFFICIAL_URL,
} from "./src/lib/seo-catalog.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Export WebcastPushConnection alias for compatibility
const tlcRoot = tiktokLiveConnector as unknown as Record<string, any>;
export const WebcastPushConnection =
  tlcRoot.TikTokLiveConnection ?? tlcRoot.WebcastPushConnection;

function cleanUrl(val: unknown): string {
  if (!val || typeof val !== "string") return "";
  const s = val.trim();
  if (!s || s === "undefined" || s === "null") return "";
  if (s.startsWith("//")) return "https:" + s;
  if (s.startsWith("http://") || s.startsWith("https://")) return s;
  return "";
}

function extractProfilePicture(data: any): string {
  if (!data || typeof data !== "object") return "";
  const directPfp = cleanUrl(
    data.profilePictureUrl || data.avatarUrl || data.avatar || data.pfp,
  );
  if (directPfp) return directPfp;

  const user =
    data.user || data.userDetails || data.author || data.sender || data;
  const userPfp = cleanUrl(
    user?.profilePictureUrl || user?.avatarUrl || user?.avatar || user?.pfp,
  );
  if (userPfp) return userPfp;

  const candidates = [
    user?.profilePicture?.urls?.[0],
    user?.profilePicture?.urlList?.[0],
    user?.profilePicture?.mUrls?.[0],
    user?.profile_picture?.urls?.[0],
    user?.profile_picture?.url_list?.[0],
    user?.avatarThumb?.urls?.[0],
    user?.avatarThumb?.urlList?.[0],
    user?.avatarThumb?.mUrls?.[0],
    user?.avatarMedium?.urls?.[0],
    user?.avatarMedium?.urlList?.[0],
    user?.avatarLarge?.urls?.[0],
    user?.avatarLarge?.urlList?.[0],
    user?.profilePictureUrlList?.[0],
  ];
  for (const url of candidates) {
    const cleaned = cleanUrl(url);
    if (cleaned) return cleaned;
  }
  return "";
}

// Persistent storage helper for authorized streamer keys on the server
const DATA_DIR = path.join(__dirname, ".relay_data");
const STREAMERS_FILE = path.join(DATA_DIR, "authorized_streamers.json");

const DEFAULT_SERVER_STREAMERS = [
  {
    id: "user-mrdimpz",
    username: "mrdimpz",
    displayHandle: "@mrdimpz",
    key: "LIVE-DIMP-2026",
    label: "The Missing Piece Official",
    createdAt: 1730000000000,
    createdBy: "MPAdmin",
  },
  {
    id: "user-mindtipgames",
    username: "mindtipgames",
    displayHandle: "@mindtipgames",
    key: "LIVE-MIND-2026",
    label: "MindTipGames Live Host",
    createdAt: 1730000000000,
    createdBy: "MPAdmin",
  },
];

function loadServerStreamers() {
  try {
    if (fs.existsSync(STREAMERS_FILE)) {
      const raw = fs.readFileSync(STREAMERS_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore read error
  }
  return [...DEFAULT_SERVER_STREAMERS];
}

function saveServerStreamers(list: any[]) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STREAMERS_FILE, JSON.stringify(list, null, 2), "utf8");
  } catch {
    // ignore write error on read-only fs
  }
}

interface ServerRegisteredUser {
  uid: string;
  displayName: string;
  tiktokConnected: boolean;
  linkedTikTokHandle: string;
  avatarUrl?: string;
  tiktokAvatarUrl?: string;
  authProvider: "email" | "google" | "site";
  createdAt: number;
  updatedAt: number;
}

const REGISTERED_USERS_FILE = path.join(DATA_DIR, "registered_users.json");
const AVATARS_DIR = path.join(DATA_DIR, "tiktok_avatars");

interface CachedTikTokAvatar {
  username: string;
  contentType: string;
  dataUrl: string;
  updatedAt: number;
}

const avatarFetchInFlight = new Map<string, Promise<CachedTikTokAvatar | null>>();
const liveAvatarCaptureLastAttempt = new Map<string, number>();

const ALLOWED_TIKTOK_IMAGE_HOST_SUFFIXES = [
  "tiktokcdn.com",
  "tiktokcdn-us.com",
  "tiktokcdn-eu.com",
  "tiktokcdn-in.com",
  "tiktokv.com",
  "muscdn.com",
  "byteoversea.com",
  "ibytedtos.com",
  "ibyteimg.com",
  "ttwstatic.com",
  "tikwm.com",
  "unavatar.io",
];

function isSafeTikTokImageUrl(rawUrl: string): boolean {
  if (!rawUrl || rawUrl.length > 2048) return false;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return false;
  // Block loopback, raw IPv4/IPv6, and metadata addresses
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host.includes(":") ||
    /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)
  ) {
    return false;
  }
  return ALLOWED_TIKTOK_IMAGE_HOST_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`),
  );
}

function cleanTikTokHandleForAvatar(rawUsername: unknown): string {
  const cleaned = String(rawUsername || "")
    .trim()
    .replace(/^@+/, "")
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, "")
    .slice(0, 40);
  if (!cleaned || cleaned === "." || cleaned === ".." || cleaned.includes("..")) {
    return "";
  }
  return cleaned;
}

function resolveAvatarFilePath(cleanUsername: string, ext: "json" | "jpg"): string | null {
  const safe = cleanTikTokHandleForAvatar(cleanUsername);
  if (!safe) return null;
  const baseDir = path.resolve(AVATARS_DIR);
  const resolved = path.resolve(baseDir, `${safe}.${ext}`);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

function buildTikTokAvatarEndpoint(cleanUsername: string): string {
  return cleanUsername ? `/api/tiktok/avatar/${encodeURIComponent(cleanUsername)}` : "";
}

function getCachedTikTokAvatarFromDisk(cleanUsername: string): CachedTikTokAvatar | null {
  try {
    const file = resolveAvatarFilePath(cleanUsername, "json");
    if (file && fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8"));
      if (parsed && typeof parsed.dataUrl === "string" && parsed.dataUrl.startsWith("data:image/")) {
        return parsed as CachedTikTokAvatar;
      }
    }
  } catch {
    // ignore read error
  }
  return null;
}

function persistTikTokAvatarToDisk(cleanUsername: string, record: CachedTikTokAvatar, buf?: Buffer) {
  try {
    if (!fs.existsSync(AVATARS_DIR)) {
      fs.mkdirSync(AVATARS_DIR, { recursive: true });
    }
    const jsonPath = resolveAvatarFilePath(cleanUsername, "json");
    const imgPath = resolveAvatarFilePath(cleanUsername, "jpg");
    if (!jsonPath || !imgPath) return;
    fs.writeFileSync(jsonPath, JSON.stringify(record), "utf8");
    if (buf) {
      fs.writeFileSync(imgPath, buf);
    } else if (record.dataUrl.includes(",")) {
      const rawB64 = record.dataUrl.slice(record.dataUrl.indexOf(",") + 1);
      fs.writeFileSync(imgPath, Buffer.from(rawB64, "base64"));
    }
  } catch {
    // ignore disk write error
  }
}

function associateCachedAvatarWithRegisteredUsers(cleanUsername: string): void {
  const safe = cleanTikTokHandleForAvatar(cleanUsername);
  if (!safe) return;
  const targetHandle = `@${safe}`;
  const endpoint = buildTikTokAvatarEndpoint(safe);
  try {
    const users = loadServerRegisteredUsers();
    let changed = false;
    const updated = users.map((u) => {
      if (normalizeServerTikTokHandle(u.linkedTikTokHandle) === targetHandle) {
        if (u.avatarUrl !== endpoint || u.tiktokAvatarUrl !== endpoint) {
          changed = true;
          return {
            ...u,
            avatarUrl: endpoint,
            tiktokAvatarUrl: endpoint,
            updatedAt: Math.max(u.updatedAt || 0, Date.now()),
          };
        }
      }
      return u;
    });
    if (changed) {
      saveServerRegisteredUsers(updated);
    }
  } catch {
    // ignore
  }
}

async function fetchImageAsCachedAvatar(
  cleanUsername: string,
  candidateUrl: string,
): Promise<CachedTikTokAvatar | null> {
  const safe = cleanTikTokHandleForAvatar(cleanUsername);
  if (!safe || !isSafeTikTokImageUrl(candidateUrl)) return null;
  try {
    let currentUrl = candidateUrl;
    let imgRes: Response | null = null;
    for (let hops = 0; hops < 3; hops += 1) {
      if (!isSafeTikTokImageUrl(currentUrl)) return null;
      const res = await fetch(currentUrl, {
        redirect: "manual",
        signal: AbortSignal.timeout(6000),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          Referer: "https://www.tiktok.com/",
          Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        },
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) return null;
        currentUrl = new URL(loc, currentUrl).toString();
        continue;
      }
      imgRes = res;
      break;
    }
    if (!imgRes || !imgRes.ok) return null;
    const ct = (imgRes.headers.get("content-type") || "image/jpeg").split(";")[0].trim().toLowerCase();
    if (!ct.startsWith("image/") || ct === "image/svg+xml") return null;
    const buf = Buffer.from(await imgRes.arrayBuffer());
    if (buf.length < 200 || buf.length > 2 * 1024 * 1024) return null;

    const dataUrl = `data:${ct};base64,${buf.toString("base64")}`;
    const record: CachedTikTokAvatar = {
      username: `@${safe}`,
      contentType: ct,
      dataUrl,
      updatedAt: Date.now(),
    };

    persistTikTokAvatarToDisk(safe, record, buf);
    associateCachedAvatarWithRegisteredUsers(safe);
    void saveMysqlTikTokAvatar({
      cleanUsername: safe,
      contentType: ct,
      dataUrl,
      updatedAt: record.updatedAt,
    });
    return record;
  } catch {
    return null;
  }
}

/**
 * Automatically captures and permanently caches a viewer's real TikTok CDN
 * profile picture whenever they appear in TikTok LIVE chat/likes/gifts/webhooks.
 */
function cacheTikTokAvatarFromLiveUrl(rawUsername: unknown, profilePictureUrl: unknown): void {
  const cleanUsername = cleanTikTokHandleForAvatar(rawUsername);
  const url = cleanUrl(profilePictureUrl);
  if (!cleanUsername || !url || !isSafeTikTokImageUrl(url)) return;
  if (url.includes("pravatar.cc") || url.includes("dicebear.com") || url.includes("ui-avatars.com")) {
    return;
  }
  const now = Date.now();
  const lastTry = liveAvatarCaptureLastAttempt.get(cleanUsername) || 0;
  if (now - lastTry < 6 * 60 * 60 * 1000) return;

  const existing = getCachedTikTokAvatarFromDisk(cleanUsername);
  if (existing && now - (existing.updatedAt || 0) < 24 * 60 * 60 * 1000) {
    liveAvatarCaptureLastAttempt.set(cleanUsername, now);
    associateCachedAvatarWithRegisteredUsers(cleanUsername);
    return;
  }

  liveAvatarCaptureLastAttempt.set(cleanUsername, now);
  if (liveAvatarCaptureLastAttempt.size > 2000) {
    const oldestKeys = Array.from(liveAvatarCaptureLastAttempt.keys()).slice(0, 500);
    for (const k of oldestKeys) liveAvatarCaptureLastAttempt.delete(k);
  }

  void fetchImageAsCachedAvatar(cleanUsername, url);
}

// Capture live TikTok avatars across ALL games sharing tiktokLivePool (including InkStream & Word Hunt Extreme)
tiktokLivePool.setAvatarObserver((uniqueId, pfpUrl) => {
  cacheTikTokAvatarFromLiveUrl(uniqueId, pfpUrl);
});

async function downloadTikTokProfileAvatar(
  rawUsername: unknown,
  forceRefresh = false,
): Promise<CachedTikTokAvatar | null> {
  const cleanUsername = cleanTikTokHandleForAvatar(rawUsername);
  if (!cleanUsername) return null;

  if (!forceRefresh) {
    const existing = getCachedTikTokAvatarFromDisk(cleanUsername);
    // Use disk cache if less than 7 days old
    if (existing && Date.now() - (existing.updatedAt || 0) < 7 * 24 * 60 * 60 * 1000) {
      return existing;
    }
    // Check MySQL persistent avatar cache (survives container restarts)
    const dbCached = await getMysqlTikTokAvatar(cleanUsername);
    if (dbCached && Date.now() - (dbCached.updatedAt || 0) < 7 * 24 * 60 * 60 * 1000) {
      persistTikTokAvatarToDisk(cleanUsername, dbCached);
      return dbCached;
    }
  }

  const inflight = avatarFetchInFlight.get(cleanUsername);
  if (inflight) return inflight;

  const task = (async (): Promise<CachedTikTokAvatar | null> => {
    try {
      const urlsToTry: string[] = [];

      // 1. Scrape TikTok profile page for avatarThumb / avatarMedium / avatarLarger
      try {
        const pageRes = await fetch(`https://www.tiktok.com/@${encodeURIComponent(cleanUsername)}`, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
          },
        });
        if (pageRes.ok) {
          const html = await pageRes.text();
          let imageSourceUrl = "";
          const thumbMatch =
            html.match(/"avatarThumb"\s*:\s*"([^"]+)"/) ||
            html.match(/"avatarMedium"\s*:\s*"([^"]+)"/) ||
            html.match(/"avatarLarger"\s*:\s*"([^"]+)"/);
          if (thumbMatch && thumbMatch[1]) {
            try {
              imageSourceUrl = JSON.parse(`"${thumbMatch[1]}"`);
            } catch {
              imageSourceUrl = thumbMatch[1].replace(/\\u002F/g, "/").replace(/\\u0026/g, "&");
            }
          }
          if (!imageSourceUrl) {
            const ogMatch = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i);
            if (ogMatch && ogMatch[1] && !ogMatch[1].includes("tiktok-logo")) {
              imageSourceUrl = ogMatch[1].replace(/&amp;/g, "&");
            }
          }
          if (imageSourceUrl) urlsToTry.push(imageSourceUrl);
        }
      } catch {
        // Fallback below
      }

      // 2. Fallback: TikWM public user info endpoint (handles cloud IPs where tiktok.com returns a challenge)
      if (urlsToTry.length === 0) {
        try {
          const tikwmRes = await fetch(
            `https://www.tikwm.com/api/user/info?unique_id=${encodeURIComponent(cleanUsername)}`,
            {
              headers: {
                "User-Agent":
                  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
                Accept: "application/json",
              },
            },
          );
          if (tikwmRes.ok) {
            const data: any = await tikwmRes.json();
            const u = data?.data?.user;
            const tikwmUrl = cleanUrl(u?.avatarThumb || u?.avatarMedium || u?.avatarLarger);
            if (tikwmUrl) urlsToTry.push(tikwmUrl);
          }
        } catch {
          // Fallback below
        }
      }

      // 3. Final fallback: unavatar.io/tiktok
      urlsToTry.push(`https://unavatar.io/tiktok/${encodeURIComponent(cleanUsername)}?fallback=false`);

      for (const candidateUrl of urlsToTry) {
        const saved = await fetchImageAsCachedAvatar(cleanUsername, candidateUrl);
        if (saved) return saved;
      }
    } finally {
      avatarFetchInFlight.delete(cleanUsername);
    }

    return getCachedTikTokAvatarFromDisk(cleanUsername) || (await getMysqlTikTokAvatar(cleanUsername));
  })();

  avatarFetchInFlight.set(cleanUsername, task);
  return task;
}

function normalizeServerTikTokHandle(raw: unknown): string {
  const cleaned = String(raw || "")
    .trim()
    .replace(/^@+/, "")
    .toLowerCase();
  return cleaned ? `@${cleaned}` : "";
}

function sanitizeServerDisplayName(raw: unknown): string {
  const text = String(raw || "").trim();
  if (!text) return "Player";
  if (text.toLowerCase().includes("phreakfrog")) return "Missing Piece Host";
  if (text.includes("@")) {
    return (text.split("@")[0] || "Player").slice(0, 40);
  }
  return text.slice(0, 40);
}

function sanitizeServerAvatarUrl(raw: unknown, linkedTikTokHandle: string): string {
  const cleanHandle = cleanTikTokHandleForAvatar(linkedTikTokHandle);
  if (cleanHandle) {
    return buildTikTokAvatarEndpoint(cleanHandle);
  }
  const s = String(raw || "").trim().slice(0, 512);
  if (!s) return "";
  if (s.startsWith("https://") && !s.includes(" ")) return s;
  if (/^\/api\/tiktok\/avatar\/[a-z0-9_.-]+$/i.test(s)) return s;
  return "";
}

function sanitizeRegisteredUserPayload(raw: any): ServerRegisteredUser | null {
  if (!raw || typeof raw !== "object") return null;
  const uid = String(raw.uid || "").trim().slice(0, 128);
  if (!uid) return null;
  const linkedTikTokHandle = normalizeServerTikTokHandle(raw.linkedTikTokHandle);
  const avatarUrl = sanitizeServerAvatarUrl(
    raw.avatarUrl || raw.tiktokAvatarUrl,
    linkedTikTokHandle,
  );
  const authProvider =
    raw.authProvider === "google" || raw.authProvider === "email"
      ? raw.authProvider
      : "site";
  const now = Date.now();
  return {
    uid,
    displayName: sanitizeServerDisplayName(raw.displayName),
    tiktokConnected: Boolean(linkedTikTokHandle),
    linkedTikTokHandle,
    avatarUrl,
    tiktokAvatarUrl: linkedTikTokHandle ? avatarUrl : "",
    authProvider,
    createdAt: Number(raw.createdAt) > 0 ? Number(raw.createdAt) : now,
    updatedAt: Number(raw.updatedAt) > 0 ? Number(raw.updatedAt) : now,
  };
}

function loadServerRegisteredUsers(): ServerRegisteredUser[] {
  try {
    if (fs.existsSync(REGISTERED_USERS_FILE)) {
      const raw = fs.readFileSync(REGISTERED_USERS_FILE, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .map(sanitizeRegisteredUserPayload)
          .filter((u): u is ServerRegisteredUser => Boolean(u))
          .sort((a, b) => b.updatedAt - a.updatedAt);
      }
    }
  } catch {
    // ignore read error
  }
  return [];
}

function saveServerRegisteredUsers(list: ServerRegisteredUser[]) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(
      REGISTERED_USERS_FILE,
      JSON.stringify(list, null, 2),
      "utf8",
    );
  } catch {
    // ignore write error on read-only fs
  }
}

function upsertServerRegisteredUsers(
  incoming: Array<ServerRegisteredUser & { explicitTikTokUpdate?: boolean }>,
): ServerRegisteredUser[] {
  const existing = loadServerRegisteredUsers();
  const map = new Map<string, ServerRegisteredUser>();
  for (const user of existing) {
    map.set(user.uid, user);
  }
  for (const item of incoming) {
    const prev = map.get(item.uid);
    if (!prev) {
      const resolvedAvatar = sanitizeServerAvatarUrl(
        item.avatarUrl || item.tiktokAvatarUrl,
        item.linkedTikTokHandle,
      );
      map.set(item.uid, {
        uid: item.uid,
        displayName: item.displayName,
        linkedTikTokHandle: item.linkedTikTokHandle,
        tiktokConnected: Boolean(item.linkedTikTokHandle),
        avatarUrl: resolvedAvatar,
        tiktokAvatarUrl: item.linkedTikTokHandle ? resolvedAvatar : "",
        authProvider: item.authProvider,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      });
    } else {
      const useIncoming = item.updatedAt >= prev.updatedAt;
      const mergedHandle = item.explicitTikTokUpdate
        ? item.linkedTikTokHandle
        : item.linkedTikTokHandle || prev.linkedTikTokHandle;
      const isGenericIncoming =
        !item.displayName ||
        item.displayName === "Player" ||
        item.displayName === "Puzzle Seeker";
      const mergedName =
        !isGenericIncoming && (useIncoming || prev.displayName === "Player")
          ? item.displayName
          : prev.displayName || item.displayName;
      const mergedAvatar = sanitizeServerAvatarUrl(
        item.avatarUrl || item.tiktokAvatarUrl || prev.avatarUrl || prev.tiktokAvatarUrl,
        mergedHandle,
      );
      map.set(item.uid, {
        uid: item.uid,
        displayName: mergedName,
        linkedTikTokHandle: mergedHandle,
        tiktokConnected: Boolean(mergedHandle),
        avatarUrl: mergedAvatar,
        tiktokAvatarUrl: mergedHandle ? mergedAvatar : "",
        authProvider:
          item.authProvider !== "site" ? item.authProvider : prev.authProvider,
        createdAt: Math.min(prev.createdAt, item.createdAt),
        updatedAt: Math.max(prev.updatedAt, item.updatedAt),
      });
    }
  }
  const merged = Array.from(map.values()).sort(
    (a, b) => b.updatedAt - a.updatedAt,
  );
  saveServerRegisteredUsers(merged);
  return merged;
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    path: "/socket.io",
    cors: { origin: "*", methods: ["GET", "POST", "OPTIONS"] },
    transports: ["websocket", "polling"],
    allowEIO3: true,
    perMessageDeflate: false,
    httpCompression: false,
    maxHttpBufferSize: 5e6,
    pingTimeout: 60000,
    pingInterval: 20000,
    connectionStateRecovery: {
      maxDisconnectionDuration: 2 * 60 * 1000,
      skipMiddlewares: true,
    },
  });

  app.use((req, res, next) => {
    const isAuthenticatedApi =
      req.path.startsWith("/api/db/") ||
      req.path.startsWith("/api/cakeping/") ||
      req.path.startsWith("/api/ttlu/");
    if (isAuthenticatedApi) {
      // Never emit wildcard CORS on authenticated API routes; allow same-origin requests only.
      const origin = String(req.headers.origin || "").trim();
      const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").trim();
      if (origin && host) {
        try {
          const parsedOrigin = new URL(origin);
          if (parsedOrigin.host === host) {
            res.setHeader("Access-Control-Allow-Origin", origin);
            res.setHeader("Vary", "Origin");
          }
        } catch {
          // Ignore malformed Origin header
        }
      }
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    } else {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    }
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Requested-With",
    );
    if (req.method === "OPTIONS") {
      res.status(200).json({ ok: true });
      return;
    }
    next();
  });

  app.use(express.json({ limit: "12mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(express.text({ type: "text/plain", limit: "1mb" }));

  // Anti-scraping headers (X-Robots-Tag), AI-bot API guard, and generous per-IP rate limiting
  mountAntiScrapingMiddleware(app);

  function parseRequestBody(req: express.Request): Record<string, any> {
    if (typeof req.body === "string") {
      try {
        const parsed = JSON.parse(req.body);
        if (parsed && typeof parsed === "object") return parsed;
      } catch {
        return {};
      }
      return {};
    }
    return req.body && typeof req.body === "object" ? req.body : {};
  }

  // Mount Hostinger MySQL database API (/api/db/*) — uses Firebase Auth Bearer tokens
  registerMysqlRoutes(app);

  // Mount InkStream multiplayer drawing & TikTok LIVE studio backend (/api/inkstream/* & /inkstream namespace)
  const inkstream = mountInkStream(app, io);
  // Mount Word Hunt (MPWH) alphabetical ladder & TikTok LIVE backend (/api/mpwh/* & /mpwh namespace)
  const mpwh = mountMpwh(app, io);
  // Mount Keypop live-stream chat keyword overlay backend (/api/popup/* & /popup namespace)
  const popupBridge = mountPopup(app, io);
  // Mount Colossal Co-Op live presence, cursors, and instant cell relay (/collab-crossword namespace)
  const collabCrossword = mountCollabCrossword(app, io);
  void collabCrossword;
  // Mount CakePing Discord birthday bot & admin console API (/api/cakeping/*)
  const cakeping = mountCakePing(app);
  // Mount TikTok Team Level-Up Discord Bot Studio API (/api/ttlu/*)
  const ttlu = mountTtlu(app);
  // Mount server-side per-round content endpoints for Pointless & Survey Feud (/api/content/*)
  mountProtectedContentRoutes(app);

  const sessions = new Map();
  let overlayVersionCounter = 0;
  const serverBootId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const overlaySnapshots = new Map<
    string,
    {
      state: unknown;
      updatedAt: number;
      streamer: string;
      channel: string;
      hostSessionId?: string;
      hostCreatedAt?: number;
      seq?: number;
      stateHash?: string;
      serverVersion: number;
      allTimeTop?: unknown[];
    }
  >();

  function parseOverlayHostCreatedAt(hostSessionId?: string): number {
    if (!hostSessionId || typeof hostSessionId !== "string") return 0;
    const match = /^host_([0-9a-z]+)_/i.exec(hostSessionId.trim());
    if (!match) return 0;
    const parsed = parseInt(match[1], 36);
    if (!Number.isFinite(parsed) || parsed < 1_500_000_000_000) return 0;
    return parsed;
  }

  function sanitizeOverlayChannel(raw: unknown): string {
    return String(raw || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "")
      .slice(0, 64);
  }

  function sanitizeOverlayStreamer(raw: unknown): string {
    return String(raw || "")
      .trim()
      .replace(/^@+/, "")
      .toLowerCase()
      .slice(0, 80);
  }

  function getNewestOverlaySnapshot(
    gameId: string,
    streamer: string,
    channel = "",
  ) {
    const cleanChannel = sanitizeOverlayChannel(channel);
    const cleanStreamer = sanitizeOverlayStreamer(streamer);

    if (cleanChannel) {
      const chSnap = overlaySnapshots.get(`overlay:${gameId}:ch:${cleanChannel}`);
      if (chSnap) return chSnap;
      return cleanStreamer
        ? overlaySnapshots.get(`overlay:${gameId}:s:${cleanStreamer}`)
        : undefined;
    }

    if (cleanStreamer) {
      return overlaySnapshots.get(`overlay:${gameId}:s:${cleanStreamer}`);
    }

    return overlaySnapshots.get(`overlay:${gameId}:default`);
  }

  function upsertOverlaySnapshot(params: {
    gameId: string;
    streamer: string;
    channel?: string;
    state: unknown;
    hostSessionId?: string;
    seq?: number;
    stateHash?: string;
    allTimeTop?: unknown[];
    senderSocket?: any;
  }) {
    const { gameId, state, hostSessionId, seq, stateHash, allTimeTop, senderSocket } = params;
    const streamer = sanitizeOverlayStreamer(params.streamer);
    const channel = sanitizeOverlayChannel(params.channel);
    const incomingHostCreatedAt = parseOverlayHostCreatedAt(hostSessionId);
    const now = Date.now();

    const primaryKey = channel
      ? `overlay:${gameId}:ch:${channel}`
      : streamer
        ? `overlay:${gameId}:s:${streamer}`
        : `overlay:${gameId}:default`;

    const currentExisting = overlaySnapshots.get(primaryKey);
    if (currentExisting) {
      // 1) Reject duplicate/reordered older seq from the same host session
      if (
        hostSessionId &&
        currentExisting.hostSessionId === hostSessionId &&
        typeof seq === "number" &&
        typeof currentExisting.seq === "number" &&
        seq <= currentExisting.seq
      ) {
        return {
          gameId,
          streamer: currentExisting.streamer,
          channel: currentExisting.channel,
          state: currentExisting.state,
          stateHash: currentExisting.stateHash,
          updatedAt: currentExisting.updatedAt,
          hostSessionId: currentExisting.hostSessionId,
          seq: currentExisting.seq,
          serverVersion: currentExisting.serverVersion,
          bootId: serverBootId,
        };
      }
      // 2) Anti-flicker guard: reject updates from an OLDER host tab/session while a newer host is active
      if (
        hostSessionId &&
        currentExisting.hostSessionId &&
        currentExisting.hostSessionId !== hostSessionId &&
        incomingHostCreatedAt > 0 &&
        (currentExisting.hostCreatedAt || 0) > incomingHostCreatedAt &&
        now - currentExisting.updatedAt < 20_000
      ) {
        return {
          gameId,
          streamer: currentExisting.streamer,
          channel: currentExisting.channel,
          state: currentExisting.state,
          stateHash: currentExisting.stateHash,
          updatedAt: currentExisting.updatedAt,
          hostSessionId: currentExisting.hostSessionId,
          seq: currentExisting.seq,
          serverVersion: currentExisting.serverVersion,
          bootId: serverBootId,
        };
      }
    }

    const sanitizedAllTimeTop = Array.isArray(allTimeTop)
      ? allTimeTop.slice(0, 8)
      : currentExisting?.allTimeTop;
    const updatedAt = now;
    const serverVersion = ++overlayVersionCounter;
    const record = {
      state,
      updatedAt,
      streamer,
      channel,
      hostSessionId,
      hostCreatedAt: incomingHostCreatedAt,
      seq,
      stateHash,
      serverVersion,
      ...(sanitizedAllTimeTop ? { allTimeTop: sanitizedAllTimeTop } : {}),
    };

    const targetRooms = new Set<string>([primaryKey]);
    overlaySnapshots.set(primaryKey, record);

    if (channel && streamer) {
      const streamerKey = `overlay:${gameId}:s:${streamer}`;
      const existingAlias = overlaySnapshots.get(streamerKey);
      const aliasOwnedByNewerHost =
        existingAlias &&
        existingAlias.hostSessionId &&
        hostSessionId &&
        existingAlias.hostSessionId !== hostSessionId &&
        (existingAlias.hostCreatedAt || 0) > incomingHostCreatedAt &&
        now - existingAlias.updatedAt < 20_000;
      if (!aliasOwnedByNewerHost) {
        overlaySnapshots.set(streamerKey, record);
        targetRooms.add(streamerKey);
      }
    }

    const packet = {
      gameId,
      streamer,
      channel,
      state,
      updatedAt,
      hostSessionId,
      seq,
      stateHash,
      serverVersion,
      bootId: serverBootId,
      ...(sanitizedAllTimeTop ? { allTimeTop: sanitizedAllTimeTop } : {}),
    };

    const roomsArr = Array.from(targetRooms);
    if (senderSocket) {
      senderSocket.to(roomsArr).emit("overlay-state-sync", packet);
    } else {
      io.to(roomsArr).emit("overlay-state-sync", packet);
    }

    // Throttled durable write-through to Hostinger MySQL overlay_sessions (max once per 2s per doc)
    const mysqlPool = getMysqlPool();
    if (mysqlPool) {
      const lastWrite = overlayMysqlWriteAt.get(primaryKey) || 0;
      if (now - lastWrite >= 2000) {
        overlayMysqlWriteAt.set(primaryKey, now);
        try {
          const serialized = JSON.stringify(state);
          if (serialized && serialized.length <= 450_000) {
            void mysqlPool
              .execute(
                `INSERT INTO overlay_sessions
                   (doc_id, game_id, channel, streamer, host_session_id, seq, state_hash, state_json, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                   channel = VALUES(channel),
                   streamer = VALUES(streamer),
                   host_session_id = VALUES(host_session_id),
                   seq = VALUES(seq),
                   state_hash = VALUES(state_hash),
                   state_json = VALUES(state_json),
                   updated_at = VALUES(updated_at)`,
                [
                  String(primaryKey || '').slice(0, 160),
                  String(gameId || '').slice(0, 64),
                  String(channel || '').slice(0, 80),
                  String(streamer || '').slice(0, 80),
                  String(hostSessionId || '').slice(0, 128),
                  Number(seq) || 0,
                  String(stateHash || '').slice(0, 64),
                  serialized,
                  Number(updatedAt) || now,
                ],
              )
              .catch(() => {});
          }
        } catch {
          // ignore non-serializable state
        }
      }
    }

    return packet;
  }

  const overlayMysqlWriteAt = new Map<string, number>();

  interface OverlayAllTimeModalStored {
    gameId: string;
    channel: string;
    streamer: string;
    isOpen: boolean;
    modalState: Record<string, unknown>;
    updatedAt: number;
    serverVersion: number;
  }

  const overlayAllTimeModals = new Map<string, OverlayAllTimeModalStored>();
  let overlayAllTimeVersionCounter = 0;

  function getAllTimeModalCandidateKeys(
    gameId: string,
    streamer: string,
    channel: string,
  ): string[] {
    const keys: string[] = [];
    if (channel) keys.push(`alltime:${gameId}:ch:${channel}`);
    if (streamer) keys.push(`alltime:${gameId}:s:${streamer}`);
    keys.push(`alltime:${gameId}:default`);
    return keys;
  }

  function getNewestOverlayAllTimeModal(
    gameId: string,
    streamer: string,
    channel: string,
  ): OverlayAllTimeModalStored | null {
    const now = Date.now();
    const candidateKeys = getAllTimeModalCandidateKeys(gameId, streamer, channel);
    // Prefer exact channel match first, then streamer match, then default
    for (const key of candidateKeys) {
      const entry = overlayAllTimeModals.get(key);
      if (entry && now - entry.updatedAt < 15 * 60 * 1000) {
        return entry;
      }
    }
    return null;
  }

  function upsertOverlayAllTimeModal(params: {
    gameId: string;
    streamer: string;
    channel: string;
    isOpen: boolean;
    modalState: Record<string, unknown>;
    senderSocket?: import("socket.io").Socket;
  }): OverlayAllTimeModalStored {
    const { gameId, streamer, channel, isOpen, modalState, senderSocket } = params;
    const now = Date.now();
    const serverVersion = ++overlayAllTimeVersionCounter;
    const stored: OverlayAllTimeModalStored = {
      gameId,
      channel,
      streamer,
      isOpen,
      modalState: {
        ...modalState,
        isOpen,
        gameId,
        updatedAt: now,
      },
      updatedAt: now,
      serverVersion,
    };

    const keys = getAllTimeModalCandidateKeys(gameId, streamer, channel);
    for (const key of keys) {
      overlayAllTimeModals.set(key, stored);
    }

    // Broadcast live to every matching Socket.IO overlay room
    const rooms: string[] = [];
    if (channel) rooms.push(`overlay:${gameId}:ch:${channel}`);
    if (streamer) rooms.push(`overlay:${gameId}:s:${streamer}`);
    rooms.push(`overlay:${gameId}:default`);

    const syncPayload = {
      gameId,
      channel,
      streamer,
      isOpen,
      modalState: stored.modalState,
      updatedAt: now,
      serverVersion,
      bootId: serverBootId,
    };
    const emitter = senderSocket ? senderSocket.to(rooms) : io.to(rooms);
    emitter.emit("overlay-alltime-modal-sync", syncPayload);

    // Persist to MySQL overlay_sessions for multi-instance / TikTok LIVE Studio reliability
    const mysqlPool = getMysqlPool();
    if (mysqlPool) {
      try {
        const serialized = JSON.stringify(stored.modalState);
        if (serialized.length <= 200_000) {
          for (const docId of keys) {
            void mysqlPool
              .query(
                `INSERT INTO overlay_sessions
                  (doc_id, game_id, channel, streamer, host_session_id, seq, state_hash, state_json, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                   channel = VALUES(channel),
                   streamer = VALUES(streamer),
                   seq = VALUES(seq),
                   state_json = VALUES(state_json),
                   updated_at = VALUES(updated_at)`,
                [
                  docId.slice(0, 160),
                  gameId.slice(0, 64),
                  channel.slice(0, 80),
                  streamer.slice(0, 80),
                  "alltime_modal",
                  serverVersion,
                  isOpen ? "open" : "closed",
                  serialized,
                  now,
                ],
              )
              .catch(() => {});
          }
        }
      } catch {
        // Non-fatal
      }
    }

    return stored;
  }

  function applyOverlayNoCacheHeaders(res: express.Response) {
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("Surrogate-Control", "no-store");
    res.removeHeader("ETag");
  }

  app.post("/api/overlay/alltime-modal", (req, res) => {
    applyOverlayNoCacheHeaders(res);
    const body = req.body || {};
    const gameId = String(body.gameId || "")
      .trim()
      .toLowerCase();
    const streamer = sanitizeOverlayStreamer(body.streamer);
    const channel = sanitizeOverlayChannel(body.channel);
    if (!gameId) {
      res.status(400).json({ ok: false, error: "Missing gameId" });
      return;
    }
    const isOpen = Boolean(body.isOpen);
    const modalState =
      body.modalState && typeof body.modalState === "object"
        ? (body.modalState as Record<string, unknown>)
        : {};
    const stored = upsertOverlayAllTimeModal({
      gameId,
      streamer,
      channel,
      isOpen,
      modalState,
    });
    res.json({
      ok: true,
      isOpen: stored.isOpen,
      updatedAt: stored.updatedAt,
      serverVersion: stored.serverVersion,
      bootId: serverBootId,
    });
  });

  app.get("/api/overlay/alltime-modal", async (req, res) => {
    applyOverlayNoCacheHeaders(res);
    const gameId = String(req.query.gameId || "")
      .trim()
      .toLowerCase();
    const streamer = sanitizeOverlayStreamer(req.query.streamer);
    const channel = sanitizeOverlayChannel(req.query.channel);
    const afterVersionRaw = Number(req.query.afterVersion);
    const afterBootId = String(req.query.afterBootId || "").trim();
    if (!gameId) {
      res.status(400).json({ ok: false, error: "Missing gameId" });
      return;
    }
    let stored = getNewestOverlayAllTimeModal(gameId, streamer, channel);
    if (!stored) {
      const mysqlPool = getMysqlPool();
      if (mysqlPool) {
        try {
          const candidateKeys = getAllTimeModalCandidateKeys(gameId, streamer, channel);
          for (const docId of candidateKeys) {
            const [rows] = await mysqlPool.query<
              Array<{
                channel: string;
                streamer: string;
                seq: number;
                state_json: string;
                updated_at: number;
              }> &
                import("mysql2").RowDataPacket[]
            >(
              `SELECT channel, streamer, seq, state_json, updated_at
                 FROM overlay_sessions
                WHERE doc_id = ?
                LIMIT 1`,
              [docId.slice(0, 160)],
            );
            if (rows && rows.length > 0) {
              const row = rows[0];
              const updatedAt = Number(row.updated_at) || 0;
              if (Date.now() - updatedAt < 15 * 60 * 1000) {
                const parsed = JSON.parse(String(row.state_json || "null"));
                if (parsed && typeof parsed === "object") {
                  const serverVersion = ++overlayAllTimeVersionCounter;
                  stored = {
                    gameId,
                    channel: String(row.channel || channel),
                    streamer: String(row.streamer || streamer),
                    isOpen: Boolean((parsed as Record<string, unknown>).isOpen),
                    modalState: parsed as Record<string, unknown>,
                    updatedAt,
                    serverVersion,
                  };
                  overlayAllTimeModals.set(docId, stored);
                  break;
                }
              }
            }
          }
        } catch {
          // Non-fatal fallback
        }
      }
    }
    if (!stored) {
      res.json({
        ok: true,
        hasModal: false,
        bootId: serverBootId,
        serverTime: Date.now(),
      });
      return;
    }
    if (
      afterBootId === serverBootId &&
      Number.isFinite(afterVersionRaw) &&
      afterVersionRaw > 0 &&
      stored.serverVersion <= afterVersionRaw
    ) {
      res.json({
        ok: true,
        unchanged: true,
        serverVersion: stored.serverVersion,
        bootId: serverBootId,
      });
      return;
    }
    res.json({
      ok: true,
      hasModal: true,
      isOpen: stored.isOpen,
      modalState: stored.modalState,
      updatedAt: stored.updatedAt,
      serverVersion: stored.serverVersion,
      bootId: serverBootId,
    });
  });

  app.post("/api/overlay/promo-splash", (req, res) => {
    applyOverlayNoCacheHeaders(res);
    const body = req.body || {};
    const gameId = String(body.gameId || "")
      .trim()
      .toLowerCase();
    const streamer = sanitizeOverlayStreamer(body.streamer);
    const channel = sanitizeOverlayChannel(body.channel);
    if (!gameId) {
      res.status(400).json({ ok: false, error: "Missing gameId" });
      return;
    }
    const durationMs = Math.max(1000, Math.min(10_000, Number(body.durationMs) || 5000));
    const triggeredAt = Number(body.triggeredAt) || Date.now();
    const expiresAt = Number(body.expiresAt) || triggeredAt + durationMs;

    const rooms: string[] = [];
    if (channel) rooms.push(`overlay:${gameId}:ch:${channel}`);
    if (streamer) rooms.push(`overlay:${gameId}:s:${streamer}`);
    rooms.push(`overlay:${gameId}:default`);

    io.to(rooms).emit("overlay-promo-splash-sync", {
      gameId,
      channel,
      streamer,
      triggeredAt,
      durationMs,
      expiresAt,
    });

    res.json({ ok: true, triggeredAt, expiresAt });
  });

  app.post("/api/overlay/state", (req, res) => {
    applyOverlayNoCacheHeaders(res);
    const body = req.body || {};
    const gameId = String(body.gameId || "")
      .trim()
      .toLowerCase();
    const streamer = sanitizeOverlayStreamer(body.streamer);
    const channel = sanitizeOverlayChannel(body.channel);
    if (!gameId || body.state === undefined) {
      res.status(400).json({ ok: false, error: "Missing gameId or state" });
      return;
    }
    const hostSessionId =
      typeof body.hostSessionId === "string" ? body.hostSessionId : undefined;
    const seq = typeof body.seq === "number" ? body.seq : undefined;
    const stateHash =
      typeof body.stateHash === "string" ? body.stateHash : undefined;
    const allTimeTop = Array.isArray(body.allTimeTop)
      ? body.allTimeTop.slice(0, 8)
      : undefined;
    const packet = upsertOverlaySnapshot({
      gameId,
      streamer,
      channel,
      state: body.state,
      hostSessionId,
      seq,
      stateHash,
      allTimeTop,
    });
    res.json({
      ok: true,
      updatedAt: packet.updatedAt,
      hostSessionId: packet.hostSessionId,
      seq: packet.seq,
      stateHash: packet.stateHash,
      serverVersion: packet.serverVersion,
      bootId: serverBootId,
    });
  });

  app.get("/api/overlay/state", async (req, res) => {
    applyOverlayNoCacheHeaders(res);
    const gameId = String(req.query.gameId || "")
      .trim()
      .toLowerCase();
    const streamer = sanitizeOverlayStreamer(req.query.streamer);
    const channel = sanitizeOverlayChannel(req.query.channel);
    const afterVersionRaw = Number(req.query.afterVersion);
    const afterBootId = String(req.query.afterBootId || "").trim();
    if (!gameId) {
      res.status(400).json({ ok: false, error: "Missing gameId" });
      return;
    }
    let snap = getNewestOverlaySnapshot(gameId, streamer, channel);
    if (!snap) {
      const mysqlPool = getMysqlPool();
      if (mysqlPool) {
        try {
          const candidateKeys: string[] = [];
          if (channel) candidateKeys.push(`overlay:${gameId}:ch:${channel}`);
          if (streamer) candidateKeys.push(`overlay:${gameId}:s:${streamer}`);
          if (!channel && !streamer) candidateKeys.push(`overlay:${gameId}:default`);
          for (const docId of candidateKeys) {
            const [rows] = await mysqlPool.query<
              Array<{
                channel: string;
                streamer: string;
                host_session_id: string;
                seq: number;
                state_hash: string;
                state_json: string;
                updated_at: number;
              }> &
                import("mysql2").RowDataPacket[]
            >(
              `SELECT channel, streamer, host_session_id, seq, state_hash, state_json, updated_at
                 FROM overlay_sessions
                WHERE doc_id = ?
                LIMIT 1`,
              [docId.slice(0, 160)],
            );
            if (rows && rows.length > 0) {
              const row = rows[0];
              const parsed = JSON.parse(String(row.state_json || "null"));
              if (parsed !== null && parsed !== undefined) {
                const serverVersion = ++overlayVersionCounter;
                const hydrated = {
                  state: parsed,
                  updatedAt: Number(row.updated_at) || Date.now(),
                  streamer: String(row.streamer || streamer),
                  channel: String(row.channel || channel),
                  hostSessionId: String(row.host_session_id || ""),
                  hostCreatedAt: 0,
                  seq: Number(row.seq) || 0,
                  stateHash: String(row.state_hash || ""),
                  serverVersion,
                };
                overlaySnapshots.set(docId, hydrated);
                snap = hydrated;
                break;
              }
            }
          }
        } catch {
          // Non-fatal fallback
        }
      }
    }
    if (!snap) {
      res.json({
        ok: true,
        hasSnapshot: false,
        bootId: serverBootId,
        serverTime: Date.now(),
      });
      return;
    }
    if (
      afterBootId === serverBootId &&
      Number.isFinite(afterVersionRaw) &&
      afterVersionRaw > 0 &&
      snap.serverVersion <= afterVersionRaw
    ) {
      res.json({
        ok: true,
        hasSnapshot: true,
        unchanged: true,
        hostSessionId: snap.hostSessionId,
        seq: snap.seq,
        stateHash: snap.stateHash,
        serverVersion: snap.serverVersion,
        bootId: serverBootId,
        serverTime: Date.now(),
      });
      return;
    }
    res.json({
      ok: true,
      hasSnapshot: true,
      gameId,
      streamer: snap.streamer,
      channel: snap.channel,
      state: snap.state,
      updatedAt: snap.updatedAt,
      hostSessionId: snap.hostSessionId,
      seq: snap.seq,
      stateHash: snap.stateHash,
      serverVersion: snap.serverVersion,
      bootId: serverBootId,
      serverTime: Date.now(),
      ...(snap.allTimeTop ? { allTimeTop: snap.allTimeTop } : {}),
    });
  });

  let globalWebhookCount = 0;
  let lastWebhookTime = 0;
  let lastWebhookProvider = "";

  function normalizeSessionKey(rawSessionId: unknown): string {
    if (typeof rawSessionId === "string" && rawSessionId.trim()) {
      return rawSessionId.trim().slice(0, 140);
    }
    return "default_isolated_session";
  }

  function normalizeGameId(rawGameId: unknown): string {
    if (typeof rawGameId === "string" && rawGameId.trim()) {
      return rawGameId
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "")
        .slice(0, 48);
    }
    return "";
  }

  function resolveSessionKey(rawSessionId: unknown, rawGameId?: unknown): {
    sessionKey: string;
    baseSessionId: string;
    gameId: string;
  } {
    let baseSessionId = normalizeSessionKey(rawSessionId);
    const gameId = normalizeGameId(rawGameId);
    // Strip redundant trailing __<gameId> suffix added by getLiveConnectionSessionId(gameId)
    // so calls with getLiveConnectionSessionId() and getLiveConnectionSessionId(gameId)
    // always resolve to the exact same canonical server session.
    if (gameId && baseSessionId.toLowerCase().endsWith(`__${gameId}`)) {
      baseSessionId =
        baseSessionId.slice(0, -(gameId.length + 2)) || baseSessionId;
    }
    const sessionKey = gameId ? `${baseSessionId}::${gameId}` : baseSessionId;
    return { sessionKey, baseSessionId, gameId };
  }

  function matchesSessionBase(sess: any, rawSid: string): boolean {
    if (!rawSid || !sess) return false;
    if (sess.baseSessionId === rawSid || sess.sessionId === rawSid) return true;
    const lowerRaw = rawSid.toLowerCase();
    if (
      sess.gameId &&
      lowerRaw === `${String(sess.baseSessionId || "").toLowerCase()}__${sess.gameId}`
    ) {
      return true;
    }
    return false;
  }

  function getOrCreateSession(rawSessionId: unknown, rawGameId?: unknown): any {
    const { sessionKey, baseSessionId, gameId } = resolveSessionKey(
      rawSessionId,
      rawGameId,
    );
    let state = sessions.get(sessionKey);
    if (!state) {
      state = {
        sessionId: sessionKey,
        baseSessionId,
        gameId,
        explicitlyDisconnected: false,
        connectedUsername: null,
        connectedRoomId: null,
        directConnected: false,
        reconnecting: false,
        rateLimited: false,
        rateLimitResetAt: 0,
        lastNotice: "",
        isTestMode: false,
        provider: "tikfinity",
        connectedGames: new Set(gameId ? [gameId] : []),
        eventSeq: 0,
        recentEvents: [],
        orphanTimer: null as ReturnType<typeof setTimeout> | null,
        lastActiveAt: Date.now(),
        lastPollAt: Date.now(),
      };
      sessions.set(sessionKey, state);
    }
    state.lastActiveAt = Date.now();
    return state;
  }

  function hasActiveSocketForSession(session: any): boolean {
    const room = io.sockets.adapter.rooms.get(`session:${session.sessionId}`);
    return Boolean(room && room.size > 0);
  }

  function hasActiveClientForSession(session: any): boolean {
    if (hasActiveSocketForSession(session)) return true;
    // Also consider recent HTTP polling clients active (within 45s)
    return Date.now() - (Number(session.lastPollAt) || 0) < 45_000;
  }

  function clearSessionOrphanTimer(session: any) {
    if (session?.orphanTimer) {
      clearTimeout(session.orphanTimer);
      session.orphanTimer = null;
    }
  }

  function unsubscribeSessionFromPool(session: any, immediate = false) {
    if (session.connectedUsername) {
      tiktokLivePool.unsubscribe(session.connectedUsername, session.sessionId, {
        immediate,
      });
    } else {
      tiktokLivePool.unsubscribeEverywhere(session.sessionId, { immediate });
    }
    session.directConnected = false;
    session.reconnecting = false;
  }

  function scheduleSessionOrphanCleanup(session: any) {
    if (!session || !session.connectedUsername || session.isTestMode) return;
    if (hasActiveSocketForSession(session)) return;
    clearSessionOrphanTimer(session);
    // Give 25s grace for page reloads / network blips before releasing upstream TikTok connection
    session.orphanTimer = setTimeout(() => {
      session.orphanTimer = null;
      if (hasActiveSocketForSession(session)) return;
      if (Date.now() - (Number(session.lastPollAt) || 0) < 25_000) return;
      if (!session.connectedUsername) return;
      unsubscribeSessionFromPool(session, true);
      session.connectedUsername = null;
      session.connectedRoomId = null;
      session.directConnected = false;
      session.reconnecting = false;
      session.rateLimited = false;
      session.rateLimitResetAt = 0;
      session.lastNotice = "";
    }, 25_000);
    session.orphanTimer.unref?.();
  }

  function disconnectSessionTikTok(session: any) {
    clearSessionOrphanTimer(session);
    session.explicitlyDisconnected = true;
    unsubscribeSessionFromPool(session, true);
    session.connectedUsername = null;
    session.connectedRoomId = null;
    session.directConnected = false;
    session.reconnecting = false;
    session.viewerCount = 0;
    session.anonymousCount = 0;
    session.roomPresence = null;
    session.rateLimited = false;
    session.rateLimitResetAt = 0;
    session.lastNotice = "";
    session.isTestMode = false;
    session.connectedGames.clear();
  }

  // Clean up idle abandoned sessions and release upstream subscriptions
  const sessionCleanupTimer = setInterval(() => {
    const cutoff = Date.now() - 15 * 60 * 1000;
    for (const [key, sess] of sessions.entries()) {
      const hasListeners = hasActiveClientForSession(sess);
      if (!hasListeners && sess.connectedUsername && !sess.isTestMode) {
        unsubscribeSessionFromPool(sess, true);
        sess.connectedUsername = null;
        sess.connectedRoomId = null;
      }
      if (!hasListeners && sess.lastActiveAt < cutoff) {
        disconnectSessionTikTok(sess);
        sessions.delete(key);
      }
    }
  }, 2 * 60 * 1000);
  sessionCleanupTimer.unref();

  function pushAndEmitToSession(session: any, type: string, payload: any) {
    session.eventSeq += 1;
    session.lastActiveAt = Date.now();
    const enriched = {
      ...payload,
      ...(session.gameId ? { gameId: payload?.gameId || session.gameId } : {}),
      _seq: session.eventSeq,
      timestamp: Number(payload?.timestamp) || Date.now(),
    };
    session.recentEvents.push({
      seq: session.eventSeq,
      timestamp: enriched.timestamp,
      type,
      payload: enriched,
    });
    if (session.recentEvents.length > 250) {
      session.recentEvents.splice(0, session.recentEvents.length - 250);
    }
    io.to(`session:${session.sessionId}`).emit(type, enriched);
  }

  function buildSessionStatusPayload(session: any, gameId?: string) {
    const cleanUsername = session.connectedUsername || "";
    const isConnected = Boolean(cleanUsername);
    const resolvedGameId = gameId || session.gameId || undefined;
    const connectionMode: "test" | "direct" | "relay" = session.isTestMode
      ? "test"
      : session.directConnected
        ? "direct"
        : "relay";
    return {
      connected: isConnected,
      reconnecting: Boolean(session.reconnecting),
      directConnected: Boolean(session.directConnected),
      connectionMode,
      viewerCount: isConnected ? Number(session.viewerCount) || 0 : 0,
      anonymousCount: isConnected ? Number(session.anonymousCount) || 0 : 0,
      rateLimited: Boolean(session.rateLimited),
      rateLimitResetAt: session.rateLimitResetAt || undefined,
      notice: session.lastNotice || undefined,
      username: cleanUsername,
      roomId: isConnected
        ? session.connectedRoomId || `LIVE_${cleanUsername}`
        : "",
      gameId: resolvedGameId,
      isTestMode: Boolean(session.isTestMode),
      provider: session.provider || "tikfinity",
    };
  }

  function emitConnectedState(session: any, gameId?: string) {
    const statusPayload = buildSessionStatusPayload(session, gameId);
    const connPayload = {
      username: statusPayload.username,
      roomId: statusPayload.roomId,
      gameId: statusPayload.gameId,
      isTestMode: statusPayload.isTestMode,
      provider: statusPayload.provider,
      directConnected: statusPayload.directConnected,
      connectionMode: statusPayload.connectionMode,
      viewerCount: statusPayload.viewerCount,
      anonymousCount: statusPayload.anonymousCount,
      rateLimited: statusPayload.rateLimited,
      notice: statusPayload.notice,
    };

    io.to(`session:${session.sessionId}`).emit("tiktok-connected", connPayload);
    io.to(`session:${session.sessionId}`).emit("tiktok-status", statusPayload);
  }

  function applyUpstreamSnapshotToSession(
    session: any,
    snap: UpstreamStatusSnapshot,
    gameId?: string,
  ) {
    if (session.explicitlyDisconnected || session.isTestMode) return;
    if (
      !session.connectedUsername ||
      session.connectedUsername.toLowerCase() !== snap.username.toLowerCase()
    ) {
      return;
    }
    session.directConnected = snap.directConnected;
    session.reconnecting = snap.reconnecting;
    session.connectedRoomId = snap.roomId || `LIVE_${session.connectedUsername}`;
    session.viewerCount = Number(snap.viewerCount) || 0;
    session.anonymousCount = Number(snap.anonymousCount) || 0;
    session.rateLimited = snap.rateLimited;
    session.rateLimitResetAt = snap.rateLimitResetAt || 0;
    session.lastNotice = snap.notice || "";
    session.lastActiveAt = Date.now();
    emitConnectedState(session, gameId);
  }

  async function connectSessionTikTokStream(
    session: any,
    rawUsername: string,
    gameId?: string,
    options: {
      isTestMode?: boolean;
      provider?: string;
      forceReconnect?: boolean;
    } = {},
  ) {
    const cleanUsername = String(rawUsername || "")
      .trim()
      .replace(/^@+/, "");
    if (!cleanUsername) {
      return { connected: false, error: "Username is required" };
    }

    const isTestMode = Boolean(options?.isTestMode);
    const provider =
      options?.provider === "bettertok" ? "bettertok" : "tikfinity";
    const forceReconnect = Boolean(options?.forceReconnect);

    if (gameId) {
      session.connectedGames.add(gameId);
    }
    session.provider = provider;
    session.lastActiveAt = Date.now();
    session.lastPollAt = Date.now();
    clearSessionOrphanTimer(session);

    // 1. Test / Simulation Mode: connect immediately without touching TikTok/EulerStream
    if (isTestMode) {
      unsubscribeSessionFromPool(session, true);
      session.explicitlyDisconnected = false;
      session.isTestMode = true;
      session.directConnected = false;
      session.reconnecting = false;
      session.rateLimited = false;
      session.rateLimitResetAt = 0;
      session.lastNotice = "";
      session.connectedUsername = cleanUsername;
      session.connectedRoomId = "TEST_SIMULATION_ROOM";
      emitConnectedState(session, gameId);
      return {
        ok: true,
        ...buildSessionStatusPayload(session, gameId),
      };
    }

    // 2. If switching usernames, detach immediately from the previous upstream room
    if (
      session.connectedUsername &&
      session.connectedUsername.toLowerCase() !== cleanUsername.toLowerCase()
    ) {
      unsubscribeSessionFromPool(session, true);
    }

    session.explicitlyDisconnected = false;
    session.isTestMode = false;
    session.connectedUsername = cleanUsername;
    if (!session.directConnected) {
      session.connectedRoomId = `LIVE_${cleanUsername}`;
    }

    // 3. Subscribe this session to the shared upstream TikTokLiveConnection pool
    const snap = await tiktokLivePool.subscribe(
      cleanUsername,
      {
        id: session.sessionId,
        hasActiveListeners: () => hasActiveClientForSession(session),
        onChat: (chatPayload) => {
          if (session.explicitlyDisconnected || session.isTestMode) return;
          cacheTikTokAvatarFromLiveUrl(chatPayload.uniqueId, chatPayload.profilePictureUrl);
          pushAndEmitToSession(session, "chat-message", chatPayload);
        },
        onLike: (likePayload) => {
          if (session.explicitlyDisconnected || session.isTestMode) return;
          cacheTikTokAvatarFromLiveUrl(likePayload.uniqueId, likePayload.profilePictureUrl);
          pushAndEmitToSession(session, "like-event", likePayload);
        },
        onGift: (giftPayload) => {
          if (session.explicitlyDisconnected || session.isTestMode) return;
          cacheTikTokAvatarFromLiveUrl(giftPayload.uniqueId, giftPayload.profilePictureUrl);
          pushAndEmitToSession(session, "gift-event", giftPayload);
        },
        onStatus: (nextSnap) => {
          applyUpstreamSnapshotToSession(session, nextSnap, gameId);
        },
        onRoomPresence: (presence: NormalizedRoomPresence) => {
          if (session.explicitlyDisconnected || session.isTestMode) return;
          session.viewerCount = presence.viewerCount;
          session.anonymousCount = presence.anonymousCount;
          session.roomPresence = presence;
          session.lastActiveAt = Date.now();
          io.to(`session:${session.sessionId}`).emit("room-presence", {
            ...presence,
            ...(gameId ? { gameId } : {}),
          });
        },
      },
      { forceReconnect },
    );

    applyUpstreamSnapshotToSession(session, snap, gameId);
    const initialPresence = tiktokLivePool.getRoomPresence(cleanUsername);
    if (initialPresence) {
      session.roomPresence = initialPresence;
      session.viewerCount = initialPresence.viewerCount;
      session.anonymousCount = initialPresence.anonymousCount;
    }

    return {
      ok: true,
      ...buildSessionStatusPayload(session, gameId),
      roomPresence: session.roomPresence || null,
    };
  }

  // Normalize external webhook payloads (TikFinity, BetterTok, custom scripts)
  function ingestWebhookPayload(rawPayload: any, providerName = "tiktok") {
    let payload: any =
      rawPayload && typeof rawPayload === "object" ? { ...rawPayload } : {};
    if (typeof payload.data === "string") {
      try {
        const parsed = JSON.parse(payload.data);
        if (parsed && typeof parsed === "object") {
          payload = { ...payload, ...parsed };
        }
      } catch {}
    } else if (payload.data && typeof payload.data === "object") {
      payload = { ...payload, ...payload.data };
    }
    if (payload.event && typeof payload.event === "object") {
      payload = { ...payload, ...payload.event };
    }

    const user =
      payload.user ||
      payload.sender ||
      payload.author ||
      payload.common?.user ||
      {};
    const rawNick =
      user.nickname ||
      user.nickName ||
      user.displayName ||
      user.name ||
      payload.nickname ||
      payload.nickName ||
      payload.displayName ||
      payload.name ||
      "";
    const cleanedNick = String(rawNick).trim().replace(/^@+/, "");
    const rawUnique =
      user.uniqueId ||
      user.displayId ||
      user.username ||
      user.handle ||
      user.userId ||
      user.id ||
      payload.uniqueId ||
      payload.displayId ||
      payload.username ||
      payload.handle ||
      payload.userId ||
      "";
    const cleanedUnique = String(rawUnique).trim().replace(/^@+/, "");
    const uniqueId =
      cleanedUnique && cleanedUnique.toLowerCase() !== "viewer"
        ? cleanedUnique
        : cleanedNick && cleanedNick.toLowerCase() !== "viewer"
          ? cleanedNick
          : cleanedUnique || "viewer";
    const nickname = cleanedNick || uniqueId || "Viewer";
    const extractedWebhookPfp =
      extractProfilePicture(payload) || extractProfilePicture(user);
    if (extractedWebhookPfp && uniqueId && uniqueId.toLowerCase() !== "viewer") {
      cacheTikTokAvatarFromLiveUrl(uniqueId, extractedWebhookPfp);
    }
    const profilePictureUrl =
      extractedWebhookPfp ||
      `https://i.pravatar.cc/150?u=${encodeURIComponent(uniqueId || nickname)}`;

    const eventType = String(
      payload.type || payload.event || payload.eventType || payload.event_type || "",
    ).toLowerCase();

    let normType = null;
    let normData = null;

    if (
      eventType === "gift" ||
      eventType === "gift-event" ||
      payload.giftName ||
      payload.gift_name ||
      payload.diamondCount
    ) {
      normType = "gift-event";
      const repeatCount =
        Number(payload.repeatCount || payload.repeat_count || payload.count) || 1;
      const diamondCount =
        Number(
          payload.diamondCount ||
            payload.diamonds ||
            payload.gift?.diamondCount,
        ) || 1;
      normData = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        userId: uniqueId,
        uniqueId,
        username: uniqueId,
        nickname,
        giftName: String(
          payload.giftName || payload.gift_name || payload.gift?.name || "Gift",
        ),
        giftId: Number(payload.giftId) || 0,
        repeatCount,
        diamondCount: diamondCount * repeatCount,
        repeatEnd: true,
        profilePictureUrl,
        avatar: profilePictureUrl,
        timestamp: Date.now(),
      };
    } else if (
      eventType === "like" ||
      eventType === "like-event" ||
      payload.likeCount ||
      payload.like_count
    ) {
      normType = "like-event";
      const likeCount =
        Number(payload.likeCount || payload.like_count || payload.count) || 1;
      normData = {
        userId: uniqueId,
        uniqueId,
        username: uniqueId,
        nickname,
        likeCount: Math.max(1, likeCount),
        totalLikeCount:
          Number(payload.totalLikeCount || payload.total) || likeCount,
        profilePictureUrl,
        avatar: profilePictureUrl,
        timestamp: Date.now(),
      };
    } else {
      const comment = String(
        payload.comment ||
          payload.content ||
          payload.message ||
          payload.text ||
          payload.word ||
          payload.msg ||
          payload.chatMessage ||
          payload.chat ||
          "",
      ).trim();
      if (comment) {
        normType = "chat-message";
        normData = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          userId: uniqueId,
          uniqueId,
          username: uniqueId,
          nickname,
          comment,
          text: comment,
          profilePictureUrl,
          avatar: profilePictureUrl,
          timestamp: Date.now(),
        };
      }
    }

    if (!normType || !normData) {
      return null;
    }

    globalWebhookCount += 1;
    lastWebhookTime = Date.now();
    lastWebhookProvider = providerName;

    const targetSessionId =
      typeof payload.sessionId === "string" && payload.sessionId.trim()
        ? normalizeSessionKey(payload.sessionId)
        : "";
    const targetGameId = normalizeGameId(payload.gameId);
    const targetChannel =
      typeof payload.channel === "string" ? payload.channel.trim() : "";
    const targetRoomId =
      typeof payload.roomId === "string"
        ? payload.roomId.trim()
        : typeof payload.room === "string"
          ? payload.room.trim()
          : "";
    const streamerHint = String(
      payload.streamer ||
        payload.streamerUsername ||
        payload.host ||
        payload.roomUsername ||
        "",
    )
      .trim()
      .replace(/^@+/, "");
    const cleanStreamerHint = streamerHint.toLowerCase();

    let inkstreamForwarded = 0;
    let mpwhForwarded = 0;

    // Route webhook chat directly into matching InkStream / Word Hunt rooms when scoped
    if (normType === "chat-message" && normData && "comment" in normData) {
      if (!targetGameId || targetGameId === "inkstream") {
        inkstreamForwarded = inkstream.gameManager.injectExternalWebhookChat(
          {
            streamerHint: cleanStreamerHint,
            roomId: targetRoomId,
            sessionId: targetSessionId,
          },
          {
            uniqueId: normData.uniqueId,
            nickname: normData.nickname,
            comment: normData.comment,
            profilePictureUrl: normData.profilePictureUrl,
          },
        );
      }
      if (!targetGameId || targetGameId === "mpwh") {
        mpwhForwarded = mpwh.manager.injectExternalWebhookChat(
          {
            streamerHint: cleanStreamerHint,
            channel: targetChannel || targetRoomId,
            sessionId: targetSessionId,
          },
          {
            uniqueId: normData.uniqueId,
            nickname: normData.nickname,
            comment: normData.comment,
            profilePictureUrl: normData.profilePictureUrl,
          },
        );
      }
    }

    // Route strictly to the targeted streamer session(s) — NEVER broadcast globally across all connected streamers
    const skipBridgeEcho =
      (targetGameId === "inkstream" && inkstreamForwarded > 0) ||
      (targetGameId === "mpwh" && mpwhForwarded > 0);

    if (!skipBridgeEcho) {
      if (targetSessionId) {
        if (targetGameId) {
          const exactSess = getOrCreateSession(targetSessionId, targetGameId);
          if (!exactSess.explicitlyDisconnected) {
            pushAndEmitToSession(exactSess, normType, normData);
          }
        } else {
          let matchedAny = false;
          for (const sess of sessions.values()) {
            if (matchesSessionBase(sess, targetSessionId)) {
              if (!sess.explicitlyDisconnected) {
                pushAndEmitToSession(sess, normType, normData);
              }
              matchedAny = true;
            }
          }
          if (!matchedAny) {
            const defSess = getOrCreateSession(targetSessionId);
            if (!defSess.explicitlyDisconnected) {
              pushAndEmitToSession(defSess, normType, normData);
            }
          }
        }
      } else if (cleanStreamerHint) {
        for (const sess of sessions.values()) {
          if (sess.explicitlyDisconnected) continue;
          if (targetGameId && sess.gameId && sess.gameId !== targetGameId) {
            continue;
          }
          if (
            sess.connectedUsername &&
            sess.connectedUsername.toLowerCase() === cleanStreamerHint
          ) {
            pushAndEmitToSession(sess, normType, normData);
          }
        }
      } else if (sessions.has("default_isolated_session")) {
        const defSess = sessions.get("default_isolated_session");
        if (!defSess.explicitlyDisconnected) {
          pushAndEmitToSession(defSess, normType, normData);
        }
      }
    }

    return { type: normType, payload: normData, provider: providerName };
  }

  // ============================================================================
  // REST Endpoints for TikTok Bridge & Admin Auth
  // ============================================================================
  app.get("/api/tiktok/status", (req, res) => {
    const gameId = normalizeGameId(req.query.gameId) || undefined;
    const session = getOrCreateSession(req.query.sessionId, gameId);
    session.lastPollAt = Date.now();
    clearSessionOrphanTimer(session);
    res.json({
      ok: true,
      ...buildSessionStatusPayload(session, gameId),
      seq: session.eventSeq,
      lastWebhookTime,
      lastWebhookProvider,
      totalWebhooksReceived: globalWebhookCount,
    });
  });

  app.get("/api/tiktok/events", (req, res) => {
    const gameId = normalizeGameId(req.query.gameId) || undefined;
    const session = getOrCreateSession(req.query.sessionId, gameId);
    session.lastPollAt = Date.now();
    clearSessionOrphanTimer(session);
    const since = Number(req.query.since) || 0;
    const events = session.recentEvents.filter((e: any) => e.seq > since);
    res.json({
      ok: true,
      ...buildSessionStatusPayload(session, gameId),
      roomPresence: session.roomPresence || null,
      seq: session.eventSeq,
      events,
    });
  });

  app.get("/api/tiktok/diagnostic", (req, res) => {
    const gameId = normalizeGameId(req.query.gameId) || undefined;
    const session = getOrCreateSession(req.query.sessionId, gameId);
    res.json({
      ok: true,
      ...buildSessionStatusPayload(session, gameId),
      lastWebhookTime,
      lastWebhookProvider,
      totalWebhooksReceived: globalWebhookCount,
      activeSessions: sessions.size,
      pool: tiktokLivePool.getDiagnostics(),
      recentEvents: session.recentEvents.slice(-10),
      serverTime: Date.now(),
    });
  });

  app.get("/api/tiktok/sample-words", (_req, res) => {
    const words = [
      "planet",
      "galaxy",
      "orbit",
      "science",
      "history",
      "nature",
      "system",
      "energy",
    ];
    res.json({
      words,
      titleWords: ["planet", "galaxy", "science", "history"],
      rareWords: ["orbit", "nebula", "cosmos", "gravity"],
      commonWords: ["nature", "system", "energy", "world", "time", "year"],
    });
  });

  app.post("/api/tiktok/connect", async (req, res) => {
    const body = parseRequestBody(req);
    const gameId =
      normalizeGameId(body.gameId || req.query.gameId) || undefined;
    const session = getOrCreateSession(
      body.sessionId || req.query.sessionId,
      gameId,
    );
    const result = await connectSessionTikTokStream(
      session,
      body.username || "",
      gameId,
      {
        isTestMode: Boolean(body.isTestMode),
        provider: body.provider,
        forceReconnect: Boolean(body.forceReconnect),
      },
    );
    res.json({ ...result, gameId });
  });

  app.post("/api/tiktok/disconnect", (req, res) => {
    const body = parseRequestBody(req);
    const gameId =
      normalizeGameId(body.gameId || req.query.gameId) || undefined;
    const rawSid = normalizeSessionKey(body.sessionId || req.query.sessionId);
    const primarySession = getOrCreateSession(rawSid, gameId);
    const targets = new Set<any>([primarySession]);
    for (const sess of sessions.values()) {
      if (gameId && sess.gameId !== gameId) continue;
      if (
        matchesSessionBase(sess, rawSid) ||
        sess.baseSessionId === primarySession.baseSessionId
      ) {
        targets.add(sess);
      }
    }
    for (const sess of targets) {
      disconnectSessionTikTok(sess);
      const statusPayload = buildSessionStatusPayload(
        sess,
        gameId || sess.gameId || undefined,
      );
      io.to(`session:${sess.sessionId}`).emit("tiktok-status", statusPayload);
      io.to(`session:${sess.sessionId}`).emit(
        "tiktok-disconnected",
        gameId || sess.gameId ? { gameId: gameId || sess.gameId } : undefined,
      );
    }
    res.json({ ok: true, connected: false, gameId });
  });

  // External Webhook & Event Ingestion Endpoints (TikFinity, BetterTok, custom scripts)
  const handleWebhookIngest =
    (providerName: string) => (req: express.Request, res: express.Response) => {
      const result = ingestWebhookPayload(
        { ...req.query, ...parseRequestBody(req) },
        providerName,
      );
      if (result) {
        res.json({ ok: true, ...result });
        return;
      }
      res.json({ ok: true, status: "ready" });
    };

  app.post("/api/tiktok/event", handleWebhookIngest("tiktok"));
  app.post("/api/tiktok/webhook", handleWebhookIngest("tiktok"));
  app.post("/api/tikfinity/event", handleWebhookIngest("tikfinity"));
  app.post("/api/tikfinity/webhook", handleWebhookIngest("tikfinity"));
  app.post("/api/bettertok/event", handleWebhookIngest("bettertok"));
  app.post("/api/bettertok/webhook", handleWebhookIngest("bettertok"));

  app.post("/api/tiktok/simulate", (req, res) => {
    const gameId =
      normalizeGameId(
        req.body?.gameId || req.body?.payload?.gameId || req.query.gameId,
      ) || undefined;
    const session = getOrCreateSession(
      req.body?.sessionId || req.query.sessionId,
      gameId,
    );
    const { type, payload } = req.body || {};
    if (
      type === "chat-message" ||
      type === "like-event" ||
      type === "gift-event"
    ) {
      const enrichedPayload = { ...(payload || {}) };
      if (type === "chat-message") {
        const nestedUser =
          enrichedPayload.user ||
          enrichedPayload.userDetails ||
          enrichedPayload.author ||
          enrichedPayload.sender ||
          {};
        const nick = String(
          enrichedPayload.nickname ||
            enrichedPayload.displayName ||
            nestedUser.nickname ||
            nestedUser.displayName ||
            enrichedPayload.uniqueId ||
            enrichedPayload.username ||
            "Viewer",
        )
          .trim()
          .replace(/^@+/, "");
        const candidateId = String(
          enrichedPayload.uniqueId ||
            enrichedPayload.userId ||
            enrichedPayload.username ||
            nestedUser.uniqueId ||
            nestedUser.username ||
            nestedUser.userId ||
            "",
        )
          .trim()
          .replace(/^@+/, "");
        const uId =
          candidateId && candidateId.toLowerCase() !== "viewer"
            ? candidateId
            : nick && nick.toLowerCase() !== "viewer"
              ? nick
              : "viewer";
        const comment = String(
          enrichedPayload.comment || enrichedPayload.text || "",
        ).trim();
        const pfp =
          cleanUrl(
            enrichedPayload.profilePictureUrl ||
              enrichedPayload.avatar ||
              nestedUser.profilePictureUrl ||
              nestedUser.avatar ||
              "",
          ) ||
          `https://i.pravatar.cc/150?u=${encodeURIComponent(uId || nick)}`;
        enrichedPayload.userId = uId;
        enrichedPayload.uniqueId = uId;
        enrichedPayload.username = uId;
        enrichedPayload.nickname = nick;
        enrichedPayload.comment = comment;
        enrichedPayload.text = comment;
        enrichedPayload.profilePictureUrl = pfp;
        enrichedPayload.avatar = pfp;
      }
      pushAndEmitToSession(session, type, enrichedPayload);
      res.json({ ok: true, seq: session.eventSeq });
    } else {
      res.status(400).json({ ok: false, error: "Invalid event type" });
    }
  });

  // Streamer Auth & Activity Endpoints
  app.post("/api/auth/streamer-activity", (req, res) => {
    const body = parseRequestBody(req);
    const rawSid = normalizeSessionKey(body.sessionId || req.query.sessionId);
    const now = Date.now();
    for (const sess of sessions.values()) {
      if (matchesSessionBase(sess, rawSid)) {
        sess.lastActiveAt = now;
      }
    }
    res.json({ ok: true });
  });

  app.post("/api/auth/streamer-logout", (req, res) => {
    const body = parseRequestBody(req);
    const rawSid = normalizeSessionKey(body.sessionId || req.query.sessionId);
    for (const sess of sessions.values()) {
      if (matchesSessionBase(sess, rawSid)) {
        disconnectSessionTikTok(sess);
        io.to(`session:${sess.sessionId}`).emit(
          "tiktok-status",
          buildSessionStatusPayload(sess, sess.gameId || undefined),
        );
        io.to(`session:${sess.sessionId}`).emit(
          "tiktok-disconnected",
          sess.gameId ? { gameId: sess.gameId } : undefined,
        );
      }
    }
    res.json({ ok: true });
  });

  app.post("/api/auth/validate-streamer", (req, res) => {
    const rawUser = String(req.body?.username || "")
      .trim()
      .replace(/^@+/, "")
      .toLowerCase();
    const rawKey = String(req.body?.key || "")
      .trim()
      .toUpperCase();
    const streamers = loadServerStreamers();
    const matched = streamers.find(
      (u) =>
        String(u.username || "").toLowerCase() === rawUser &&
        String(u.key || "").toUpperCase() === rawKey,
    );
    if (!matched) {
      res.status(401).json({
        ok: false,
        error: "Invalid @username or LIVE-xxxx-xxxx key.",
      });
      return;
    }
    res.json({ ok: true, user: matched });
  });

  app.get("/api/admin/authorized-users", (_req, res) => {
    res.json({ ok: true, users: loadServerStreamers() });
  });

  app.post("/api/admin/authorized-users", (req, res) => {
    const current = loadServerStreamers();
    if (Array.isArray(req.body?.users)) {
      saveServerStreamers(req.body.users);
      res.json({ ok: true, users: req.body.users });
      return;
    }
    const cleanUser = String(req.body?.username || "")
      .trim()
      .replace(/^@+/, "")
      .toLowerCase();
    const key = String(req.body?.key || "")
      .trim()
      .toUpperCase();
    if (!cleanUser || !key) {
      res.status(400).json({ ok: false, error: "Username and key required" });
      return;
    }
    const existingIdx = current.findIndex((u) => u.username === cleanUser);
    const record = {
      id:
        existingIdx >= 0
          ? current[existingIdx].id
          : `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      username: cleanUser,
      displayHandle: `@${cleanUser}`,
      key,
      label: req.body?.label ? String(req.body.label).trim() : undefined,
      createdAt: Date.now(),
      createdBy: req.body?.createdBy || "MPAdmin",
    };
    if (existingIdx >= 0) {
      current[existingIdx] = record;
    } else {
      current.unshift(record);
    }
    saveServerStreamers(current);
    res.json({ ok: true, user: record, users: current });
  });

  app.post("/api/admin/login", (req, res) => {
    const username = String(req.body?.username || "").trim();
    const password = String(req.body?.password || "");
    if (
      username.toLowerCase() === "mpadmin" &&
      password === "MPPassword1"
    ) {
      res.json({
        ok: true,
        username: "MPAdmin",
        token: `adm_${Date.now()}`,
      });
      return;
    }
    res.status(401).json({ ok: false, error: "Invalid admin credentials" });
  });

  app.get("/api/admin/registered-users", async (_req, res) => {
    const registered = loadServerRegisteredUsers();
    const mysqlUsers = (await getMysqlRegisteredUsersForAdmin()) || [];
    const streamers = loadServerStreamers();
    const byUid = new Map<string, ServerRegisteredUser>();
    const handlesPresent = new Set<string>();

    for (const u of [...registered, ...mysqlUsers]) {
      const prev = byUid.get(u.uid);
      const handle = normalizeServerTikTokHandle(
        u.linkedTikTokHandle || prev?.linkedTikTokHandle || "",
      );
      const resolvedAvatar = sanitizeServerAvatarUrl(
        u.avatarUrl || (u as ServerRegisteredUser).tiktokAvatarUrl || prev?.avatarUrl,
        handle,
      );
      byUid.set(u.uid, {
        uid: u.uid,
        displayName:
          u.displayName && u.displayName !== "Player"
            ? u.displayName
            : prev?.displayName || u.displayName || "Player",
        tiktokConnected: Boolean(handle),
        linkedTikTokHandle: handle,
        avatarUrl: resolvedAvatar,
        tiktokAvatarUrl: handle ? resolvedAvatar : "",
        authProvider:
          u.authProvider !== "site"
            ? u.authProvider
            : prev?.authProvider || u.authProvider,
        createdAt: Math.min(prev?.createdAt || u.createdAt, u.createdAt),
        updatedAt: Math.max(prev?.updatedAt || 0, u.updatedAt),
      });
      if (handle) {
        handlesPresent.add(handle);
      }
    }

    for (const st of streamers) {
      const handle = normalizeServerTikTokHandle(st.username || st.displayHandle);
      if (handle && !handlesPresent.has(handle)) {
        const uid = `streamer_${handle.replace(/^@+/, "")}`;
        if (!byUid.has(uid)) {
          const ts = Number(st.createdAt) > 0 ? Number(st.createdAt) : Date.now();
          const avatarUrl = sanitizeServerAvatarUrl("", handle);
          byUid.set(uid, {
            uid,
            displayName: sanitizeServerDisplayName(st.label || st.username || handle.replace(/^@+/, "")),
            tiktokConnected: true,
            linkedTikTokHandle: handle,
            avatarUrl,
            tiktokAvatarUrl: avatarUrl,
            authProvider: "site",
            createdAt: ts,
            updatedAt: ts,
          });
        }
      }
    }

    const combined = Array.from(byUid.values()).sort(
      (a, b) => b.updatedAt - a.updatedAt,
    );
    // Warm avatar cache in background for registered users who linked a TikTok handle
    for (const u of combined) {
      if (u.linkedTikTokHandle) {
        const clean = cleanTikTokHandleForAvatar(u.linkedTikTokHandle);
        if (clean && !getCachedTikTokAvatarFromDisk(clean)) {
          void downloadTikTokProfileAvatar(clean, false);
        }
      }
    }
    res.json({ ok: true, users: combined });
  });

  app.post("/api/registered-users/sync", (req, res) => {
    const candidates: Array<ServerRegisteredUser & { explicitTikTokUpdate?: boolean }> = [];
    if (Array.isArray(req.body?.users)) {
      for (const rawItem of req.body.users) {
        const clean = sanitizeRegisteredUserPayload(rawItem);
        if (clean) {
          candidates.push({
            ...clean,
            explicitTikTokUpdate: Boolean(rawItem?.explicitTikTokUpdate),
          });
        }
      }
    }
    if (req.body?.user) {
      const clean = sanitizeRegisteredUserPayload(req.body.user);
      if (clean) {
        candidates.push({
          ...clean,
          explicitTikTokUpdate: Boolean(
            req.body?.explicitTikTokUpdate ?? req.body?.user?.explicitTikTokUpdate,
          ),
        });
      }
    }
    if (candidates.length === 0) {
      res.status(400).json({ ok: false, error: "Valid user record required" });
      return;
    }
    const merged = upsertServerRegisteredUsers(candidates);
    // Proactively download TikTok profile avatars for any users with a linked TikTok @
    for (const c of candidates) {
      if (c.linkedTikTokHandle) {
        void downloadTikTokProfileAvatar(c.linkedTikTokHandle);
      }
    }
    res.json({ ok: true, count: merged.length, users: merged });
  });

  app.get("/api/tiktok/profile-avatar", async (req, res) => {
    const rawUsername = req.query.username || req.query.handle || "";
    const force = req.query.force === "1" || req.query.force === "true";
    const clean = String(rawUsername || "")
      .trim()
      .replace(/^@+/, "")
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, "");
    if (!clean) {
      res.status(400).json({ ok: false, error: "TikTok username required" });
      return;
    }
    const downloaded = await downloadTikTokProfileAvatar(clean, force);
    if (downloaded && downloaded.dataUrl) {
      res.json({
        ok: true,
        username: `@${clean}`,
        avatarUrl: downloaded.dataUrl,
        endpointUrl: `/api/tiktok/avatar/${encodeURIComponent(clean)}`,
      });
      return;
    }
    res.json({
      ok: false,
      username: `@${clean}`,
      avatarUrl: "",
      endpointUrl: `/api/tiktok/avatar/${encodeURIComponent(clean)}`,
    });
  });

  app.post("/api/tiktok/profile-avatar", async (req, res) => {
    const rawUsername = req.body?.username || req.body?.handle || "";
    const rawSourceUrl = cleanUrl(req.body?.sourceUrl || req.body?.profilePictureUrl || "");
    const force = Boolean(req.body?.force);
    const clean = cleanTikTokHandleForAvatar(rawUsername);
    if (!clean) {
      res.status(400).json({ ok: false, error: "TikTok username required" });
      return;
    }

    let downloaded: CachedTikTokAvatar | null = null;
    if (rawSourceUrl && isSafeTikTokImageUrl(rawSourceUrl)) {
      const existing = !force ? getCachedTikTokAvatarFromDisk(clean) : null;
      if (existing && Date.now() - (existing.updatedAt || 0) < 6 * 60 * 60 * 1000) {
        associateCachedAvatarWithRegisteredUsers(clean);
        downloaded = existing;
      } else {
        downloaded = await fetchImageAsCachedAvatar(clean, rawSourceUrl);
      }
    }
    if (!downloaded) {
      downloaded = await downloadTikTokProfileAvatar(clean, force);
    }

    if (downloaded && downloaded.dataUrl) {
      res.json({
        ok: true,
        username: `@${clean}`,
        avatarUrl: downloaded.dataUrl,
        endpointUrl: `/api/tiktok/avatar/${encodeURIComponent(clean)}`,
      });
      return;
    }
    res.json({
      ok: false,
      username: `@${clean}`,
      avatarUrl: "",
      endpointUrl: `/api/tiktok/avatar/${encodeURIComponent(clean)}`,
    });
  });

  app.get("/api/tiktok/avatar/:username", async (req, res) => {
    const clean = cleanTikTokHandleForAvatar(req.params.username);
    const force = req.query.force === "1" || req.query.refresh === "1" || req.query.force === "true";
    if (!clean) {
      res.status(404).end();
      return;
    }
    const downloaded = await downloadTikTokProfileAvatar(clean, force);
    if (downloaded && downloaded.dataUrl) {
      const commaIdx = downloaded.dataUrl.indexOf(",");
      if (commaIdx > 0) {
        const base64 = downloaded.dataUrl.slice(commaIdx + 1);
        const buf = Buffer.from(base64, "base64");
        res.setHeader("Content-Type", downloaded.contentType || "image/jpeg");
        res.setHeader("Cache-Control", force ? "no-store" : "public, max-age=300");
        res.send(buf);
        return;
      }
    }
    res.redirect(`https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(clean)}`);
  });

  // ============================================================================
  // Pointless Live Multiplayer Room State & Lookup API
  // ============================================================================
  interface PointlessRoomPlayer {
    id: string;
    name: string;
    avatarColor: string;
    connected: boolean;
    socketId: string;
  }
  interface PointlessLiveRoom {
    code: string;
    hostSocketId: string;
    createdAt: number;
    players: Map<string, PointlessRoomPlayer>;
    latestSnapshot: unknown;
  }
  const pointlessRooms = new Map<string, PointlessLiveRoom>();
  const generatePointlessRoomCode = (): string => {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = "";
      for (let i = 0; i < 4; i++) {
        code += alphabet[Math.floor(Math.random() * alphabet.length)];
      }
      if (!pointlessRooms.has(code)) return code;
    }
    return `P${Date.now().toString(36).slice(-3).toUpperCase()}`;
  };
  const serializePointlessRoomPlayers = (room: PointlessLiveRoom) =>
    Array.from(room.players.values()).map(({ id, name, avatarColor, connected }) => ({
      id,
      name,
      avatarColor,
      connected,
    }));

  app.get("/api/pointless/rooms/:code", (req, res) => {
    const code = String(req.params.code || "").trim().toUpperCase();
    const room = pointlessRooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false });
      return;
    }
    const snap = room.latestSnapshot as { phase?: string } | null;
    res.json({
      exists: true,
      code: room.code,
      playerCount: room.players.size,
      phase: snap?.phase ?? "SETUP",
    });
  });

  // ============================================================================
  // IntroDrop Live: Public Spotify Playlist Track Extractor (SSRF-Hardened)
  // ============================================================================
  const SPOTIFY_PLAYLIST_ID_REGEX = /^[A-Za-z0-9]{15,30}$/;
  const ALLOWED_SPOTIFY_HOSTS = new Set(["open.spotify.com", "play.spotify.com"]);

  const extractSpotifyPlaylistId = (rawInput: unknown): string | null => {
    const trimmed = String(rawInput || "").trim();
    if (!trimmed || trimmed.length > 400) return null;

    // 1) Bare 22-char Spotify playlist ID
    if (/^[A-Za-z0-9]{22}$/.test(trimmed)) {
      return trimmed;
    }

    // 2) Spotify URI: spotify:playlist:<id> or spotify:user:<user>:playlist:<id>
    const uriMatch = trimmed.match(/^spotify:(?:user:[^:]+:)?playlist:([A-Za-z0-9]{15,30})$/i);
    if (uriMatch && SPOTIFY_PLAYLIST_ID_REGEX.test(uriMatch[1])) {
      return uriMatch[1];
    }

    // 3) Standard HTTPS Spotify URL (strictly allowlisted hostnames)
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:") return null;
      if (!ALLOWED_SPOTIFY_HOSTS.has(parsed.hostname.toLowerCase())) return null;
      const segments = parsed.pathname.split("/").filter(Boolean);
      const playlistIdx = segments.findIndex((seg) => seg.toLowerCase() === "playlist");
      if (playlistIdx !== -1 && segments[playlistIdx + 1]) {
        const candidateId = segments[playlistIdx + 1];
        if (SPOTIFY_PLAYLIST_ID_REGEX.test(candidateId)) {
          return candidateId;
        }
      }
    } catch {
      return null;
    }

    return null;
  };

  app.post("/api/introdrop/import-spotify-playlist", async (req, res) => {
    const rawUrl =
      req.body && typeof req.body === "object"
        ? (req.body as { url?: unknown }).url
        : undefined;
    const playlistId = extractSpotifyPlaylistId(rawUrl);
    if (!playlistId) {
      res.status(400).json({
        ok: false,
        error:
          "Please paste a valid public Spotify playlist link (e.g. https://open.spotify.com/playlist/...).",
      });
      return;
    }

    // Hardcoded HTTPS origin + validated base62 ID eliminates arbitrary outbound URL fetching
    const embedUrl = `https://open.spotify.com/embed/playlist/${playlistId}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);

    try {
      const upstream = await fetch(embedUrl, {
        method: "GET",
        redirect: "error",
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });

      if (!upstream.ok) {
        res.status(upstream.status === 404 ? 404 : 502).json({
          ok: false,
          error:
            "Could not load that Spotify playlist. Make sure it is set to Public (not Private) and try again.",
        });
        return;
      }

      const html = await upstream.text();
      if (html.length > 2_500_000) {
        res.status(502).json({
          ok: false,
          error: "Spotify returned an unexpectedly large response. Try exporting a CSV with Exportify instead.",
        });
        return;
      }

      const nextDataMatch = html.match(
        /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
      );
      if (!nextDataMatch?.[1]) {
        res.status(502).json({
          ok: false,
          error:
            "Spotify did not return playlist tracks for that link. Ensure the playlist is Public or use Exportify CSV.",
        });
        return;
      }

      const parsed = JSON.parse(nextDataMatch[1]) as {
        props?: {
          pageProps?: {
            state?: {
              data?: {
                entity?: {
                  name?: string;
                  subtitle?: string;
                  trackList?: Array<{
                    title?: string;
                    subtitle?: string;
                  }>;
                };
              };
            };
          };
        };
      };

      const entity = parsed?.props?.pageProps?.state?.data?.entity;
      const rawTrackList = Array.isArray(entity?.trackList) ? entity.trackList : [];
      if (rawTrackList.length === 0) {
        res.status(404).json({
          ok: false,
          error:
            "No tracks were found in that playlist. Make sure the playlist is Public and contains songs.",
        });
        return;
      }

      const cleanText = (val: unknown, maxLen: number) =>
        String(val || "")
          .replace(/\u00a0/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, maxLen);

      const playlistName = cleanText(entity?.name || "Spotify Playlist", 80) || "Spotify Playlist";
      const tracks = rawTrackList
        .slice(0, 100)
        .map((item) => {
          const title = cleanText(item?.title, 140);
          const artist = cleanText(item?.subtitle, 140);
          if (!title && !artist) return null;
          return {
            artist,
            title,
            rawInput: artist && title ? `${artist} - ${title}` : title || artist,
          };
        })
        .filter((t): t is { artist: string; title: string; rawInput: string } => t !== null);

      if (tracks.length === 0) {
        res.status(404).json({
          ok: false,
          error: "No playable songs could be parsed from that Spotify playlist.",
        });
        return;
      }

      res.json({
        ok: true,
        playlistId,
        playlistName,
        totalFound: tracks.length,
        tracks,
      });
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === "AbortError";
      res.status(isTimeout ? 504 : 502).json({
        ok: false,
        error: isTimeout
          ? "Spotify took too long to respond. Please try again in a moment."
          : "Could not reach Spotify right now. Ensure the playlist is Public or upload an Exportify CSV.",
      });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  // ============================================================================
  // IntroDrop Live — Permanent Admin-Created Quiz Packs (Hostinger MySQL + JSON fallback)
  // ============================================================================
  const INTRODROP_ADMIN_PACKS_FILE = path.join(DATA_DIR, "introdrop_admin_packs.json");

  const safeStringEqual = (a: string, b: string): boolean => {
    const bufA = Buffer.from(a, "utf8");
    const bufB = Buffer.from(b, "utf8");
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  };

  const verifyIntroDropAdminRequest = (
    req: express.Request,
  ): { ok: true; username: string } | { ok: false } => {
    const rawUser = String(req.headers["x-admin-user"] || "").trim();
    const rawPass = String(req.headers["x-admin-pass"] || "");
    if (!rawUser || !rawPass) return { ok: false };

    const expectedUser = (process.env.ADMIN_USERNAME || "MPAdmin").trim();
    const expectedPass = process.env.ADMIN_PASSWORD || "MPPassword1";

    if (
      rawUser.toLowerCase() === expectedUser.toLowerCase() &&
      safeStringEqual(rawPass, expectedPass)
    ) {
      return { ok: true, username: expectedUser };
    }

    // Also allow the built-in default admin when env vars aren't customized
    if (
      rawUser.toLowerCase() === "mpadmin" &&
      safeStringEqual(rawPass, "MPPassword1")
    ) {
      return { ok: true, username: "MPAdmin" };
    }

    return { ok: false };
  };

  const sanitizeHttpsUrl = (val: unknown, maxLen = 600): string => {
    if (typeof val !== "string") return "";
    const trimmed = val.trim();
    if (!trimmed || trimmed.length > maxLen) return "";
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
      return parsed.toString();
    } catch {
      return "";
    }
  };

  const sanitizeCandidate = (raw: any) => {
    if (!raw || typeof raw !== "object") return null;
    const previewUrl = sanitizeHttpsUrl(raw.previewUrl);
    if (!previewUrl) return null;
    return {
      trackId: Number.isFinite(Number(raw.trackId)) ? Math.floor(Number(raw.trackId)) : 0,
      trackName: String(raw.trackName || "").trim().slice(0, 180),
      artistName: String(raw.artistName || "").trim().slice(0, 180),
      collectionName: String(raw.collectionName || "").trim().slice(0, 180),
      previewUrl,
      artworkUrl100: sanitizeHttpsUrl(raw.artworkUrl100),
      artworkUrl600: sanitizeHttpsUrl(raw.artworkUrl600),
      releaseYear: String(raw.releaseYear || "").trim().slice(0, 10),
      trackTimeMillis: Number.isFinite(Number(raw.trackTimeMillis))
        ? Math.max(0, Math.floor(Number(raw.trackTimeMillis)))
        : undefined,
      confidenceScore: Number.isFinite(Number(raw.confidenceScore))
        ? Math.min(100, Math.max(0, Number(raw.confidenceScore)))
        : 0,
    };
  };

  const VALID_MATCH_STATUSES = new Set([
    "pending",
    "searching",
    "matched",
    "low_confidence",
    "not_found",
  ]);

  const sanitizeIntroDropPack = (raw: any): Record<string, any> | null => {
    if (!raw || typeof raw !== "object") return null;
    const name = String(raw.name || "").trim().slice(0, 140);
    if (!name) return null;

    const rawId = String(raw.id || "")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 88);
    const packId =
      rawId && !rawId.startsWith("starter-") && !rawId.startsWith("temp-")
        ? rawId
        : `admin-pack-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const description = String(raw.description || "").trim().slice(0, 600);
    const coverImage = sanitizeHttpsUrl(raw.coverImage) || undefined;
    const rawTracks = Array.isArray(raw.tracks) ? raw.tracks.slice(0, 200) : [];

    const tracks = rawTracks
      .map((t: any, idx: number) => {
        if (!t || typeof t !== "object") return null;
        const queryTitle = String(t.queryTitle || "").trim().slice(0, 180);
        const queryArtist = String(t.queryArtist || "").trim().slice(0, 180);
        const rawInput = String(
          t.rawInput || (queryArtist && queryTitle ? `${queryArtist} - ${queryTitle}` : queryTitle),
        )
          .trim()
          .slice(0, 260);
        if (!queryTitle && !rawInput) return null;

        const selectedMatch = sanitizeCandidate(t.selectedMatch);
        const alternatives = Array.isArray(t.alternatives)
          ? t.alternatives
              .slice(0, 6)
              .map((alt: any) => sanitizeCandidate(alt))
              .filter(Boolean)
          : [];
        const rawStatus = String(t.status || "pending");
        const status = VALID_MATCH_STATUSES.has(rawStatus)
          ? rawStatus === "searching"
            ? "pending"
            : rawStatus
          : selectedMatch
            ? "matched"
            : "pending";
        const startOffset = Number.isFinite(Number(t.startOffset))
          ? Math.min(25, Math.max(0, Math.round(Number(t.startOffset))))
          : 0;
        const trackId =
          String(t.id || "")
            .trim()
            .replace(/[^a-zA-Z0-9_-]/g, "")
            .slice(0, 64) || `trk-${Date.now()}-${idx}`;

        return {
          id: trackId,
          rawInput,
          queryArtist,
          queryTitle: queryTitle || rawInput,
          status,
          statusNote: t.statusNote ? String(t.statusNote).trim().slice(0, 180) : undefined,
          selectedMatch,
          alternatives,
          startOffset,
        };
      })
      .filter(Boolean);

    const nowIso = new Date().toISOString();
    return {
      id: packId,
      name,
      description,
      ...(coverImage ? { coverImage } : {}),
      createdAt: typeof raw.createdAt === "string" && raw.createdAt ? raw.createdAt.slice(0, 40) : nowIso,
      updatedAt: nowIso,
      isStarter: false,
      isAdminPack: true,
      isTemporary: false,
      tracks,
    };
  };

  const loadDiskIntroDropPacks = (): Record<string, any>[] => {
    try {
      if (fs.existsSync(INTRODROP_ADMIN_PACKS_FILE)) {
        const raw = fs.readFileSync(INTRODROP_ADMIN_PACKS_FILE, "utf8");
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .map((p) => sanitizeIntroDropPack(p))
            .filter((p): p is Record<string, any> => p !== null);
        }
      }
    } catch {
      // ignore disk read errors
    }
    return [];
  };

  const saveDiskIntroDropPacks = (packs: Record<string, any>[]) => {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(
        INTRODROP_ADMIN_PACKS_FILE,
        JSON.stringify(packs, null, 2),
        "utf8",
      );
    } catch {
      // ignore disk write errors on read-only fs
    }
  };

  const ensureIntroDropMysqlPool = async () => {
    let pool = getMysqlPool();
    if (!pool) {
      await initMysqlDatabase();
      pool = getMysqlPool();
    }
    return pool;
  };

  const listAllIntroDropAdminPacks = async (): Promise<Record<string, any>[]> => {
    const pool = await ensureIntroDropMysqlPool();
    if (pool) {
      try {
        const [rows] = (await pool.query(
          "SELECT pack_json FROM introdrop_packs ORDER BY updated_at DESC LIMIT 100",
        )) as any[];
        if (Array.isArray(rows)) {
          const packs = rows
            .map((row: any) => {
              try {
                return sanitizeIntroDropPack(JSON.parse(String(row.pack_json || "{}")));
              } catch {
                return null;
              }
            })
            .filter((p): p is Record<string, any> => p !== null);
          saveDiskIntroDropPacks(packs);
          return packs;
        }
      } catch (err) {
        console.warn("[IntroDrop] MySQL read failed, falling back to local disk:", err);
      }
    }
    return loadDiskIntroDropPacks();
  };

  app.get("/api/introdrop/packs", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    try {
      const packs = await listAllIntroDropAdminPacks();
      res.json({ ok: true, packs });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: "Failed to load IntroDrop packs.",
        packs: [],
      });
    }
  });

  app.post("/api/introdrop/packs", async (req, res) => {
    const auth = verifyIntroDropAdminRequest(req);
    if (!auth.ok) {
      res.status(401).json({
        ok: false,
        error: "Site Admin authentication is required to save permanent quiz packs.",
      });
      return;
    }

    const sanitized = sanitizeIntroDropPack(req.body?.pack ?? req.body);
    if (!sanitized) {
      res.status(400).json({
        ok: false,
        error: "A valid quiz pack name is required.",
      });
      return;
    }

    const packJson = JSON.stringify(sanitized);
    if (packJson.length > 2_000_000) {
      res.status(413).json({
        ok: false,
        error: "Quiz pack payload is too large (max 2MB).",
      });
      return;
    }

    const nowMs = Date.now();
    const pool = await ensureIntroDropMysqlPool();
    if (pool) {
      try {
        await pool.query(
          `INSERT INTO introdrop_packs (pack_id, name, description, pack_json, created_by, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             name = VALUES(name),
             description = VALUES(description),
             pack_json = VALUES(pack_json),
             created_by = VALUES(created_by),
             updated_at = VALUES(updated_at)`,
          [
            sanitized.id,
            sanitized.name,
            sanitized.description || "",
            packJson,
            auth.username,
            nowMs,
          ],
        );
      } catch (err) {
        console.warn("[IntroDrop] MySQL upsert failed, saving to disk fallback:", err);
      }
    }

    const currentDisk = loadDiskIntroDropPacks();
    const updatedDisk = [
      sanitized,
      ...currentDisk.filter((p) => p.id !== sanitized.id),
    ];
    saveDiskIntroDropPacks(updatedDisk);

    const packs = await listAllIntroDropAdminPacks();
    res.json({ ok: true, pack: sanitized, packs });
  });

  app.delete("/api/introdrop/packs/:packId", async (req, res) => {
    const auth = verifyIntroDropAdminRequest(req);
    if (!auth.ok) {
      res.status(401).json({
        ok: false,
        error: "Site Admin authentication is required to delete permanent quiz packs.",
      });
      return;
    }

    const packId = String(req.params.packId || "")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 96);
    if (!packId) {
      res.status(400).json({ ok: false, error: "Invalid pack ID." });
      return;
    }

    const pool = await ensureIntroDropMysqlPool();
    if (pool) {
      try {
        await pool.query("DELETE FROM introdrop_packs WHERE pack_id = ?", [packId]);
      } catch (err) {
        console.warn("[IntroDrop] MySQL delete failed, removing from disk fallback:", err);
      }
    }

    const updatedDisk = loadDiskIntroDropPacks().filter((p) => p.id !== packId);
    saveDiskIntroDropPacks(updatedDisk);

    const packs = await listAllIntroDropAdminPacks();
    res.json({ ok: true, packs });
  });

  // ============================================================================
  // IntroDrop — Server-Side iTunes Search Cache & Audio Preview Proxy
  // Eliminates browser JSONP blocking, Apple rate-limit bursts, and CDN issues on live mobile sites
  // ============================================================================
  const INTRODROP_ITUNES_CACHE_FILE = path.join(DATA_DIR, "introdrop_itunes_cache.json");
  const ITUNES_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
  const ITUNES_MAX_CACHE_ITEMS = 1200;
  const itunesServerCache = new Map<string, { timestamp: number; data: any }>();

  try {
    if (fs.existsSync(INTRODROP_ITUNES_CACHE_FILE)) {
      const raw = JSON.parse(fs.readFileSync(INTRODROP_ITUNES_CACHE_FILE, "utf8"));
      if (raw && typeof raw === "object") {
        const now = Date.now();
        for (const [k, entry] of Object.entries(raw as Record<string, any>)) {
          if (
            entry &&
            typeof entry.timestamp === "number" &&
            now - entry.timestamp < ITUNES_CACHE_TTL_MS &&
            entry.data &&
            Array.isArray(entry.data.results) &&
            entry.data.results.length > 0
          ) {
            itunesServerCache.set(k, { timestamp: entry.timestamp, data: entry.data });
          }
        }
      }
    }
  } catch {
    // ignore corrupt cache file
  }

  let itunesCacheSaveTimer: ReturnType<typeof setTimeout> | null = null;
  const scheduleItunesCacheSave = () => {
    if (itunesCacheSaveTimer) return;
    itunesCacheSaveTimer = setTimeout(() => {
      itunesCacheSaveTimer = null;
      try {
        if (!fs.existsSync(DATA_DIR)) {
          fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        if (itunesServerCache.size > ITUNES_MAX_CACHE_ITEMS) {
          const entries = Array.from(itunesServerCache.entries()).sort(
            (a, b) => a[1].timestamp - b[1].timestamp,
          );
          const toDelete = entries.length - ITUNES_MAX_CACHE_ITEMS;
          for (let i = 0; i < toDelete; i++) {
            itunesServerCache.delete(entries[i][0]);
          }
        }
        const obj: Record<string, any> = {};
        for (const [k, v] of itunesServerCache.entries()) {
          obj[k] = v;
        }
        fs.writeFileSync(INTRODROP_ITUNES_CACHE_FILE, JSON.stringify(obj), "utf8");
      } catch {
        // ignore disk write errors
      }
    }, 1500);
  };

  const VALID_ITUNES_COUNTRIES = new Set(["GB", "US", "CA", "AU", "DE", "FR", "JP", "SE"]);

  app.get("/api/introdrop/itunes-search", async (req, res) => {
    const term = String(req.query.term || "").trim().slice(0, 180);
    if (!term) {
      res.status(400).json({ ok: false, error: "Missing term", resultCount: 0, results: [] });
      return;
    }
    const rawCountry = String(req.query.country || "GB").trim().toUpperCase();
    const country = VALID_ITUNES_COUNTRIES.has(rawCountry) ? rawCountry : "GB";
    const rawLimit = Number(req.query.limit || 8);
    const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(15, Math.floor(rawLimit))) : 8;
    const bypassCache = String(req.query.bypassCache || "") === "1";

    const cacheKey = `${country}:${term.toLowerCase().replace(/\s+/g, " ")}:${limit}`;
    const cached = !bypassCache ? itunesServerCache.get(cacheKey) : undefined;
    if (cached && Date.now() - cached.timestamp < ITUNES_CACHE_TTL_MS) {
      res.setHeader("Cache-Control", "public, max-age=1800");
      res.json({ ok: true, cached: true, ...cached.data });
      return;
    }

    const params = new URLSearchParams({
      term,
      media: "music",
      entity: "song",
      limit: String(limit),
      country,
    });
    const upstreamUrl = `https://itunes.apple.com/search?${params.toString()}`;

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 9000);
      const upstream = await fetch(upstreamUrl, {
        headers: {
          Accept: "application/json, text/javascript, */*; q=0.01",
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        },
        signal: controller.signal,
      }).finally(() => clearTimeout(timeout));

      if (!upstream.ok) {
        res.status(502).json({
          ok: false,
          error: `iTunes API responded with ${upstream.status}`,
          resultCount: 0,
          results: [],
        });
        return;
      }

      const json = (await upstream.json()) as { resultCount?: number; results?: any[] };
      const results = Array.isArray(json?.results) ? json.results : [];
      const payload = {
        resultCount: results.length,
        results,
      };

      // Only cache responses that actually include playable previews
      if (results.some((r) => Boolean(r?.previewUrl))) {
        itunesServerCache.set(cacheKey, { timestamp: Date.now(), data: payload });
        scheduleItunesCacheSave();
      }

      res.setHeader("Cache-Control", "public, max-age=1800");
      res.json({ ok: true, cached: false, ...payload });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: "Failed to reach iTunes Search API",
        resultCount: 0,
        results: [],
      });
    }
  });

  const isAllowedAppleAudioUrl = (rawUrl: string): URL | null => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
      const host = parsed.hostname.toLowerCase();
      if (
        host === "audio-ssl.itunes.apple.com" ||
        host.endsWith(".itunes.apple.com") ||
        host.endsWith(".mzstatic.com")
      ) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  };

  app.get("/api/introdrop/audio-proxy", async (req, res) => {
    const rawUrl = String(req.query.url || "").trim();
    const target = isAllowedAppleAudioUrl(rawUrl);
    if (!target) {
      res.status(400).json({ ok: false, error: "Invalid or disallowed audio preview URL." });
      return;
    }

    try {
      const headers: Record<string, string> = {
        "User-Agent":
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
        Accept: "*/*",
      };
      if (typeof req.headers.range === "string" && req.headers.range.trim()) {
        headers.Range = req.headers.range.trim();
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 14000);
      const upstream = await fetch(target.toString(), {
        headers,
        signal: controller.signal,
      }).finally(() => clearTimeout(timeout));

      if (!upstream.ok && upstream.status !== 206) {
        res.status(upstream.status === 404 ? 404 : 502).end();
        return;
      }

      const contentType = upstream.headers.get("content-type") || "audio/mp4";
      const contentLength = upstream.headers.get("content-length");
      const contentRange = upstream.headers.get("content-range");
      const acceptRanges = upstream.headers.get("accept-ranges") || "bytes";

      res.status(upstream.status);
      res.setHeader("Content-Type", contentType);
      res.setHeader("Accept-Ranges", acceptRanges);
      res.setHeader("Cache-Control", "public, max-age=3600");
      if (contentLength) res.setHeader("Content-Length", contentLength);
      if (contentRange) res.setHeader("Content-Range", contentRange);

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.end(buf);
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ ok: false, error: "Failed to proxy audio preview." });
      }
    }
  });

  setInterval(() => {
    const cutoff = Date.now() - 12 * 60 * 60 * 1000;
    for (const [code, room] of pointlessRooms.entries()) {
      if (room.createdAt < cutoff && room.players.size === 0) {
        pointlessRooms.delete(code);
      }
    }
  }, 30 * 60 * 1000);

  // ============================================================================
  // Socket.IO Handlers (Strictly scoped to each client's individual session & game)
  // ============================================================================
  io.on("connection", (socket) => {
    const handshakeSessionId =
      typeof socket.handshake.query?.sessionId === "string" &&
      socket.handshake.query.sessionId.trim()
        ? socket.handshake.query.sessionId.trim()
        : socket.id;
    let socketGameId = normalizeGameId(socket.handshake.query?.gameId);

    let activeSession = getOrCreateSession(handshakeSessionId, socketGameId);
    clearSessionOrphanTimer(activeSession);
    socket.join(`session:${activeSession.sessionId}`);

    // Send initial status if this specific (session, game) instance is already connected
    if (activeSession.connectedUsername) {
      socket.emit(
        "tiktok-status",
        buildSessionStatusPayload(activeSession, socketGameId || undefined),
      );
    }

    const switchSocketSession = (nextSessionId: unknown, nextGameId?: unknown) => {
      const targetSid =
        typeof nextSessionId === "string" && nextSessionId.trim()
          ? nextSessionId.trim()
          : activeSession.baseSessionId;
      const targetGid =
        nextGameId !== undefined ? normalizeGameId(nextGameId) : socketGameId;
      socketGameId = targetGid;
      const nextSession = getOrCreateSession(targetSid, targetGid);
      clearSessionOrphanTimer(nextSession);
      if (nextSession.sessionId !== activeSession.sessionId) {
        const prevSession = activeSession;
        socket.leave(`session:${prevSession.sessionId}`);
        activeSession = nextSession;
        socket.join(`session:${activeSession.sessionId}`);
        scheduleSessionOrphanCleanup(prevSession);
      } else {
        activeSession = nextSession;
      }
      return activeSession;
    };

    socket.on("join-session", (payload) => {
      let nextSid: unknown = undefined;
      let nextGid: unknown = undefined;
      if (typeof payload === "string" && payload.trim()) {
        nextSid = payload.trim();
      } else if (payload && typeof payload === "object") {
        nextSid = (payload as Record<string, unknown>).sessionId;
        if ("gameId" in payload) {
          nextGid = (payload as Record<string, unknown>).gameId;
        }
      }
      if (nextSid || nextGid !== undefined) {
        const switched = switchSocketSession(nextSid, nextGid);
        socket.emit(
          "tiktok-status",
          buildSessionStatusPayload(switched, socketGameId || undefined),
        );
        if (switched.roomPresence) {
          socket.emit("room-presence", {
            ...switched.roomPresence,
            ...(socketGameId ? { gameId: socketGameId } : {}),
          });
        }
      }
    });

    socket.on("register-streamer", (payload, ack) => {
      const uname =
        payload && typeof payload === "object"
          ? String(payload.username || "")
              .trim()
              .replace(/^@+/, "")
          : "";
      if (payload && typeof payload === "object" && payload.sessionId) {
        switchSocketSession(payload.sessionId, payload.gameId ?? socketGameId);
      }
      if (typeof ack === "function") {
        ack({ ok: true, username: uname });
      }
      socket.emit("streamer-registered", { ok: true, username: uname });
    });

    socket.on("streamer-auth-login", (payload, ack) => {
      const uname =
        payload && typeof payload === "object"
          ? String(payload.username || "")
              .trim()
              .replace(/^@+/, "")
          : "";
      if (typeof ack === "function") {
        ack({ ok: true, username: uname ? `@${uname}` : "@streamer" });
      }
    });

    socket.on("connect-tiktok", async (payload, ack) => {
      let targetUser = "";
      let targetGameId = socketGameId;
      let isTestMode = false;
      let provider = "tikfinity";
      let forceReconnect = false;

      if (typeof payload === "string") {
        targetUser = payload;
      } else if (payload && typeof payload === "object") {
        if (typeof payload.gameId === "string" && payload.gameId.trim()) {
          targetGameId = normalizeGameId(payload.gameId);
        }
        if (typeof payload.sessionId === "string" && payload.sessionId.trim()) {
          switchSocketSession(payload.sessionId, targetGameId);
        } else if (targetGameId !== socketGameId) {
          switchSocketSession(activeSession.baseSessionId, targetGameId);
        }
        if (typeof payload.username === "string") {
          targetUser = payload.username;
        }
        if (payload.isTestMode) {
          isTestMode = true;
        }
        if (typeof payload.provider === "string") {
          provider = payload.provider;
        }
        if (payload.forceReconnect) {
          forceReconnect = true;
        }
      }

      const cleanUser = targetUser.trim().replace(/^@+/, "");
      const result = await connectSessionTikTokStream(
        activeSession,
        cleanUser || activeSession.connectedUsername || "streamer",
        targetGameId || undefined,
        { isTestMode, provider, forceReconnect },
      );

      if (typeof ack === "function") {
        ack(result);
      }
    });

    socket.on("disconnect-tiktok", (payload) => {
      let targetGameId = socketGameId;
      let rawSid = activeSession.baseSessionId;
      if (payload && typeof payload === "object") {
        if (typeof payload.gameId === "string" && payload.gameId.trim()) {
          targetGameId = normalizeGameId(payload.gameId);
        }
        if (typeof payload.sessionId === "string" && payload.sessionId.trim()) {
          rawSid = normalizeSessionKey(payload.sessionId);
          switchSocketSession(payload.sessionId, targetGameId);
        } else if (targetGameId && targetGameId !== socketGameId) {
          switchSocketSession(activeSession.baseSessionId, targetGameId);
        }
      }

      const targets = new Set<any>([activeSession]);
      for (const sess of sessions.values()) {
        if (targetGameId && sess.gameId !== targetGameId) continue;
        if (
          matchesSessionBase(sess, rawSid) ||
          sess.baseSessionId === activeSession.baseSessionId
        ) {
          targets.add(sess);
        }
      }
      for (const sess of targets) {
        disconnectSessionTikTok(sess);
        io.to(`session:${sess.sessionId}`).emit(
          "tiktok-status",
          buildSessionStatusPayload(
            sess,
            targetGameId || sess.gameId || undefined,
          ),
        );
        io.to(`session:${sess.sessionId}`).emit(
          "tiktok-disconnected",
          targetGameId || sess.gameId
            ? { gameId: targetGameId || sess.gameId }
            : undefined,
        );
      }
    });

    socket.on("streamer-auth-logout", (payload) => {
      const rawSid =
        payload && typeof payload === "object" && typeof payload.sessionId === "string"
          ? normalizeSessionKey(payload.sessionId)
          : activeSession.baseSessionId;
      for (const sess of sessions.values()) {
        if (matchesSessionBase(sess, rawSid)) {
          disconnectSessionTikTok(sess);
          io.to(`session:${sess.sessionId}`).emit(
            "tiktok-status",
            buildSessionStatusPayload(sess, sess.gameId || undefined),
          );
          io.to(`session:${sess.sessionId}`).emit(
            "tiktok-disconnected",
            sess.gameId ? { gameId: sess.gameId } : undefined,
          );
        }
      }
    });

    socket.on("tiktok-keepalive", (payload) => {
      activeSession.lastActiveAt = Date.now();
      clearSessionOrphanTimer(activeSession);
      if (
        payload &&
        typeof payload === "object" &&
        typeof payload.username === "string" &&
        payload.username.trim() &&
        !activeSession.connectedUsername &&
        !activeSession.explicitlyDisconnected
      ) {
        const cleanUser = payload.username.trim().replace(/^@+/, "");
        void connectSessionTikTokStream(
          activeSession,
          cleanUser,
          normalizeGameId(payload.gameId) || socketGameId || undefined,
          {
            isTestMode: Boolean(payload.isTestMode),
            provider: payload.provider,
          },
        );
      }
    });

    // Support simulated or client-relayed chat messages into all active listeners
    socket.on("chat-message", (chatPayload) => {
      if (chatPayload && typeof chatPayload === "object") {
        const nestedUser =
          chatPayload.user ||
          chatPayload.userDetails ||
          chatPayload.author ||
          chatPayload.sender ||
          {};
        const nickname = String(
          chatPayload.nickname ||
            chatPayload.displayName ||
            nestedUser.nickname ||
            nestedUser.displayName ||
            chatPayload.uniqueId ||
            chatPayload.username ||
            "Viewer",
        )
          .trim()
          .replace(/^@+/, "");
        const candidateId = String(
          chatPayload.uniqueId ||
            chatPayload.userId ||
            chatPayload.username ||
            nestedUser.uniqueId ||
            nestedUser.username ||
            nestedUser.userId ||
            "",
        )
          .trim()
          .replace(/^@+/, "");
        const uniqueId =
          candidateId && candidateId.toLowerCase() !== "viewer"
            ? candidateId
            : nickname && nickname.toLowerCase() !== "viewer"
              ? nickname
              : "viewer";
        const comment = String(
          chatPayload.comment || chatPayload.text || "",
        ).trim();
        if (!comment) return;
        const profilePictureUrl =
          cleanUrl(
            chatPayload.profilePictureUrl ||
              chatPayload.avatar ||
              nestedUser.profilePictureUrl ||
              nestedUser.avatar ||
              "",
          ) ||
          `https://i.pravatar.cc/150?u=${encodeURIComponent(uniqueId || nickname)}`;
        const payload = {
          id:
            chatPayload.id ||
            `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          userId: uniqueId,
          uniqueId,
          username: uniqueId,
          nickname,
          comment,
          text: comment,
          avatar: profilePictureUrl,
          profilePictureUrl,
          timestamp: chatPayload.timestamp || Date.now(),
        };
        pushAndEmitToSession(activeSession, "chat-message", payload);
      }
    });

    socket.on("like-event", (likePayload) => {
      if (likePayload && typeof likePayload === "object") {
        pushAndEmitToSession(activeSession, "like-event", likePayload);
      }
    });

    socket.on("gift-event", (giftPayload) => {
      if (giftPayload && typeof giftPayload === "object") {
        pushAndEmitToSession(activeSession, "gift-event", giftPayload);
      }
    });

    const syncHostOverlayMembership = (
      gameId: string,
      streamer: string,
      channel: string,
      hostSessionId?: string,
    ) => {
      const trackedRooms =
        (socket.data.overlayHostRooms as Set<string> | undefined) || new Set<string>();
      if (channel) {
        const hostChannelRoom = `overlay-host:${gameId}:ch:${channel}`;
        socket.join(hostChannelRoom);
        trackedRooms.add(hostChannelRoom);
      }
      if (streamer) {
        const hostStreamerRoom = `overlay-host:${gameId}:s:${streamer}`;
        socket.join(hostStreamerRoom);
        trackedRooms.add(hostStreamerRoom);
      }
      if (!channel && !streamer) {
        const hostDefaultRoom = `overlay-host:${gameId}:default`;
        socket.join(hostDefaultRoom);
        trackedRooms.add(hostDefaultRoom);
      }
      socket.data.overlayHostRooms = trackedRooms;
      if (hostSessionId) {
        socket.data.overlayHostSessionId = hostSessionId;
      }
    };

    socket.on("register-overlay-host", (payload) => {
      if (!payload || typeof payload !== "object") return;
      const gameId = String(payload.gameId || "").trim().toLowerCase();
      const streamer = sanitizeOverlayStreamer(payload.streamer);
      const channel = sanitizeOverlayChannel(payload.channel);
      const hostSessionId =
        typeof payload.hostSessionId === "string" ? payload.hostSessionId : undefined;
      if (!gameId) return;
      syncHostOverlayMembership(gameId, streamer, channel, hostSessionId);
    });

    socket.on("overlay-host-leave", (payload) => {
      if (!payload || typeof payload !== "object") return;
      const gameId = String(payload.gameId || "").trim().toLowerCase();
      const streamer = sanitizeOverlayStreamer(payload.streamer);
      const channel = sanitizeOverlayChannel(payload.channel);
      if (!gameId) return;
      if (channel) socket.leave(`overlay-host:${gameId}:ch:${channel}`);
      if (streamer) socket.leave(`overlay-host:${gameId}:s:${streamer}`);
      if (!channel && !streamer) socket.leave(`overlay-host:${gameId}:default`);
    });

    socket.on("disconnecting", () => {
      // Do not wipe overlaySnapshots on transient socket disconnects; HTTP & reconnects rely on it
    });

    socket.on("disconnect", () => {
      // Release orphaned TikTok LIVE upstream subscriptions if no other socket or active poller remains
      scheduleSessionOrphanCleanup(activeSession);

      // Update Pointless Live remote player offline state if connected to a room
      const plCode = socket.data.pointlessRoomCode as string | undefined;
      const plPlayerId = socket.data.pointlessPlayerId as string | undefined;
      if (plCode && plPlayerId && pointlessRooms.has(plCode)) {
        const plRoom = pointlessRooms.get(plCode)!;
        const plPlayer = plRoom.players.get(plPlayerId);
        if (plPlayer && plPlayer.socketId === socket.id) {
          plPlayer.connected = false;
          io.to(plRoom.hostSocketId).emit("pointless:room:players_updated", {
            code: plCode,
            players: serializePointlessRoomPlayers(plRoom),
          });
        }
      }
    });

    // =========================================================================
    // Pointless Live Multiplayer Room Socket.IO Handlers
    // =========================================================================
    socket.on(
      "pointless:room:create",
      (
        payload: { existingCode?: string } | undefined,
        ack?: (res: { ok: boolean; code?: string; players?: Array<{ id: string; name: string; avatarColor: string; connected: boolean }>; error?: string }) => void,
      ) => {
        const requested = payload?.existingCode?.trim().toUpperCase();
        if (requested && pointlessRooms.has(requested)) {
          const existing = pointlessRooms.get(requested)!;
          existing.hostSocketId = socket.id;
          socket.join(`pointless:${requested}`);
          ack?.({ ok: true, code: requested, players: serializePointlessRoomPlayers(existing) });
          return;
        }
        const code = generatePointlessRoomCode();
        const room = {
          code,
          hostSocketId: socket.id,
          createdAt: Date.now(),
          players: new Map<string, { id: string; name: string; avatarColor: string; connected: boolean; socketId: string }>(),
          latestSnapshot: null as unknown,
        };
        pointlessRooms.set(code, room);
        socket.join(`pointless:${code}`);
        ack?.({ ok: true, code, players: [] });
      },
    );

    socket.on(
      "pointless:player:join",
      (
        payload: { code?: string; name?: string; playerId?: string; avatarColor?: string },
        ack?: (res: { ok: boolean; playerId?: string; code?: string; snapshot?: unknown; error?: string }) => void,
      ) => {
        const code = String(payload?.code || "").trim().toUpperCase();
        const rawName = String(payload?.name || "").trim().slice(0, 28);
        if (!code || !pointlessRooms.has(code)) {
          ack?.({ ok: false, error: "Room code not found. Check the 4-letter code on the host screen." });
          return;
        }
        if (!rawName) {
          ack?.({ ok: false, error: "Enter your contestant name to join." });
          return;
        }
        const room = pointlessRooms.get(code)!;
        const playerId =
          payload?.playerId && room.players.has(payload.playerId)
            ? payload.playerId
            : `remote-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const palette = ["#7C3AED", "#D97706", "#059669", "#DB2777", "#9333EA", "#CA8A04"];
        const avatarColor = payload?.avatarColor || palette[room.players.size % palette.length];
        room.players.set(playerId, {
          id: playerId,
          name: rawName,
          avatarColor,
          connected: true,
          socketId: socket.id,
        });
        socket.join(`pointless:${code}`);
        socket.data.pointlessRoomCode = code;
        socket.data.pointlessPlayerId = playerId;
        io.to(room.hostSocketId).emit("pointless:room:players_updated", {
          code,
          players: serializePointlessRoomPlayers(room),
        });
        ack?.({
          ok: true,
          playerId,
          code,
          snapshot: room.latestSnapshot,
        });
      },
    );

    socket.on("pointless:host:sync_state", (payload: { code?: string; snapshot?: unknown }) => {
      const code = String(payload?.code || "").trim().toUpperCase();
      const room = pointlessRooms.get(code);
      if (!room || room.hostSocketId !== socket.id) return;
      room.latestSnapshot = payload.snapshot ?? null;
      socket.to(`pointless:${code}`).emit("pointless:room:state", payload.snapshot);
    });

    socket.on(
      "pointless:player:submit_guess",
      (
        payload: { code?: string; playerId?: string; guess?: string; clueId?: string },
        ack?: (res: { ok: boolean; error?: string }) => void,
      ) => {
        const code = String(payload?.code || "").trim().toUpperCase();
        const room = pointlessRooms.get(code);
        if (!room) {
          ack?.({ ok: false, error: "Room closed." });
          return;
        }
        const playerId = payload?.playerId || (socket.data.pointlessPlayerId as string | undefined);
        const player = playerId ? room.players.get(playerId) : undefined;
        if (!player) {
          ack?.({ ok: false, error: "You are not registered in this room." });
          return;
        }
        const guess = String(payload?.guess || "").trim().slice(0, 80);
        if (!guess) {
          ack?.({ ok: false, error: "Type an answer before submitting." });
          return;
        }
        io.to(room.hostSocketId).emit("pointless:room:player_guess", {
          code,
          playerId: player.id,
          playerName: player.name,
          avatarColor: player.avatarColor,
          guess,
          clueId: payload?.clueId,
        });
        ack?.({ ok: true });
      },
    );

    socket.on(
      "pointless:player:pick_final_category",
      (payload: { code?: string; playerId?: string; questionId?: string }) => {
        const code = String(payload?.code || "").trim().toUpperCase();
        const room = pointlessRooms.get(code);
        if (!room || !payload?.questionId) return;
        io.to(room.hostSocketId).emit("pointless:room:final_category_picked", {
          playerId: payload.playerId || socket.data.pointlessPlayerId,
          questionId: payload.questionId,
        });
      },
    );

    socket.on(
      "pointless:player:submit_final_answers",
      (
        payload: { code?: string; playerId?: string; answers?: [string, string, string] },
        ack?: (res: { ok: boolean }) => void,
      ) => {
        const code = String(payload?.code || "").trim().toUpperCase();
        const room = pointlessRooms.get(code);
        if (!room || !Array.isArray(payload?.answers)) {
          ack?.({ ok: false });
          return;
        }
        const cleaned: [string, string, string] = [
          String(payload.answers[0] || "").trim().slice(0, 80),
          String(payload.answers[1] || "").trim().slice(0, 80),
          String(payload.answers[2] || "").trim().slice(0, 80),
        ];
        io.to(room.hostSocketId).emit("pointless:room:final_answers_submitted", {
          playerId: payload.playerId || socket.data.pointlessPlayerId,
          answers: cleaned,
        });
        ack?.({ ok: true });
      },
    );

    socket.on("pointless:host:kick_player", (payload: { code?: string; playerId?: string }) => {
      const code = String(payload?.code || "").trim().toUpperCase();
      const room = pointlessRooms.get(code);
      if (!room || room.hostSocketId !== socket.id || !payload?.playerId) return;
      const target = room.players.get(payload.playerId);
      if (target) {
        io.to(target.socketId).emit("pointless:room:kicked", { code });
        room.players.delete(payload.playerId);
        io.to(room.hostSocketId).emit("pointless:room:players_updated", {
          code,
          players: serializePointlessRoomPlayers(room),
        });
      }
    });

    socket.on("join-overlay", (payload) => {
      if (!payload || typeof payload !== "object") return;
      const gameId = String(payload.gameId || "").trim().toLowerCase();
      const streamer = sanitizeOverlayStreamer(payload.streamer);
      const channel = sanitizeOverlayChannel(payload.channel);
      if (!gameId) return;

      if (channel) {
        socket.join(`overlay:${gameId}:ch:${channel}`);
      } else if (streamer) {
        socket.join(`overlay:${gameId}:s:${streamer}`);
      } else {
        socket.join(`overlay:${gameId}:default`);
      }

      const snap = getNewestOverlaySnapshot(gameId, streamer, channel);
      if (snap) {
        socket.emit("overlay-state-sync", {
          gameId,
          streamer: snap.streamer,
          channel: snap.channel,
          state: snap.state,
          updatedAt: snap.updatedAt,
          hostSessionId: snap.hostSessionId,
          seq: snap.seq,
          stateHash: snap.stateHash,
          serverVersion: snap.serverVersion,
          bootId: serverBootId,
          ...(snap.allTimeTop ? { allTimeTop: snap.allTimeTop } : {}),
        });
      }

      const activeModal = getNewestOverlayAllTimeModal(gameId, streamer, channel);
      if (activeModal && activeModal.isOpen) {
        socket.emit("overlay-alltime-modal-sync", {
          gameId,
          channel: activeModal.channel,
          streamer: activeModal.streamer,
          isOpen: activeModal.isOpen,
          modalState: activeModal.modalState,
          updatedAt: activeModal.updatedAt,
          serverVersion: activeModal.serverVersion,
          bootId: serverBootId,
        });
      }

      // Immediately ask the paired host for this channel/streamer to push its live round
      const hostTargets: string[] = [];
      if (channel) hostTargets.push(`overlay-host:${gameId}:ch:${channel}`);
      if (streamer) hostTargets.push(`overlay-host:${gameId}:s:${streamer}`);
      if (hostTargets.length === 0) hostTargets.push(`overlay-host:${gameId}:default`);
      io.to(hostTargets).emit("overlay-request-state", { gameId, streamer, channel });
    });

    socket.on("overlay-alltime-modal-update", (payload) => {
      if (!payload || typeof payload !== "object") return;
      const gameId = String(payload.gameId || "").trim().toLowerCase();
      const streamer = sanitizeOverlayStreamer(payload.streamer);
      const channel = sanitizeOverlayChannel(payload.channel);
      if (!gameId) return;
      const isOpen = Boolean(payload.isOpen);
      const modalState =
        payload.modalState && typeof payload.modalState === "object"
          ? (payload.modalState as Record<string, unknown>)
          : {};
      upsertOverlayAllTimeModal({
        gameId,
        streamer,
        channel,
        isOpen,
        modalState,
        senderSocket: socket,
      });
    });

    socket.on("overlay-promo-splash", (payload) => {
      if (!payload || typeof payload !== "object") return;
      const gameId = String(payload.gameId || "").trim().toLowerCase();
      const streamer = sanitizeOverlayStreamer(payload.streamer);
      const channel = sanitizeOverlayChannel(payload.channel);
      if (!gameId) return;
      const durationMs = Math.max(1000, Math.min(10_000, Number(payload.durationMs) || 5000));
      const triggeredAt = Number(payload.triggeredAt) || Date.now();
      const expiresAt = Number(payload.expiresAt) || triggeredAt + durationMs;

      const rooms: string[] = [];
      if (channel) rooms.push(`overlay:${gameId}:ch:${channel}`);
      if (streamer) rooms.push(`overlay:${gameId}:s:${streamer}`);
      rooms.push(`overlay:${gameId}:default`);

      socket.to(rooms).emit("overlay-promo-splash-sync", {
        gameId,
        channel,
        streamer,
        triggeredAt,
        durationMs,
        expiresAt,
      });
    });

    socket.on("overlay-state-update", (payload) => {
      if (!payload || typeof payload !== "object") return;
      const gameId = String(payload.gameId || "").trim().toLowerCase();
      const streamer = sanitizeOverlayStreamer(payload.streamer);
      const channel = sanitizeOverlayChannel(payload.channel);
      if (!gameId || payload.state === undefined) return;

      const hostSessionId =
        typeof payload.hostSessionId === "string" ? payload.hostSessionId : undefined;
      const seq = typeof payload.seq === "number" ? payload.seq : undefined;
      const stateHash =
        typeof payload.stateHash === "string" ? payload.stateHash : undefined;
      const allTimeTop = Array.isArray(payload.allTimeTop)
        ? payload.allTimeTop.slice(0, 8)
        : undefined;

      syncHostOverlayMembership(gameId, streamer, channel, hostSessionId);
      upsertOverlaySnapshot({
        gameId,
        streamer,
        channel,
        state: payload.state,
        hostSessionId,
        seq,
        stateHash,
        allTimeTop,
        senderSocket: socket,
      });
    });
  });

  app.get("/favicon.ico", (_req, res) => {
    const icoPath = path.join(__dirname, "public", "favicon.ico");
    if (fs.existsSync(icoPath)) {
      res.setHeader("Content-Type", "image/x-icon");
      res.setHeader("Cache-Control", "no-cache, must-revalidate");
      res.sendFile(icoPath);
      return;
    }
    const pngPath = path.join(__dirname, "public", "favicon.png");
    res.setHeader("Content-Type", "image/png");
    res.setHeader("Cache-Control", "no-cache, must-revalidate");
    res.sendFile(pngPath);
  });

  const candidateDistDirs = [
    path.join(__dirname, "dist"),
    path.resolve(process.cwd(), "dist"),
  ];
  const distPath =
    candidateDistDirs.find((dir) =>
      fs.existsSync(path.join(dir, "index.html")),
    ) || candidateDistDirs[0];
  const hasBuiltDist = fs.existsSync(path.join(distPath, "index.html"));
  const isDevLifecycle =
    process.env.npm_lifecycle_event === "dev" ||
    (__filename.endsWith(".ts") &&
      process.env.npm_lifecycle_event !== "start" &&
      process.env.NODE_ENV === "development");
  const useProdStatic =
    hasBuiltDist &&
    (__filename.endsWith(".js") ||
      process.env.npm_lifecycle_event === "start" ||
      process.env.NODE_ENV === "production" ||
      !isDevLifecycle);

  let viteReady = useProdStatic;

  app.get("/api/health", async (_req, res) => {
    const dbStatus = await getMysqlStatus(false);
    const poolDiag = tiktokLivePool.getDiagnostics();
    res.json({
      ok: true,
      mode: useProdStatic ? "production" : "development",
      bootId: serverBootId,
      distReady: hasBuiltDist,
      viteReady,
      uptimeSec: Math.round(process.uptime()),
      database: {
        mode: dbStatus.mode,
        configured: dbStatus.configured,
        connected: dbStatus.connected,
      },
      tiktok: {
        signApiKeyConfigured: poolDiag.signApiKeyConfigured,
        activeUpstreamRooms: poolDiag.activeUpstreamRooms,
        directConnectedRooms: poolDiag.directConnectedRooms,
        globalRateLimited: poolDiag.globalRateLimited,
      },
    });
  });

  // ============================================================================
  // Agent-Ready Discovery: MCP Server Card (SEP-1649), Read-Only MCP Endpoint,
  // RFC 8288 Link Headers, Markdown Content Negotiation, and Real HTTP 404s
  // ============================================================================
  function resolveRequestOrigin(req: express.Request): string {
    const rawHost = String(req.get("host") || "").trim();
    if (!rawHost) return SITE_ORIGIN;
    if (rawHost.toLowerCase().includes("missingpiecepuzzles.fun")) {
      return SITE_ORIGIN;
    }
    if (!/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(rawHost)) {
      return SITE_ORIGIN;
    }
    const proto = req.protocol === "https" ? "https" : "http";
    return `${proto}://${rawHost}`;
  }

  function buildDiscoveryLinkHeader(origin: string): string {
    return [
      `<${origin}/llms.txt>; rel="alternate"; type="text/plain"; title="LLM Discovery Guide"`,
      `<${origin}/index.md>; rel="alternate"; type="text/markdown"; title="Markdown Alternate"`,
      `<${origin}/.well-known/mcp/server-card.json>; rel="describedby"; type="application/json"; title="MCP Server Card"`,
    ].join(", ");
  }

  function acceptsMarkdown(req: express.Request): boolean {
    const accept = String(req.headers.accept || "").toLowerCase();
    if (!accept.includes("text/markdown")) return false;
    let mdQ = -1;
    let htmlQ = -1;
    for (const part of accept.split(",")) {
      const segments = part.trim().split(";").map((s) => s.trim());
      const mime = segments[0];
      if (!mime) continue;
      let q = 1;
      for (const param of segments.slice(1)) {
        if (param.startsWith("q=")) {
          const parsed = Number.parseFloat(param.slice(2));
          if (Number.isFinite(parsed)) q = Math.max(0, Math.min(1, parsed));
        }
      }
      if (mime === "text/markdown") mdQ = Math.max(mdQ, q);
      if (mime === "text/html") htmlQ = Math.max(htmlQ, q);
    }
    return mdQ > 0 && mdQ >= htmlQ;
  }

  const MCP_TOOLS = [
    {
      name: "list_games",
      description:
        "List available TikTok LIVE interactive games and free solo word, crossword, and puzzle games on The Missing Piece.",
      inputSchema: {
        type: "object",
        properties: {
          category: {
            type: "string",
            enum: ["all", "interactive", "solo"],
            description: "Optional game category filter.",
          },
        },
        additionalProperties: false,
      },
    },
    {
      name: "get_game_info",
      description:
        "Get detailed metadata, description, supported languages, and canonical URL for a specific game route path.",
      inputSchema: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Route path such as /solo-games/mpcolossal or /interactive-games/crowdle.",
          },
        },
        required: ["path"],
        additionalProperties: false,
      },
    },
    {
      name: "get_site_info",
      description:
        "Get organization, contact email, legal links, and platform overview for The Missing Piece.",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
    },
  ];

  const MCP_RESOURCES = [
    {
      uri: "missingpiece://llms.txt",
      name: "LLM Discovery Guide",
      description: "Markdown overview of The Missing Piece games, languages, and pages.",
      mimeType: "text/markdown",
    },
    {
      uri: "missingpiece://catalog.json",
      name: "Game Catalog",
      description: "Structured JSON directory of all solo and TikTok LIVE interactive games.",
      mimeType: "application/json",
    },
  ];

  app.get("/.well-known/mcp/server-card.json", (req, res) => {
    const origin = resolveRequestOrigin(req);
    const card = {
      $schema: "https://static.modelcontextprotocol.io/schemas/2025-03-26/server-card.json",
      protocolVersion: "2025-03-26",
      name: "the-missing-piece",
      title: SITE_NAME,
      version: "1.0.0",
      description:
        "Read-only Model Context Protocol server for The Missing Piece (missingpiecepuzzles.fun), providing structured discovery for TikTok LIVE interactive chat games, free solo word and crossword puzzles, supported languages, and platform contact details.",
      homepage: `${origin}/`,
      documentation: `${origin}/llms.txt`,
      endpoint: `${origin}/api/mcp`,
      serverInfo: {
        name: "the-missing-piece",
        title: SITE_NAME,
        version: "1.0.0",
      },
      transport: {
        type: "streamable-http",
        endpoint: `${origin}/api/mcp`,
      },
      authentication: {
        required: false,
      },
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
        prompts: { listChanged: false },
      },
      tools: MCP_TOOLS,
      resources: MCP_RESOURCES,
    };
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.status(200).send(JSON.stringify(card, null, 2));
  });

  app.get("/api/mcp", (req, res) => {
    const origin = resolveRequestOrigin(req);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.json({
      protocolVersion: "2025-03-26",
      serverInfo: {
        name: "the-missing-piece",
        title: SITE_NAME,
        version: "1.0.0",
      },
      transport: "streamable-http",
      serverCard: `${origin}/.well-known/mcp/server-card.json`,
      capabilities: {
        tools: { listChanged: false },
        resources: { subscribe: false, listChanged: false },
      },
    });
  });

  app.post("/api/mcp", (req, res) => {
    const origin = resolveRequestOrigin(req);
    const body = req.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      res.status(400).json({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32600, message: "Invalid JSON-RPC request object" },
      });
      return;
    }

    const { jsonrpc, id, method, params } = body as {
      jsonrpc?: unknown;
      id?: string | number | null;
      method?: unknown;
      params?: Record<string, unknown>;
    };
    const safeId =
      typeof id === "string" || typeof id === "number" || id === null ? id : null;

    if (jsonrpc !== "2.0" || typeof method !== "string" || method.length > 100) {
      res.status(400).json({
        jsonrpc: "2.0",
        id: safeId,
        error: { code: -32600, message: "Invalid JSON-RPC 2.0 envelope" },
      });
      return;
    }

    if (method === "notifications/initialized") {
      res.status(202).end();
      return;
    }

    if (method === "ping") {
      res.json({ jsonrpc: "2.0", id: safeId, result: {} });
      return;
    }

    if (method === "initialize") {
      res.json({
        jsonrpc: "2.0",
        id: safeId,
        result: {
          protocolVersion: "2025-03-26",
          capabilities: {
            tools: { listChanged: false },
            resources: { subscribe: false, listChanged: false },
          },
          serverInfo: {
            name: "the-missing-piece",
            title: SITE_NAME,
            version: "1.0.0",
          },
        },
      });
      return;
    }

    if (method === "tools/list") {
      res.json({ jsonrpc: "2.0", id: safeId, result: { tools: MCP_TOOLS } });
      return;
    }

    if (method === "tools/call") {
      const toolName = typeof params?.name === "string" ? params.name : "";
      const args =
        params?.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments)
          ? (params.arguments as Record<string, unknown>)
          : {};

      if (toolName === "list_games") {
        const rawCat = typeof args.category === "string" ? args.category : "all";
        const category =
          rawCat === "interactive" || rawCat === "solo" ? rawCat : "all";
        const games = getCatalogGames(category, origin);
        res.json({
          jsonrpc: "2.0",
          id: safeId,
          result: {
            content: [{ type: "text", text: JSON.stringify({ category, count: games.length, games }, null, 2) }],
          },
        });
        return;
      }

      if (toolName === "get_game_info") {
        const rawPath = typeof args.path === "string" ? args.path.trim().slice(0, 120) : "";
        if (!rawPath || !rawPath.startsWith("/") || !isKnownSiteRoute(rawPath)) {
          res.json({
            jsonrpc: "2.0",
            id: safeId,
            result: {
              isError: true,
              content: [{ type: "text", text: "Game route not found. Use list_games to discover valid paths." }],
            },
          });
          return;
        }
        const meta = resolveSeoForPath(rawPath, origin);
        res.json({
          jsonrpc: "2.0",
          id: safeId,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    path: meta.canonicalPath,
                    url: `${origin}${meta.canonicalPath}`,
                    title: meta.title,
                    heading: meta.heading,
                    description: meta.description,
                    summary: meta.summary,
                    genre: meta.gameGenre || null,
                    languages: meta.inLanguages || ["en"],
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
        return;
      }

      if (toolName === "get_site_info") {
        res.json({
          jsonrpc: "2.0",
          id: safeId,
          result: {
            content: [
              {
                type: "text",
                text: JSON.stringify(
                  {
                    name: SITE_NAME,
                    url: `${origin}/`,
                    email: ORGANIZATION_EMAIL,
                    telephone: ORGANIZATION_TELEPHONE,
                    location: ORGANIZATION_LOCATION_LABEL,
                    address: ORGANIZATION_ADDRESS,
                    tiktok: TIKTOK_OFFICIAL_URL,
                    pages: {
                      about: `${origin}/about`,
                      contact: `${origin}/contact`,
                      terms: `${origin}/terms`,
                      soloGames: `${origin}/solo-games`,
                      interactiveGames: `${origin}/interactive-games`,
                      llmsTxt: `${origin}/llms.txt`,
                      mcpServerCard: `${origin}/.well-known/mcp/server-card.json`,
                    },
                  },
                  null,
                  2,
                ),
              },
            ],
          },
        });
        return;
      }

      res.json({
        jsonrpc: "2.0",
        id: safeId,
        error: { code: -32601, message: "Unknown MCP tool" },
      });
      return;
    }

    if (method === "resources/list") {
      res.json({ jsonrpc: "2.0", id: safeId, result: { resources: MCP_RESOURCES } });
      return;
    }

    if (method === "resources/read") {
      const uri = typeof params?.uri === "string" ? params.uri.trim() : "";
      if (uri === "missingpiece://llms.txt") {
        const md = renderMarkdownForPath("/", origin).markdown;
        res.json({
          jsonrpc: "2.0",
          id: safeId,
          result: {
            contents: [{ uri, mimeType: "text/markdown", text: md }],
          },
        });
        return;
      }
      if (uri === "missingpiece://catalog.json") {
        const payload = JSON.stringify(
          {
            site: SITE_NAME,
            origin,
            interactive: getCatalogGames("interactive", origin),
            solo: getCatalogGames("solo", origin),
          },
          null,
          2,
        );
        res.json({
          jsonrpc: "2.0",
          id: safeId,
          result: {
            contents: [{ uri, mimeType: "application/json", text: payload }],
          },
        });
        return;
      }
      res.json({
        jsonrpc: "2.0",
        id: safeId,
        error: { code: -32602, message: "Unknown resource URI" },
      });
      return;
    }

    res.json({
      jsonrpc: "2.0",
      id: safeId,
      error: { code: -32601, message: "Method not found" },
    });
  });

  // Never return index.html for unknown /api/* routes (both dev and prod)
  app.use("/api", (_req, res) => {
    res.status(404).json({ ok: false, error: "API endpoint not found" });
  });

  // Serve explicit Markdown alternates (/index.md, /about.md, /contact.md, /terms.md, etc.)
  // and negotiate Accept: text/markdown on document routes before static/Vite catch-all.
  const STATIC_FILE_EXT_RE =
    /\.(?:js|mjs|cjs|ts|tsx|jsx|css|map|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|mp4|webm|ogv|mp3|wav|ogg|json|xml|txt|zip|pdf|wasm|webmanifest)$/i;

  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }
    const normalized = normalizePathname(req.path);
    if (
      normalized.startsWith("/api/") ||
      normalized === "/api" ||
      normalized.startsWith("/socket.io") ||
      normalized.startsWith("/.well-known/") ||
      normalized.startsWith("/@") ||
      normalized.startsWith("/src/") ||
      normalized.startsWith("/node_modules/")
    ) {
      next();
      return;
    }

    const isExplicitMarkdown = normalized.endsWith(".md");
    const wantsMarkdown =
      isExplicitMarkdown ||
      (!STATIC_FILE_EXT_RE.test(normalized) && acceptsMarkdown(req));

    if (!wantsMarkdown) {
      next();
      return;
    }

    const origin = resolveRequestOrigin(req);
    const { status, markdown } = renderMarkdownForPath(normalized, origin);
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("Vary", "Accept");
    res.setHeader("Link", buildDiscoveryLinkHeader(origin));
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
    res.status(status).send(markdown);
  });

  const injectSeoIntoHtml = (template: string, rawPath: string, origin: string): string => {
    const headBlock = `<!-- SEO_HEAD_START -->\n    ${renderSeoHeadHtml(rawPath, origin)}\n    <!-- SEO_HEAD_END -->`;
    const noscriptBlock = `<!-- SEO_NOSCRIPT_START -->\n        ${renderSeoNoscriptHtml(rawPath, origin)}\n        <!-- SEO_NOSCRIPT_END -->`;
    return template
      .replace(/<!--\s*SEO_HEAD_START\s*-->[\s\S]*?<!--\s*SEO_HEAD_END\s*-->/, () => headBlock)
      .replace(
        /<!--\s*SEO_NOSCRIPT_START\s*-->[\s\S]*?<!--\s*SEO_NOSCRIPT_END\s*-->/,
        () => noscriptBlock,
      );
  };

  if (!useProdStatic) {
    const viteReadyPromise = import("vite")
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            hmr: false,
            ws: false,
            watch:
              process.env.DISABLE_HMR === "true"
                ? null
                : {
                    ignored: [
                      "**/dist/**",
                      "**/.relay_data/**",
                      "**/data/**",
                      "**/config/**",
                      "**/public/the-missing-piece-hostinger.zip",
                    ],
                  },
          },
          appType: "custom",
        }),
      )
      .then((vite) => {
        viteReady = true;
        return vite;
      });

    viteReadyPromise.catch((err) => {
      console.error("[Server] Failed to initialize Vite dev middleware:", err);
    });

    app.use((req, res, next) => {
      viteReadyPromise
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });

    app.use(async (req, res, next) => {
      if (
        (req.method !== "GET" && req.method !== "HEAD") ||
        req.path.startsWith("/socket.io") ||
        req.path.startsWith("/api/")
      ) {
        next();
        return;
      }
      const origin = resolveRequestOrigin(req);
      const isKnown = isKnownSiteRoute(req.path);
      const statusCode = isKnown ? 200 : 404;

      // Return plain 404 for missing static asset files (e.g., /missing.png)
      if (!isKnown && STATIC_FILE_EXT_RE.test(req.path)) {
        res.status(404).type("text/plain; charset=utf-8").send("Not Found");
        return;
      }

      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
      res.setHeader("Vary", "Accept");
      res.setHeader("Link", buildDiscoveryLinkHeader(origin));

      try {
        const vite = await viteReadyPromise;
        const rawTemplate = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");
        const seoTemplate = injectSeoIntoHtml(rawTemplate, req.path, origin);
        const transformed = await vite.transformIndexHtml(req.originalUrl, seoTemplate);
        res.status(statusCode).type("text/html; charset=utf-8").send(transformed);
      } catch (err) {
        next(err);
      }
    });
  } else {
    let cachedIndexHtml: string | null = null;
    const readBuiltIndexHtml = () => {
      if (cachedIndexHtml) return cachedIndexHtml;
      cachedIndexHtml = fs.readFileSync(path.join(distPath, "index.html"), "utf8");
      return cachedIndexHtml;
    };

    app.use(
      express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".html") || filePath.includes("index-latest.")) {
            res.setHeader(
              "Cache-Control",
              "no-store, no-cache, must-revalidate, max-age=0",
            );
          } else if (
            filePath.includes(`${path.sep}assets${path.sep}`) ||
            /\.(webp|png|jpg|jpeg|svg|woff2?|mp4|webm|ico)$/i.test(filePath)
          ) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      }),
    );

    app.use((req, res, next) => {
      if (req.path.startsWith("/socket.io") || req.path.startsWith("/api/")) {
        next();
        return;
      }
      const origin = resolveRequestOrigin(req);
      const isKnown = isKnownSiteRoute(req.path);
      const statusCode = isKnown ? 200 : 404;

      if (!isKnown && STATIC_FILE_EXT_RE.test(req.path)) {
        res.status(404).type("text/plain; charset=utf-8").send("Not Found");
        return;
      }

      res.setHeader(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, max-age=0",
      );
      res.setHeader("Vary", "Accept");
      res.setHeader("Link", buildDiscoveryLinkHeader(origin));
      try {
        const html = injectSeoIntoHtml(readBuiltIndexHtml(), req.path, origin);
        res.status(statusCode).type("text/html; charset=utf-8").send(html);
      } catch {
        res.status(statusCode).sendFile(path.join(distPath, "index.html"));
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.on("error", (err) => {
    console.error("[Server] HTTP server error:", err);
  });
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(
      `Server running on port ${PORT} (${useProdStatic ? "production-static" : "vite-dev"})`,
    );
    cakeping.startBackgroundServices();
  });

  const shutdown = (signal: string) => {
    console.log(`[Server] Received ${signal}, shutting down cleanly...`);
    tiktokLivePool.disconnectAll();
    popupBridge.disconnect();
    void cakeping.stopBackgroundServices();
    void ttlu.stop();
    httpServer.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
}

process.on("unhandledRejection", (reason) => {
  console.error("[Server] Unhandled promise rejection (kept alive):", reason);
});

process.on("uncaughtException", (err: NodeJS.ErrnoException) => {
  console.error("[Server] Uncaught exception:", err);
  if (err && (err.code === "EADDRINUSE" || err.code === "EACCES")) {
    process.exit(1);
  }
});

startServer().catch((err) => {
  console.error("[Server] Fatal startup error:", err);
  process.exit(1);
});
