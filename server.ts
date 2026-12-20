import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ==========================================
// SERVER-SIDE ADMIN ACCESS CONTROL
// Protects sensitive reference & parameter tabs
// ==========================================
const SESSION_SECRET: Buffer = process.env.SESSION_SECRET
  ? crypto.createHash('sha256').update(process.env.SESSION_SECRET).digest()
  : crypto.randomBytes(32);

const CREDENTIALS_FILE = path.resolve(__dirname, '.admin-credentials.json');
const TOKEN_TTL_MS = 4 * 60 * 60 * 1000; // 4 heures
const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_DURATION_MS = 60 * 60 * 1000; // 1 heure

interface StoredAdminCredentials {
  algorithm: 'scrypt';
  salt: string;
  hash: string;
  updatedAt: string;
}

let cachedClaimedCreds: StoredAdminCredentials | null = null;
let credentialEpoch = 1;
let isClaimSetupLocked = false;
const revokedTokens = new Map<string, number>();
const loginLockouts = new Map<string, { failedAttempts: number; lockedUntil: number | null }>();

function loadClaimedCredentials(): StoredAdminCredentials | null {
  if (cachedClaimedCreds) return cachedClaimedCreds;
  try {
    if (fs.existsSync(CREDENTIALS_FILE)) {
      const raw = fs.readFileSync(CREDENTIALS_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        parsed.algorithm === 'scrypt' &&
        typeof parsed.salt === 'string' &&
        typeof parsed.hash === 'string'
      ) {
        cachedClaimedCreds = parsed;
        return cachedClaimedCreds;
      }
    }
  } catch {
    // Ignore read errors and fall back to memory
  }
  return null;
}

function getEnvAdminPassword(): string | null {
  const raw = (process.env.ADMIN_ACCESS_PASSWORD || '').trim();
  if (!raw || raw === 'MY_ADMIN_ACCESS_PASSWORD') return null;
  return raw;
}

function getAuthMode(): 'env' | 'claimed' | 'unconfigured' {
  if (getEnvAdminPassword() !== null) return 'env';
  if (loadClaimedCredentials() !== null) return 'claimed';
  return 'unconfigured';
}

