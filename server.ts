import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);
const DEFAULT_EVENT_ID = (process.env.EVENT_ID || 'EVENT001').trim() || 'EVENT001';

const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'checkin-store.json');

// Session signing key held in memory only (process.env override or random 32-byte key)
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

// In-memory staff session passcode cache keyed by session jti (never persisted in plaintext)
const staffSessionPasscodes = new Map<string, { passcode: string; exp: number }>();

const VALID_TOKEN_RE = /^[A-Za-z0-9_-]{4,128}$/;
const ALLOWED_SCRIPT_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
]);

interface GuestRecord {
  event_id: string;
  guestName: string;
  token: string;
  category: string;
  quota: number;
  status: 'BELUM_HADIR' | 'HADIR';
  checkedInAt: string;
  note: string;
}

interface CheckinStoreData {
  staffAuth?: {
    saltHex: string;
    hashHex: string;
  };
  guests: GuestRecord[];
}

interface StaffRequest extends Request {
  staffJti?: string;
}

const DEFAULT_SEED_GUESTS: GuestRecord[] = [
  {
    event_id: DEFAULT_EVENT_ID,
    guestName: 'Hadi',
    token: 'VWS-HADI84K2',
    category: 'VIP',
    quota: 2,
    status: 'BELUM_HADIR',
    checkedInAt: '',
    note: '',
  },
  {
    event_id: DEFAULT_EVENT_ID,
    guestName: 'Siti Rahma',
    token: 'VWS-SITI39P7',
    category: 'Keluarga',
    quota: 2,
    status: 'BELUM_HADIR',
    checkedInAt: '',
    note: '',
  },
  {
    event_id: DEFAULT_EVENT_ID,
    guestName: 'Dewi Lestari',
    token: 'VWS-DEWI51R8',
    category: 'Teman Kuliah',
    quota: 1,
    status: 'BELUM_HADIR',
    checkedInAt: '',
    note: '',
  },
];

function ensureStore(): CheckinStoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: CheckinStoreData = {
      guests: DEFAULT_SEED_GUESTS,
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as CheckinStoreData;
    if (!Array.isArray(parsed.guests)) {
      parsed.guests = [...DEFAULT_SEED_GUESTS];
    }
    return parsed;
  } catch {
    return { guests: [...DEFAULT_SEED_GUESTS] };
  }
}

function saveStore(data: CheckinStoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function normalizeName(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function sanitizePlainText(input: unknown, maxLen = 120): string {
  return String(input || '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function formatWibNow(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  return `${formatter.format(new Date()).replace(', ', ' ')} WIB`;
}

function hashPasscode(passcode: string, saltHex?: string): { saltHex: string; hashHex: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { saltHex: salt, hashHex: derived };
}

function verifyPasscodeTimingSafe(input: string, envPasscode: string): boolean {
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(envPasscode, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function signStaffSessionToken(passcodeForSession: string): string {
  const exp = Date.now() + 8 * 60 * 60 * 1000;
  const jti = crypto.randomBytes(16).toString('hex');
  staffSessionPasscodes.set(jti, { passcode: passcodeForSession, exp });

  // Evict expired sessions
  for (const [key, val] of staffSessionPasscodes.entries()) {
    if (val.exp <= Date.now()) {
      staffSessionPasscodes.delete(key);
    }
  }

  const payload = JSON.stringify({ role: 'receptionist', exp, jti });
  const encoded = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyStaffSessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      exp?: number;
      role?: string;
      jti?: string;
    };
    if (
      parsed.role === 'receptionist' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now() &&
      typeof parsed.jti === 'string'
    ) {
      return parsed.jti;
    }
    return null;
  } catch {
    return null;
  }
}

function getValidatedAppsScriptUrl(): URL | null {
  const raw = (process.env.GOOGLE_APPS_SCRIPT_URL || '').trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' || !ALLOWED_SCRIPT_HOSTS.has(parsed.hostname)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function callAppsScript(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  const targetUrl = getValidatedAppsScriptUrl();
  if (!targetUrl) {
    throw new Error('Google Apps Script URL tidak valid atau belum dikonfigurasi.');
  }
  const secret = (process.env.APPS_SCRIPT_SECRET || '').trim();
  const response = await fetch(targetUrl.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'follow',
    body: JSON.stringify({
      ...payload,
      ...(secret ? { secret } : {}),
    }),
  });
  if (!response.ok) {
    throw new Error(`Google Apps Script merespons status ${response.status}.`);
  }
  return (await response.json()) as Record<string, unknown>;
}

/**
 * Normalize flexible responses returned by pre-designed Google Apps Script Web Apps
 * (supporting both { ok, valid, guest } and { status/success, data, nama/nama_tamu, ... }).
 */
function normalizeAppsScriptResponse(
  raw: Record<string, unknown>,
  fallbackToken: string,
  fallbackEventId: string
) {
  const nested =
    (raw.guest as Record<string, unknown> | undefined) ||
    (raw.data as Record<string, unknown> | undefined) ||
    raw;

  const isSuccess =
    raw.ok === true ||
    raw.success === true ||
    raw.valid === true ||
    String(raw.status || '').toLowerCase() === 'success' ||
    String(raw.status || '').toLowerCase() === 'ok';

  const guestName = String(
    nested.guestName ||
      nested.nama_tamu ||
      nested.nama ||
      nested.name ||
      nested.guest_name ||
      ''
  ).trim();

  const statusText = String(
    nested.status_kehadiran ||
      nested.attendance_status ||
      nested.status ||
      raw.status_kehadiran ||
      ''
  )
    .trim()
    .toUpperCase();

  const checkedInAt = String(
    nested.checkedInAt ||
      nested.checked_in_at ||
      nested.waktu_checkin ||
      nested.checkin_time ||
      raw.checkedInAt ||
      raw.waktu_checkin ||
      ''
  ).trim();

  const alreadyCheckedIn =
    raw.alreadyCheckedIn === true ||
    raw.already_checked_in === true ||
    nested.alreadyCheckedIn === true ||
    nested.checked_in === true ||
    statusText === 'HADIR' ||
    statusText === 'CHECKED_IN' ||
    Boolean(checkedInAt);

  const errorMessage = String(raw.error || raw.message || '').trim();

  const guest: GuestRecord | undefined = guestName
    ? {
        event_id: String(nested.event_id || fallbackEventId),
        guestName,
        token: String(nested.token || fallbackToken),
        category: String(nested.category || nested.kategori || 'Tamu Undangan'),
        quota: Number(nested.quota || nested.kuota || nested.kuota_tamu || 1) || 1,
        status: alreadyCheckedIn ? 'HADIR' : 'BELUM_HADIR',
        checkedInAt,
        note: String(nested.note || nested.keterangan || ''),
      }
    : undefined;

  return {
    ok: isSuccess,
    valid: Boolean(isSuccess || raw.valid === true || guest),
    alreadyCheckedIn,
    checkedInAt,
    guest,
    error: !isSuccess ? errorMessage || 'Validasi token gagal.' : undefined,
  };
}

function generateCryptoToken(): string {
  const randomPart = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `VWS-${randomPart}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const requireStaffAuth = (req: StaffRequest, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      res.status(401).json({ ok: false, error: 'Autentikasi petugas diperlukan.' });
      return;
    }
    const bearerToken = authHeader.slice(7).trim();
    const jti = verifyStaffSessionToken(bearerToken);
    if (!jti) {
      res.status(401).json({ ok: false, error: 'Sesi petugas tidak valid atau sudah berakhir.' });
      return;
    }
    req.staffJti = jti;
    next();
  };

  // Read-only public check for guest invitation header badge (never leaks full guest database)
  app.get('/api/invitation/guest', async (req: Request, res: Response) => {
    const to = sanitizePlainText(req.query.to, 120);
    const token = String(req.query.token || '').trim();
    const eventId =
      sanitizePlainText(req.query.event_id || DEFAULT_EVENT_ID, 64) || DEFAULT_EVENT_ID;

    if (!token || !VALID_TOKEN_RE.test(token)) {
      res.json({
        ok: true,
        hasToken: false,
        isTokenVerified: false,
        alreadyCheckedIn: false,
        checkedInAt: '',
      });
      return;
    }

    const scriptUrl = getValidatedAppsScriptUrl();
    if (scriptUrl) {
      try {
        const raw = await callAppsScript({
          action: 'lookupGuest',
          token,
          event_id: eventId,
        });
        const norm = normalizeAppsScriptResponse(raw, token, eventId);
        const nameMatches =
          norm.guest && to
            ? normalizeName(norm.guest.guestName) === normalizeName(to)
            : Boolean(norm.guest);
        res.json({
          ok: true,
          hasToken: true,
          isTokenVerified: Boolean(norm.valid && nameMatches),
          alreadyCheckedIn: Boolean(norm.valid && nameMatches && norm.alreadyCheckedIn),
          checkedInAt: norm.valid && nameMatches ? norm.checkedInAt : '',
        });
        return;
      } catch {
        res.json({
          ok: true,
          hasToken: true,
          isTokenVerified: false,
          alreadyCheckedIn: false,
          checkedInAt: '',
        });
        return;
      }
    }

    const store = ensureStore();
    const matched = store.guests.find(
      (g) => g.token === token && (!g.event_id || g.event_id === eventId)
    );
    const nameMatches = matched
      ? !to || normalizeName(matched.guestName) === normalizeName(to)
      : false;

    res.json({
      ok: true,
      hasToken: true,
      isTokenVerified: Boolean(matched && nameMatches),
      alreadyCheckedIn: Boolean(matched && nameMatches && matched.status === 'HADIR'),
      checkedInAt: matched && nameMatches ? matched.checkedInAt : '',
    });
  });

  // Check staff auth configuration status
  app.get('/api/checkin/auth-status', (_req: Request, res: Response) => {
    const envPasscode = (process.env.CHECKIN_STAFF_PASSCODE || '').trim();
    const scriptConnected = Boolean(getValidatedAppsScriptUrl());
    const store = ensureStore();
    res.json({
      ok: true,
      envConfigured: envPasscode.length > 0,
      claimed: Boolean(store.staffAuth?.hashHex) || scriptConnected,
      appsScriptConnected: scriptConnected,
      defaultEventId: DEFAULT_EVENT_ID,
    });
  });

  // One-time first-run passcode setup when CHECKIN_STAFF_PASSCODE is not set & no Apps Script URL yet
  app.post('/api/checkin/auth/setup', (req: Request, res: Response) => {
    const envPasscode = (process.env.CHECKIN_STAFF_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      res.status(409).json({
        ok: false,
        error: 'Passcode petugas sudah dikonfigurasi melalui environment server.',
      });
      return;
    }

    const store = ensureStore();
    if (store.staffAuth?.hashHex) {
      res.status(409).json({
        ok: false,
        error: 'Passcode petugas sudah pernah dibuat. Silakan login.',
      });
      return;
    }

    const passcode = String(req.body?.passcode || '').trim();
    if (passcode.length < 4 || passcode.length > 64) {
      res.status(400).json({
        ok: false,
        error: 'Passcode harus terdiri dari 4–64 karakter.',
      });
      return;
    }

    store.staffAuth = hashPasscode(passcode);
    saveStore(store);

    res.json({
      ok: true,
      accessToken: signStaffSessionToken(passcode),
    });
  });

  // Receptionist login endpoint
  app.post('/api/checkin/auth/login', (req: Request, res: Response) => {
    const passcode = String(req.body?.passcode || '').trim();
    if (!passcode) {
      res.status(400).json({ ok: false, error: 'Masukkan passcode petugas.' });
      return;
    }

    const envPasscode = (process.env.CHECKIN_STAFF_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      if (!verifyPasscodeTimingSafe(passcode, envPasscode)) {
        res.status(401).json({ ok: false, error: 'Passcode petugas salah.' });
        return;
      }
      res.json({ ok: true, accessToken: signStaffSessionToken(passcode) });
      return;
    }

    // When connected to user's pre-designed Google Apps Script without Node env passcode,
    // accept staff passcode into in-memory session so action:"checkIn" forwards it to Apps Script
    if (getValidatedAppsScriptUrl()) {
      res.json({ ok: true, accessToken: signStaffSessionToken(passcode) });
      return;
    }

    const store = ensureStore();
    if (!store.staffAuth?.saltHex || !store.staffAuth?.hashHex) {
      res.status(412).json({
        ok: false,
        needsSetup: true,
        error: 'Passcode petugas belum dibuat. Silakan buat passcode terlebih dahulu.',
      });
      return;
    }

    const candidate = hashPasscode(passcode, store.staffAuth.saltHex);
    const a = Buffer.from(candidate.hashHex, 'hex');
    const b = Buffer.from(store.staffAuth.hashHex, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ ok: false, error: 'Passcode petugas salah.' });
      return;
    }

    res.json({ ok: true, accessToken: signStaffSessionToken(passcode) });
  });

  // Protected: List guests (Google Sheets or local store)
  app.get('/api/checkin/guests', requireStaffAuth, async (req: StaffRequest, res: Response) => {
    const originHint = `${req.protocol}://${req.get('host') || 'localhost:3000'}`;
    const eventId =
      sanitizePlainText(req.query.event_id || DEFAULT_EVENT_ID, 64) || DEFAULT_EVENT_ID;
    const scriptUrl = getValidatedAppsScriptUrl();

    if (scriptUrl) {
      try {
        const result = await callAppsScript({
          action: 'list',
          event_id: eventId,
        });
        res.json({
          ok: true,
          source: 'google_sheets',
          guests: Array.isArray(result.guests) ? result.guests : [],
        });
        return;
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal membaca Google Sheets.',
        });
        return;
      }
    }

    const store = ensureStore();
    res.json({
      ok: true,
      source: 'local_sheet_mirror',
      guests: store.guests.map((g) => ({
        ...g,
        invitationUrl: `${originHint}/?to=${encodeURIComponent(g.guestName)}&token=${encodeURIComponent(g.token)}`,
      })),
    });
  });

  // Protected: Create guest with cryptographic unique token
  app.post('/api/checkin/guests', requireStaffAuth, async (req: StaffRequest, res: Response) => {
    const guestName = sanitizePlainText(req.body?.guestName, 100);
    const category = sanitizePlainText(req.body?.category || 'Tamu Undangan', 50) || 'Tamu Undangan';
    const quota = Math.min(20, Math.max(1, Number(req.body?.quota || 1) || 1));
    const eventId =
      sanitizePlainText(req.body?.event_id || DEFAULT_EVENT_ID, 64) || DEFAULT_EVENT_ID;
    const baseUrl = sanitizePlainText(req.body?.baseUrl, 240);

    if (!guestName) {
      res.status(400).json({ ok: false, error: 'Nama tamu wajib diisi.' });
      return;
    }

    const token = generateCryptoToken();
    const scriptUrl = getValidatedAppsScriptUrl();
    if (scriptUrl) {
      try {
        const result = await callAppsScript({
          action: 'create',
          event_id: eventId,
          guestName,
          category,
          quota,
          token,
          baseUrl,
        });
        res.json(result);
        return;
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal menyimpan tamu ke Google Sheets.',
        });
        return;
      }
    }

    const store = ensureStore();
    const safeOrigin =
      baseUrl && (baseUrl.startsWith('http://') || baseUrl.startsWith('https://'))
        ? baseUrl.replace(/\/+$/, '')
        : `${req.protocol}://${req.get('host') || 'localhost:3000'}`;

    const newGuest: GuestRecord = {
      event_id: eventId,
      guestName,
      token,
      category,
      quota,
      status: 'BELUM_HADIR',
      checkedInAt: '',
      note: '',
    };
    store.guests.unshift(newGuest);
    saveStore(store);

    res.json({
      ok: true,
      guest: {
        ...newGuest,
        invitationUrl: `${safeOrigin}/?to=${encodeURIComponent(guestName)}&token=${encodeURIComponent(token)}`,
      },
    });
  });

  // Protected: Lookup guest by QR token (matches { action: "lookupGuest", secret, token, event_id })
  app.post('/api/checkin/validate', requireStaffAuth, async (req: StaffRequest, res: Response) => {
    const to = sanitizePlainText(req.body?.to, 120);
    const token = String(req.body?.token || '').trim();
    const eventId =
      sanitizePlainText(req.body?.event_id || DEFAULT_EVENT_ID, 64) || DEFAULT_EVENT_ID;

    if (!token || !VALID_TOKEN_RE.test(token)) {
      res.status(400).json({
        ok: false,
        valid: false,
        reason: 'MISSING_OR_INVALID_TOKEN',
        error: 'Token undangan unik wajib disertakan dan tidak boleh diubah.',
      });
      return;
    }

    const scriptUrl = getValidatedAppsScriptUrl();
    if (scriptUrl) {
      try {
        const raw = await callAppsScript({
          action: 'lookupGuest',
          token,
          event_id: eventId,
        });
        const norm = normalizeAppsScriptResponse(raw, token, eventId);
        if (!norm.ok || !norm.guest) {
          res.status(404).json({
            ok: false,
            valid: false,
            alreadyCheckedIn: norm.alreadyCheckedIn,
            error: norm.error || 'Token undangan tidak ditemukan di Google Sheets.',
          });
          return;
        }
        if (to && normalizeName(norm.guest.guestName) !== normalizeName(to)) {
          res.status(403).json({
            ok: false,
            valid: false,
            reason: 'NAME_MISMATCH',
            error: `Parameter tamu "${to}" tidak sesuai dengan pemilik token resmi (${norm.guest.guestName}).`,
          });
          return;
        }
        res.json({
          ok: true,
          valid: true,
          alreadyCheckedIn: norm.alreadyCheckedIn,
          guest: norm.guest,
        });
        return;
      } catch (err) {
        res.status(502).json({
          ok: false,
          valid: false,
          error: err instanceof Error ? err.message : 'Gagal menghubungi Google Apps Script.',
        });
        return;
      }
    }

    const store = ensureStore();
    const found = store.guests.find(
      (g) => g.token === token && (!g.event_id || g.event_id === eventId)
    );
    if (!found) {
      res.status(404).json({
        ok: false,
        valid: false,
        reason: 'INVALID_TOKEN',
        error: 'Token undangan tidak ditemukan di database tamu.',
      });
      return;
    }

    if (to && normalizeName(found.guestName) !== normalizeName(to)) {
      res.status(403).json({
        ok: false,
        valid: false,
        reason: 'NAME_MISMATCH',
        error: `Parameter tamu "${to}" tidak sesuai dengan pemilik token resmi.`,
      });
      return;
    }

    const alreadyCheckedIn = found.status === 'HADIR' || Boolean(found.checkedInAt);
    res.json({
      ok: true,
      valid: true,
      alreadyCheckedIn,
      guest: found,
    });
  });

  // Protected: Confirm one-time check-in (matches { action: "checkIn", secret, passcode, token, event_id })
  app.post('/api/checkin/confirm', requireStaffAuth, async (req: StaffRequest, res: Response) => {
    const to = sanitizePlainText(req.body?.to, 120);
    const token = String(req.body?.token || '').trim();
    const eventId =
      sanitizePlainText(req.body?.event_id || DEFAULT_EVENT_ID, 64) || DEFAULT_EVENT_ID;
    const note = sanitizePlainText(req.body?.note, 180);

    if (!token || !VALID_TOKEN_RE.test(token)) {
      res.status(400).json({
        ok: false,
        valid: false,
        error: 'Token undangan tidak valid.',
      });
      return;
    }

    const sessionPasscode = req.staffJti
      ? staffSessionPasscodes.get(req.staffJti)?.passcode || ''
      : '';
    const effectivePasscode =
      (process.env.CHECKIN_STAFF_PASSCODE || '').trim() ||
      sessionPasscode ||
      String(req.body?.passcode || '').trim();

    const scriptUrl = getValidatedAppsScriptUrl();
    if (scriptUrl) {
      try {
        const raw = await callAppsScript({
          action: 'checkIn',
          passcode: effectivePasscode,
          token,
          event_id: eventId,
        });
        const norm = normalizeAppsScriptResponse(raw, token, eventId);

        if (!norm.ok) {
          const status = norm.alreadyCheckedIn ? 409 : 400;
          res.status(status).json({
            ok: false,
            valid: norm.alreadyCheckedIn,
            alreadyCheckedIn: norm.alreadyCheckedIn,
            error: norm.error || 'Gagal mencatat kehadiran ke Google Sheets.',
            guest: norm.guest,
          });
          return;
        }

        const confirmedAt = norm.checkedInAt || norm.guest?.checkedInAt || formatWibNow();
        res.json({
          ok: true,
          valid: true,
          alreadyCheckedIn: false,
          checkedInAt: confirmedAt,
          guest: norm.guest
            ? { ...norm.guest, status: 'HADIR', checkedInAt: confirmedAt }
            : {
                event_id: eventId,
                guestName: to || 'Tamu Undangan',
                token,
                category: 'Tamu Undangan',
                quota: 1,
                status: 'HADIR',
                checkedInAt: confirmedAt,
                note,
              },
        });
        return;
      } catch (err) {
        res.status(502).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal menyimpan check-in ke Google Sheets.',
        });
        return;
      }
    }

    const store = ensureStore();
    const idx = store.guests.findIndex(
      (g) => g.token === token && (!g.event_id || g.event_id === eventId)
    );
    if (idx === -1) {
      res.status(404).json({
        ok: false,
        valid: false,
        error: 'Token undangan tidak terdaftar.',
      });
      return;
    }

    const guest = store.guests[idx];
    if (to && normalizeName(guest.guestName) !== normalizeName(to)) {
      res.status(403).json({
        ok: false,
        valid: false,
        error: 'Nama tamu tidak sesuai dengan token undangan.',
      });
      return;
    }

    if (guest.status === 'HADIR' || guest.checkedInAt) {
      res.status(409).json({
        ok: false,
        valid: true,
        alreadyCheckedIn: true,
        error: `Token sudah digunakan untuk check-in pada ${guest.checkedInAt}.`,
        guest,
      });
      return;
    }

    const timestamp = formatWibNow();
    guest.status = 'HADIR';
    guest.checkedInAt = timestamp;
    if (note) {
      guest.note = note;
    }
    store.guests[idx] = guest;
    saveStore(store);

    res.json({
      ok: true,
      valid: true,
      alreadyCheckedIn: false,
      checkedInAt: timestamp,
      guest,
    });
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