function hashPasswordScrypt(password: string): StoredAdminCredentials {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return {
    algorithm: 'scrypt',
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
}

function verifyScryptPassword(password: string, creds: StoredAdminCredentials): boolean {
  try {
    const derived = crypto.scryptSync(password, creds.salt, 64);
    const stored = Buffer.from(creds.hash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

function verifyEnvPassword(candidate: string, expected: string): boolean {
  const candidateDigest = crypto.createHash('sha256').update(candidate).digest();
  const expectedDigest = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(candidateDigest, expectedDigest);
}

function saveClaimedCredentialsAtomic(creds: StoredAdminCredentials, allowOverwrite = false): boolean {
  try {
    if (!allowOverwrite && fs.existsSync(CREDENTIALS_FILE)) {
      return false;
    }
    const serialized = JSON.stringify(creds, null, 2);
    if (!allowOverwrite) {
      fs.writeFileSync(CREDENTIALS_FILE, serialized, { flag: 'wx', mode: 0o600 });
    } else {
      const tmpFile = `${CREDENTIALS_FILE}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmpFile, serialized, { mode: 0o600 });
      fs.renameSync(tmpFile, CREDENTIALS_FILE);
    }
  } catch (err: any) {
    if (!allowOverwrite && err?.code === 'EEXIST') {
      return false;
    }
    // If filesystem is read-only, still keep in-memory credentials for active runtime
  }
  cachedClaimedCreds = creds;
  return true;
}

function pruneRevokedTokens() {
  const now = Date.now();
  for (const [tok, exp] of revokedTokens.entries()) {
    if (exp <= now) revokedTokens.delete(tok);
  }
}

function issueAdminToken(): { token: string; expiresAt: number } {
  const now = Date.now();
  const expiresAt = now + TOKEN_TTL_MS;
  const payloadObj = {
    role: 'admin',
    epoch: credentialEpoch,
    iat: now,
    exp: expiresAt,
  };
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyAdminToken(token: string | null): { valid: boolean; expiresAt: number | null } {
  if (!token || typeof token !== 'string') return { valid: false, expiresAt: null };
  pruneRevokedTokens();
  if (revokedTokens.has(token)) return { valid: false, expiresAt: null };

  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false, expiresAt: null };
  const [payload, sig] = parts;
  if (!payload || !sig) return { valid: false, expiresAt: null };

  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false, expiresAt: null };
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (
      decoded?.role !== 'admin' ||
      decoded?.epoch !== credentialEpoch ||
      typeof decoded?.exp !== 'number' ||
      Date.now() >= decoded.exp
    ) {
      return { valid: false, expiresAt: null };
    }
    return { valid: true, expiresAt: decoded.exp };
  } catch {
    return { valid: false, expiresAt: null };
  }
}

function extractBearerToken(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

function isSameOriginRequest(req: express.Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const requestHosts = [
      req.headers['x-forwarded-host'],
      req.headers.host,
    ]
      .filter((h): h is string => typeof h === 'string' && h.length > 0)
      .map((h) => h.split(',')[0].trim().toLowerCase());

    if (process.env.APP_URL) {
      try {
        requestHosts.push(new URL(process.env.APP_URL).host.toLowerCase());
      } catch {
        // Ignore invalid APP_URL
      }
    }

    return requestHosts.includes(originHost);
  } catch {
    return false;
  }
}

function getClientIp(req: express.Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function pruneLoginLockouts() {
  const now = Date.now();
  for (const [key, entry] of loginLockouts.entries()) {
    if (entry.lockedUntil !== null && entry.lockedUntil <= now) {
      loginLockouts.delete(key);
    }
  }
}

function formatLockoutDuration(retryAfterSec: number): string {
  const totalSec = Math.max(1, Math.ceil(retryAfterSec));
  if (totalSec >= 3600) {
    const hours = Math.floor(totalSec / 3600);
    const mins = Math.ceil((totalSec % 3600) / 60);
    return mins > 0 ? `${hours} h ${mins} min` : `${hours} heure${hours > 1 ? 's' : ''}`;
  }
  if (totalSec >= 60) {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return secs > 0 ? `${mins} min ${secs} s` : `${mins} min`;
  }
  return `${totalSec} seconde${totalSec > 1 ? 's' : ''}`;
}

function getLoginLockoutStatus(clientKey: string): {
  locked: boolean;
  failedAttempts: number;
  remainingAttempts: number;
  lockedUntil: number | null;
  retryAfterSec: number;
} {
  pruneLoginLockouts();
  const now = Date.now();
  const entry = loginLockouts.get(clientKey);
  if (!entry) {
    return {
      locked: false,
      failedAttempts: 0,
      remainingAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
      lockedUntil: null,
      retryAfterSec: 0,
    };
  }
  if (entry.lockedUntil !== null && entry.lockedUntil > now) {
    return {
      locked: true,
      failedAttempts: entry.failedAttempts,
      remainingAttempts: 0,
      lockedUntil: entry.lockedUntil,
      retryAfterSec: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }
  return {
    locked: false,
    failedAttempts: entry.failedAttempts,
    remainingAttempts: Math.max(0, MAX_FAILED_LOGIN_ATTEMPTS - entry.failedAttempts),
    lockedUntil: null,
    retryAfterSec: 0,
  };
}

function recordFailedLoginAttempt(clientKey: string) {
  pruneLoginLockouts();
  const now = Date.now();
  const current = loginLockouts.get(clientKey);
  const failedAttempts = (current ? current.failedAttempts : 0) + 1;
  const lockedUntil =
    failedAttempts >= MAX_FAILED_LOGIN_ATTEMPTS ? now + LOGIN_LOCKOUT_DURATION_MS : null;
  loginLockouts.set(clientKey, { failedAttempts, lockedUntil });
  return getLoginLockoutStatus(clientKey);
}

function clearLoginLockout(clientKey: string) {
  loginLockouts.delete(clientKey);
}

// ==========================================
// SERVER-SIDE LINKED GOOGLE SHEET CONFIG
// Persists workbook link across PCs/sessions
// ==========================================
const SHEET_CONFIG_FILE = path.resolve(__dirname, '.linked-sheet-config.json');

interface PersistedSheetConfig {
  spreadsheetUrl: string;
  spreadsheetId: string;
  sheetNameCutting: string;
  sheetNameTapring: string;
  sheetNameShrinking?: string;
  sheetNameParams: string;
  sheetNameOperateurs?: string;
  sheetNameTypesCutt?: string;
  webhookUrl?: string;
  isConnected: boolean;
  autoSyncEnabled?: boolean;
  linkedAt?: string;
  lastSyncedAt?: string;
}

let cachedSheetConfig: PersistedSheetConfig | null = null;

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('169.254.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function sanitizeSheetConfigPayload(raw: any): PersistedSheetConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const spreadsheetId = String(raw.spreadsheetId || '').trim().slice(0, 200);
  if (!spreadsheetId) return null;

  let spreadsheetUrl = String(raw.spreadsheetUrl || '').trim().slice(0, 500);
  if (spreadsheetUrl && !isValidHttpUrl(spreadsheetUrl)) {
    spreadsheetUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`;
  }
  if (!spreadsheetUrl) {
    spreadsheetUrl = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`;
  }

  let webhookUrl: string | undefined = undefined;
  if (typeof raw.webhookUrl === 'string' && raw.webhookUrl.trim()) {
    const cleanWh = raw.webhookUrl.trim().slice(0, 500);
    if (!isValidHttpUrl(cleanWh)) {
      return null;
    }
    webhookUrl = cleanWh;
  }

  const cleanName = (val: unknown, fallback: string) =>
    typeof val === 'string' && val.trim() ? val.trim().slice(0, 100) : fallback;

  return {
    spreadsheetUrl,
    spreadsheetId,
    sheetNameCutting: cleanName(raw.sheetNameCutting, 'Production_Cutting'),
    sheetNameTapring: cleanName(raw.sheetNameTapring, 'Production_Tapring'),
    sheetNameShrinking: cleanName(raw.sheetNameShrinking, 'Shrinking'),
    sheetNameParams: cleanName(raw.sheetNameParams, 'Parametres_Production'),
    sheetNameOperateurs: cleanName(raw.sheetNameOperateurs, 'Operateurs'),
    sheetNameTypesCutt: cleanName(raw.sheetNameTypesCutt, 'Types_Coupe'),
    webhookUrl,
    isConnected: true,
    autoSyncEnabled: raw.autoSyncEnabled !== false,
    linkedAt: typeof raw.linkedAt === 'string' ? raw.linkedAt.slice(0, 64) : new Date().toISOString(),
    lastSyncedAt: new Date().toISOString(),
  };
}

function extractSpreadsheetIdFromEnv(raw: string): string {
  const clean = raw.trim().replace(/^["']+|["']+$/g, '');
  if (!clean) return '';
  const match = clean.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return clean;
}

function normalizeWebhookUrlFromEnv(raw: string): string | undefined {
  const clean = raw.trim().replace(/^["']+|["']+$/g, '');
  if (!clean) return undefined;
  if (/^[a-zA-Z0-9_-]{16,180}$/.test(clean)) {
    return `https://script.google.com/macros/s/${clean}/exec`;
  }
  if (isValidHttpUrl(clean)) {
    return clean;
  }
  return undefined;
}

function loadEnvSheetConfig(): Partial<PersistedSheetConfig> | null {
  const rawSheet =
    process.env.GOOGLE_SHEET_ID ||
    process.env.GOOGLE_SHEET_URL ||
    process.env.VITE_GOOGLE_SHEET_ID ||
    '';
  const rawWebhook =
    process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL ||
    process.env.GOOGLE_WEBHOOK_URL ||
    process.env.APPS_SCRIPT_WEBHOOK_URL ||
    '';

  const spreadsheetId = extractSpreadsheetIdFromEnv(rawSheet);
  const webhookUrl = normalizeWebhookUrlFromEnv(rawWebhook);

  if (!spreadsheetId && !webhookUrl) return null;

  const partial: Partial<PersistedSheetConfig> = {};
  if (spreadsheetId) {
    partial.spreadsheetId = spreadsheetId;
    partial.spreadsheetUrl =
      rawSheet.trim().startsWith('http') && isValidHttpUrl(rawSheet.trim())
        ? rawSheet.trim()
        : `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`;
    partial.isConnected = true;
    partial.autoSyncEnabled = true;
  }
  if (webhookUrl) {
    partial.webhookUrl = webhookUrl;
  }
  if (process.env.GOOGLE_SHEET_CUTTING?.trim()) {
    partial.sheetNameCutting = process.env.GOOGLE_SHEET_CUTTING.trim().slice(0, 100);
  }
  if (process.env.GOOGLE_SHEET_TAPRING?.trim()) {
    partial.sheetNameTapring = process.env.GOOGLE_SHEET_TAPRING.trim().slice(0, 100);
  }
  if (process.env.GOOGLE_SHEET_SHRINKING?.trim()) {
    partial.sheetNameShrinking = process.env.GOOGLE_SHEET_SHRINKING.trim().slice(0, 100);
  }
  if (process.env.GOOGLE_SHEET_PARAMS?.trim()) {
    partial.sheetNameParams = process.env.GOOGLE_SHEET_PARAMS.trim().slice(0, 100);
  }
  if (process.env.GOOGLE_SHEET_OPERATEURS?.trim()) {
    partial.sheetNameOperateurs = process.env.GOOGLE_SHEET_OPERATEURS.trim().slice(0, 100);
  }
  if (process.env.GOOGLE_SHEET_TYPES_CUTT?.trim()) {
    partial.sheetNameTypesCutt = process.env.GOOGLE_SHEET_TYPES_CUTT.trim().slice(0, 100);
  }
  return partial;
}

function loadFileOrMemorySheetConfig(): PersistedSheetConfig | null {
  if (cachedSheetConfig) return cachedSheetConfig;
  try {
    if (fs.existsSync(SHEET_CONFIG_FILE)) {
      const raw = fs.readFileSync(SHEET_CONFIG_FILE, 'utf8');
      const parsed = sanitizeSheetConfigPayload(JSON.parse(raw));
      if (parsed) {
        cachedSheetConfig = parsed;
        return cachedSheetConfig;
      }
    }
  } catch {
    // Ignore read errors
  }
  return null;
}

function loadPersistedSheetConfigWithMeta(): {
  config: PersistedSheetConfig | null;
  source: 'env' | 'file' | 'none';
} {
  const fileOrMem = loadFileOrMemorySheetConfig();
  const envCfg = loadEnvSheetConfig();

  if (envCfg && envCfg.spreadsheetId) {
    const merged = sanitizeSheetConfigPayload({
      ...(fileOrMem || {}),
      ...envCfg,
      webhookUrl: envCfg.webhookUrl || fileOrMem?.webhookUrl,
    });
    return { config: merged, source: 'env' };
  }

  if (fileOrMem) {
    if (envCfg?.webhookUrl && !fileOrMem.webhookUrl) {
      return {
        config: { ...fileOrMem, webhookUrl: envCfg.webhookUrl },
        source: 'env',
      };
    }
    return { config: fileOrMem, source: 'file' };
  }

  return { config: null, source: 'none' };
}

function loadPersistedSheetConfig(): PersistedSheetConfig | null {
  return loadPersistedSheetConfigWithMeta().config;
}

function savePersistedSheetConfig(config: PersistedSheetConfig): void {
  cachedSheetConfig = config;
  try {
    fs.writeFileSync(SHEET_CONFIG_FILE, JSON.stringify(config, null, 2), { mode: 0o600 });
  } catch {
    // Ignore if filesystem is read-only; memory cache remains active
  }
}

function clearPersistedSheetConfig(): void {
  cachedSheetConfig = null;
  try {
    if (fs.existsSync(SHEET_CONFIG_FILE)) {
      fs.unlinkSync(SHEET_CONFIG_FILE);
    }
  } catch {
    // Ignore delete errors
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Support JSON and text payloads
  app.use(express.json({ limit: '15mb' }));
  app.use(express.text({ type: 'text/*', limit: '15mb' }));

  // Public CORS only for stateless health & proxy endpoints (never on authenticated /api/admin-auth/*)
  app.use('/api/sheets-proxy', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, User-Agent');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // Strict same-origin guard for authenticated admin endpoints (no wildcard CORS)
  app.use('/api/admin-auth', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    if (!isSameOriginRequest(req)) {
      return res.status(403).json({ success: false, message: 'Origine non autorisée' });
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // Strict same-origin guard for server-persisted sheet config
  app.use('/api/sheet-config', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    if (!isSameOriginRequest(req)) {
      return res.status(403).json({ success: false, message: 'Origine non autorisée' });
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // Health check endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Shared Google Sheet configuration across devices/sessions
  app.get('/api/sheet-config', (_req, res) => {
    const { config, source } = loadPersistedSheetConfigWithMeta();
    res.json({ success: true, config, source });
  });

  app.post('/api/sheet-config', (req, res) => {
    const token = extractBearerToken(req);
    const verification = verifyAdminToken(token);
    if (!verification.valid) {
      return res.status(401).json({
        success: false,
        message: 'Authentification administrateur requise pour enregistrer la liaison Google Sheets.',
      });
    }

    const sanitized = sanitizeSheetConfigPayload(req.body?.config ?? req.body);
    if (!sanitized) {
      return res.status(400).json({
        success: false,
        message: 'Configuration Google Sheets invalide.',
      });
    }

    const existing = loadPersistedSheetConfig();
    const clearWebhook = Boolean(req.body?.clearWebhook);
    if (
      !clearWebhook &&
      !sanitized.webhookUrl &&
      existing?.webhookUrl &&
      existing.spreadsheetId === sanitized.spreadsheetId
    ) {
      sanitized.webhookUrl = existing.webhookUrl;
    }

    savePersistedSheetConfig(sanitized);
    return res.status(200).json({ success: true, config: sanitized });
  });

  app.delete('/api/sheet-config', (req, res) => {
    const token = extractBearerToken(req);
    const verification = verifyAdminToken(token);
    if (!verification.valid) {
      return res.status(401).json({
        success: false,
        message: 'Authentification administrateur requise pour dissocier la feuille.',
      });
    }

    clearPersistedSheetConfig();
    return res.status(200).json({ success: true });
  });

  // Admin auth status (never returns any secrets)
  app.get('/api/admin-auth/status', (req, res) => {
    const mode = getAuthMode();
    const token = extractBearerToken(req);
    const verification = verifyAdminToken(token);
    const lockout = getLoginLockoutStatus(getClientIp(req));
    res.json({
      success: true,
      configured: mode !== 'unconfigured',
      mode,
      authenticated: verification.valid,
      expiresAt: verification.expiresAt,
      locked: lockout.locked,
      lockedUntil: lockout.lockedUntil,
      remainingAttempts: lockout.remainingAttempts,
      retryAfterSec: lockout.retryAfterSec,
    });
  });

  // First-run one-time admin password setup/claim (locked once configured or claimed)
  app.post('/api/admin-auth/setup', (req, res) => {
    if (isClaimSetupLocked || getAuthMode() !== 'unconfigured') {
      return res.status(403).json({
        success: false,
        message: 'Le mot de passe administrateur est déjà configuré.',
      });
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

    if (password.length < 4 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Le mot de passe doit contenir entre 4 et 128 caractères.',
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Les deux mots de passe saisis ne correspondent pas.',
      });
    }

    isClaimSetupLocked = true;
    try {
      if (getAuthMode() !== 'unconfigured') {
        return res.status(403).json({
          success: false,
          message: 'Le mot de passe administrateur est déjà configuré.',
        });
      }
      const creds = hashPasswordScrypt(password);
      const saved = saveClaimedCredentialsAtomic(creds, false);
      if (!saved) {
        return res.status(403).json({
          success: false,
          message: 'Le mot de passe administrateur est déjà configuré.',
        });
      }
      const { token, expiresAt } = issueAdminToken();
      return res.status(200).json({
        success: true,
        mode: 'claimed',
        token,
        expiresAt,
      });
    } finally {
      isClaimSetupLocked = false;
    }
  });

  // Login & issue Bearer token
  app.post('/api/admin-auth/login', (req, res) => {
    const clientIp = getClientIp(req);
    const lockout = getLoginLockoutStatus(clientIp);
    if (lockout.locked) {
      return res.status(429).json({
        success: false,
        locked: true,
        lockedUntil: lockout.lockedUntil,
        remainingAttempts: 0,
        retryAfterSec: lockout.retryAfterSec,
        message: `Accès bloqué pendant ${formatLockoutDuration(lockout.retryAfterSec)} suite à ${MAX_FAILED_LOGIN_ATTEMPTS} tentatives incorrectes.`,
      });
    }

    const mode = getAuthMode();
    if (mode === 'unconfigured') {
      return res.status(400).json({
        success: false,
        needsSetup: true,
        message: "Aucun mot de passe administrateur n'est encore défini.",
      });
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Veuillez saisir un mot de passe valide.',
      });
    }

    let isMatch = false;
    if (mode === 'env') {
      const envPass = getEnvAdminPassword();
      isMatch = envPass !== null && verifyEnvPassword(password, envPass);
    } else {
      const creds = loadClaimedCredentials();
      isMatch = creds !== null && verifyScryptPassword(password, creds);
    }

    if (!isMatch) {
      const updated = recordFailedLoginAttempt(clientIp);
      if (updated.locked) {
        return res.status(429).json({
          success: false,
          locked: true,
          lockedUntil: updated.lockedUntil,
          remainingAttempts: 0,
          retryAfterSec: updated.retryAfterSec,
          message: `Mot de passe incorrect. ${MAX_FAILED_LOGIN_ATTEMPTS} tentatives échouées : accès bloqué pendant 1 heure.`,
        });
      }
      const rem = updated.remainingAttempts;
      return res.status(401).json({
        success: false,
        locked: false,
        lockedUntil: null,
        remainingAttempts: rem,
        message: `Mot de passe incorrect. Il vous reste ${rem} tentative${rem > 1 ? 's' : ''} avant un blocage d'une heure.`,
      });
    }

    clearLoginLockout(clientIp);
    const { token, expiresAt } = issueAdminToken();
    return res.status(200).json({
      success: true,
      mode,
      token,
      expiresAt,
      locked: false,
      lockedUntil: null,
      remainingAttempts: MAX_FAILED_LOGIN_ATTEMPTS,
    });
  });

  // Verify active Bearer token
  app.post('/api/admin-auth/verify', (req, res) => {
    const token = extractBearerToken(req);
    const verification = verifyAdminToken(token);
    if (!verification.valid) {
      return res.status(401).json({
        success: false,
        authenticated: false,
        message: 'Session expirée ou non autorisée.',
      });
    }
    return res.status(200).json({
      success: true,
      authenticated: true,
      expiresAt: verification.expiresAt,
      mode: getAuthMode(),
    });
  });

  // Change claimed admin password (requires valid active session; blocked if env secret overrides)
  app.post('/api/admin-auth/change-password', (req, res) => {
    const token = extractBearerToken(req);
    const verification = verifyAdminToken(token);
    if (!verification.valid) {
      return res.status(401).json({
        success: false,
        message: 'Autorisation requise pour modifier le mot de passe.',
      });
    }

    const changePwdKey = `change-pwd:${getClientIp(req)}`;
    const lockout = getLoginLockoutStatus(changePwdKey);
    if (lockout.locked) {
      return res.status(429).json({
        success: false,
        locked: true,
        lockedUntil: lockout.lockedUntil,
        retryAfterSec: lockout.retryAfterSec,
        message: `Modification bloquée pendant ${formatLockoutDuration(lockout.retryAfterSec)} suite à ${MAX_FAILED_LOGIN_ATTEMPTS} tentatives incorrectes.`,
      });
    }

    if (getEnvAdminPassword() !== null) {
      return res.status(403).json({
        success: false,
        message:
          'Le mot de passe est défini via la variable serveur ADMIN_ACCESS_PASSWORD et ne peut pas être modifié ici.',
      });
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string'
        ? req.body.confirmPassword
        : typeof req.body?.confirmNewPassword === 'string'
        ? req.body.confirmNewPassword
        : '';

    const existing = loadClaimedCredentials();
    if (!existing || !verifyScryptPassword(currentPassword, existing)) {
      const updated = recordFailedLoginAttempt(changePwdKey);
      if (updated.locked) {
        return res.status(429).json({
          success: false,
          locked: true,
          lockedUntil: updated.lockedUntil,
          remainingAttempts: 0,
          retryAfterSec: updated.retryAfterSec,
          message: `Mot de passe actuel incorrect. ${MAX_FAILED_LOGIN_ATTEMPTS} tentatives échouées : modification bloquée pendant 1 heure.`,
        });
      }
      const rem = updated.remainingAttempts;
      return res.status(401).json({
        success: false,
        locked: false,
        remainingAttempts: rem,
        message: `Mot de passe actuel incorrect. Il vous reste ${rem} tentative${rem > 1 ? 's' : ''} avant un blocage d'une heure.`,
      });
    }

    if (newPassword.length < 4 || newPassword.length > 128) {
      return res.status(400).json({
        success: false,
        message: 'Le nouveau mot de passe doit contenir entre 4 et 128 caractères.',
      });
    }

    if (newPassword === currentPassword) {
      return res.status(400).json({
        success: false,
        message: 'Le nouveau mot de passe doit être différent du mot de passe actuel.',
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'La confirmation du nouveau mot de passe ne correspond pas.',
      });
    }

    clearLoginLockout(changePwdKey);
    const updatedCreds = hashPasswordScrypt(newPassword);
    saveClaimedCredentialsAtomic(updatedCreds, true);
    credentialEpoch += 1;
    const issued = issueAdminToken();
    return res.status(200).json({
      success: true,
      token: issued.token,
      expiresAt: issued.expiresAt,
      mode: 'claimed',
      message: 'Mot de passe administrateur mis à jour.',
    });
  });

  // Lock / logout admin session
  app.post('/api/admin-auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      const verification = verifyAdminToken(token);
      if (verification.valid && verification.expiresAt) {
        revokedTokens.set(token, verification.expiresAt);
      }
    }
    return res.status(200).json({ success: true });
  });

  // Helper to detect if a response is an unauthenticated Google login page
  function isGoogleAuthResponse(finalUrl: string, text: string): boolean {
    return (
      finalUrl.includes('accounts.google.com') ||
      finalUrl.includes('ServiceLogin') ||
      text.includes('accounts.google.com/ServiceLogin') ||
      text.includes('Sign in to your Google Account') ||
      text.includes('Sign in - Google Accounts') ||
      text.includes('Sign in with Google') ||
      (text.includes('<!DOCTYPE html>') && text.includes('Google Sheets access to your necessary cookies'))
    );
  }

  // ==========================================
  // GOOGLE SHEETS & APPS SCRIPT PROXY ENDPOINTS
  // Eliminates all browser CORS and iframe sandbox redirect issues
  // ==========================================

  // GET Proxy for GVIZ CSV and Apps Script GET_DATA
  app.get('/api/sheets-proxy', async (req, res) => {
    try {
      const targetUrl = req.query.url as string;
      if (!targetUrl) {
        return res.status(400).json({ success: false, message: 'URL cible manquante' });
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 14000);

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');

      const response = await fetch(targetUrl, {
        method: 'GET',
        cache: 'no-store',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ProductionApp/1.0',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
        },
        redirect: 'follow',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const finalUrl = response.url || '';
      const contentType = response.headers.get('content-type') || '';
      const text = await response.text();

      const isRaw = req.query.raw === 'true';

      // Check if Google returned an unauthenticated login page
      if (isGoogleAuthResponse(finalUrl, text)) {
        return res.status(isRaw ? 403 : 200).json({
          success: false,
          status: 403,
          isAuthError: true,
          code: 'GOOGLE_AUTH_REQUIRED',
          message:
            'Accès Google restreint (403). Le classeur Google Sheets nécessite d’être partagé en public ("Tous les utilisateurs disposant du lien" en Lecteur) ou d’utiliser le script Apps Script (Onglet 2) avec "Qui a accès : Tout le monde" (Anyone).',
          finalUrl,
        });
      }

      // Check if Google returned 404 Not Found
      if (response.status === 404) {
        return res.status(isRaw ? 404 : 200).json({
          success: false,
          status: 404,
          isNotFound: true,
          message:
            "L'adresse Google Sheets ou Apps Script est introuvable (Erreur 404). Vérifiez l'identifiant de la feuille ou l'URL du Webhook se terminant par '/exec'.",
          finalUrl,
        });
      }

      // Return raw text if requested (e.g. for CSV parsing)
      if (isRaw) {
        const trimmed = text.trim();
        // If raw is requested but the response is HTML, it is not a valid CSV
        if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html') || trimmed.startsWith('<HTML')) {
          return res.status(403).json({
            success: false,
            status: 403,
            isAuthError: true,
            code: 'GOOGLE_AUTH_REQUIRED',
            message: 'Le classeur Google Sheets a renvoyé une page HTML au lieu de données CSV. Vérifiez le partage public.',
          });
        }
        if (!response.ok) {
          return res.status(response.status).json({
            success: false,
            status: response.status,
            message: `Réponse du serveur Google : HTTP ${response.status}`,
          });
        }
        res.setHeader('Content-Type', contentType || 'text/plain;charset=utf-8');
        return res.send(text);
      }

      let parsedJson: any = null;
      try {
        parsedJson = JSON.parse(text);
      } catch {
        // text format
      }

      return res.status(200).json({
        success: response.ok,
        status: response.status,
        contentType,
        data: parsedJson !== null ? parsedJson : text,
        isJson: parsedJson !== null,
        message: response.ok ? 'OK' : `Réponse du serveur Google : HTTP ${response.status}`,
      });
    } catch (err: any) {
      console.error('[SheetsProxy GET Error]:', err?.message || err);
      const isRaw = req.query.raw === 'true';
      return res.status(isRaw ? 502 : 200).json({
        success: false,
        message: err?.name === 'AbortError' ? 'Délai d’attente dépassé (timeout 14s)' : (err?.message || 'Erreur lors de la requête relais'),
      });
    }
  });

  // POST Proxy for updating parameters, records, operators, cut types and full workbook
  app.post('/api/sheets-proxy', async (req, res) => {
    try {
      const { url, method = 'POST', headers = {}, body } = req.body || {};
      const cleanUrl = String(url || '').trim().replace(/^["']+|["']+$/g, '');

      if (!cleanUrl || !cleanUrl.startsWith('http')) {
        return res.status(200).json({ success: false, message: 'URL Webhook cible manquante ou invalide' });
      }

      // Check if user accidentally pasted a Google Sheets URL instead of Apps Script Webhook
      if (cleanUrl.includes('docs.google.com/spreadsheets')) {
        return res.status(200).json({
          success: false,
          status: 400,
          code: 'INVALID_WEBHOOK_URL',
          message:
            "Attention : Vous avez saisi le lien de la feuille Google Sheets (docs.google.com) dans le champ Webhook ! Le Webhook Apps Script commence par 'https://script.google.com/macros/s/...' et se termine par '/exec'.",
        });
      }

      // Check if user pasted script editor URL
      if (cleanUrl.includes('script.google.com') && cleanUrl.endsWith('/edit')) {
        return res.status(200).json({
          success: false,
          status: 400,
          code: 'EDITOR_URL_NOT_ALLOWED',
          message:
            "L'URL se termine par '/edit' (page d'édition du code). Veuillez déployer le script (Déployer > Nouveau déploiement > Application Web) et copier l'URL du déploiement se terminant par '/exec'.",
        });
      }

      const fetchHeaders: Record<string, string> = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ProductionApp/1.0',
        ...headers,
      };

      let fetchBody: string | undefined = undefined;
      if (body !== undefined && method !== 'GET') {
        fetchBody = typeof body === 'string' ? body : JSON.stringify(body);
        if (!fetchHeaders['Content-Type']) {
          fetchHeaders['Content-Type'] = 'text/plain;charset=utf-8';
        }
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const response = await fetch(cleanUrl, {
        method,
        headers: fetchHeaders,
        body: fetchBody,
        redirect: 'follow',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const finalUrl = response.url || '';
      const contentType = response.headers.get('content-type') || '';
      const text = await response.text();

      // Check if Google returned an unauthenticated login page
      if (isGoogleAuthResponse(finalUrl, text)) {
        return res.status(200).json({
          success: false,
          status: 403,
          isAuthError: true,
          code: 'GOOGLE_AUTH_REQUIRED',
          message:
            'Google Apps Script requiert une connexion (Erreur 403). Dans Google Sheets > Extensions > Apps Script > Déployer > Gérer les déploiements, modifiez et réglez impérativement "Qui a accès" sur "Tout le monde" (Anyone).',
          finalUrl,
        });
      }

      // Check if Google returned 404 Not Found (e.g. invalid deployment ID or truncated URL)
      if (response.status === 404) {
        return res.status(200).json({
          success: false,
          status: 404,
          isNotFound: true,
          message:
            "L'URL Webhook Google Apps Script est introuvable sur les serveurs Google (Erreur 404). Vérifiez que vous avez copié l'URL complète du déploiement se terminant par '/exec' (Google Sheets > Extensions > Apps Script > Déployer > Gérer les déploiements) sans caractère manquant.",
          finalUrl,
          data: text,
        });
      }

      let parsedJson: any = null;
      try {
        parsedJson = JSON.parse(text);
      } catch {
        // text format
      }

      const isOk = response.ok && (!parsedJson || parsedJson.status !== 'error');
      const customMessage =
        parsedJson && parsedJson.message
          ? parsedJson.message
          : !response.ok
          ? `Erreur renvoyée par Google (HTTP ${response.status})`
          : 'OK';

      return res.status(200).json({
        success: isOk,
        status: response.status,
        contentType,
        data: parsedJson !== null ? parsedJson : text,
        isJson: parsedJson !== null,
        message: customMessage,
      });
    } catch (err: any) {
      console.error('[SheetsProxy POST Error]:', err?.message || err);
      return res.status(200).json({
        success: false,
        message: err?.name === 'AbortError' ? 'Délai d’attente dépassé (timeout 15s)' : (err?.message || 'Erreur lors de la transmission via proxy'),
      });
    }
  });

  // Catch-all 404 for API routes so they NEVER fall through to Vite SPA index.html
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ success: false, message: 'Route API introuvable' });
  });

  // In development, hook Vite middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve built static assets
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = parseInt(process.env.PORT || '3000', 10);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Production App Server] running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
