interface PagesEnv {
  GOOGLE_APPS_SCRIPT_URL?: string;
  APPS_SCRIPT_SECRET?: string;
  CHECKIN_STAFF_PASSCODE?: string;
  SESSION_SECRET?: string;
  EVENT_ID?: string;
  APP_URL?: string;
}

interface PagesContext {
  request: Request;
  env: PagesEnv;
}

interface GuestRecord {
  event_id: string;
  guestName: string;
  token: string;
  category: string;
  quota: number;
  status: 'BELUM_HADIR' | 'HADIR';
  checkedInAt: string;
  note: string;
  invitationUrl?: string;
  syncedToSheet?: boolean;
}

const VALID_TOKEN_RE = /^[A-Za-z0-9_-]{4,128}$/;
const ALLOWED_SCRIPT_HOSTS = new Set([
  'script.google.com',
  'script.googleusercontent.com',
]);

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function sanitizePlainText(input: unknown, maxLen = 120): string {
  return String(input || '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function normalizeName(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str: string): Uint8Array | null {
  try {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function randomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateCryptoToken(): string {
  return `VWS-${randomHex(4).toUpperCase()}`;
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

function getValidatedAppsScriptUrl(env: PagesEnv): URL | null {
  const raw = String(env.GOOGLE_APPS_SCRIPT_URL || '').trim();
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

function getSigningMaterial(env: PagesEnv): string | null {
  const explicit = String(env.SESSION_SECRET || '').trim();
  if (explicit.length >= 16) return explicit;
  const fallback =
    String(env.CHECKIN_STAFF_PASSCODE || '').trim() ||
    String(env.APPS_SCRIPT_SECRET || '').trim() ||
    String(env.GOOGLE_APPS_SCRIPT_URL || '').trim();
  return fallback ? `vowsss-edge-v1:${fallback}` : null;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(secret));
  return crypto.subtle.importKey(
    'raw',
    digest,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function timingSafeCompare(aText: string, bText: string): Promise<boolean> {
  const ephemeralKeyBytes = new Uint8Array(32);
  crypto.getRandomValues(ephemeralKeyBytes);
  const key = await crypto.subtle.importKey(
    'raw',
    ephemeralKeyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigA = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(aText)));
  const sigB = new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(bText)));
  let diff = sigA.length ^ sigB.length;
  for (let i = 0; i < sigA.length; i++) {
    diff |= sigA[i] ^ sigB[i];
  }
  return diff === 0;
}

async function signStaffSessionToken(env: PagesEnv): Promise<string> {
  const material = getSigningMaterial(env);
  if (!material) {
    throw new Error('Server signing secret belum dikonfigurasi.');
  }
  const key = await importHmacKey(material);
  const exp = Date.now() + 8 * 60 * 60 * 1000;
  const jti = randomHex(16);
  const payload = JSON.stringify({ role: 'receptionist', exp, jti });
  const encoded = base64UrlEncode(encoder.encode(payload));
  const sigBytes = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(encoded))
  );
  return `${encoded}.${base64UrlEncode(sigBytes)}`;
}

async function verifyStaffSessionToken(env: PagesEnv, token: string): Promise<boolean> {
  const material = getSigningMaterial(env);
  if (!material) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encoded, sigB64] = parts;
  const sigBytes = base64UrlDecode(sigB64);
  if (!sigBytes) return false;

  const key = await importHmacKey(material);
  const expectedSigBytes = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, encoder.encode(encoded))
  );
  if (sigBytes.length !== expectedSigBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < sigBytes.length; i++) {
    diff |= sigBytes[i] ^ expectedSigBytes[i];
  }
  if (diff !== 0) return false;

  const payloadBytes = base64UrlDecode(encoded);
  if (!payloadBytes) return false;
  try {
    const parsed = JSON.parse(decoder.decode(payloadBytes)) as {
      exp?: number;
      role?: string;
    };
    return (
      parsed.role === 'receptionist' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

async function requireStaffAuth(request: Request, env: PagesEnv): Promise<Response | null> {
  const authHeader = request.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return json({ ok: false, error: 'Autentikasi petugas diperlukan.' }, 401);
  }
  const token = authHeader.slice(7).trim();
  const valid = await verifyStaffSessionToken(env, token);
  if (!valid) {
    return json({ ok: false, error: 'Sesi petugas tidak valid atau sudah berakhir.' }, 401);
  }
  return null;
}

async function callAppsScript(
  env: PagesEnv,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const targetUrl = getValidatedAppsScriptUrl(env);
  if (!targetUrl) {
    throw new Error('Google Apps Script URL tidak valid atau belum dikonfigurasi.');
  }
  const secret = String(env.APPS_SCRIPT_SECRET || '').trim();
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
  const trimmed = (await response.text()).trim();
  if (trimmed.startsWith('<')) {
    throw new Error(
      'Google Apps Script mengembalikan halaman HTML/login. Pastikan Web App di-deploy dengan akses "Who has access: Anyone" dan New Version.'
    );
  }
  try {
    return JSON.parse(trimmed) as Record<string, unknown>;
  } catch {
    throw new Error('Respons Google Apps Script bukan format JSON yang valid.');
  }
}

function isAppsScriptSuccess(raw: Record<string, unknown>): boolean {
  const statusStr = String(raw.status || '').trim().toLowerCase();
  return (
    raw.ok === true ||
    raw.success === true ||
    statusStr === 'success' ||
    statusStr === 'ok'
  );
}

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

function buildInvitationUrl(originHint: string, guestName: string, token: string): string {
  const base = originHint.replace(/\/+$/, '');
  return `${base}/?to=${encodeURIComponent(guestName)}&token=${encodeURIComponent(token)}`;
}

function isValidHttpOrigin(candidate: string): string | null {
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function resolveActiveOrigin(request: Request, env: PagesEnv, candidateBaseUrl?: unknown): string {
  const fromCandidate = isValidHttpOrigin(String(candidateBaseUrl || '').trim());
  if (fromCandidate) return fromCandidate;

  const fromOriginHeader = isValidHttpOrigin(String(request.headers.get('origin') || '').trim());
  if (fromOriginHeader) return fromOriginHeader;

  const fromReqUrl = isValidHttpOrigin(request.url);
  if (fromReqUrl) return fromReqUrl;

  const envAppUrl = String(env.APP_URL || '').trim();
  if (envAppUrl && envAppUrl !== 'MY_APP_URL') {
    const fromEnv = isValidHttpOrigin(envAppUrl);
    if (fromEnv) return fromEnv;
  }

  return 'https://vowsss.com';
}

function normalizeGuestListItem(
  rawItem: Record<string, unknown>,
  fallbackEventId: string,
  originHint: string
): GuestRecord | null {
  const guestName = sanitizePlainText(
    rawItem.guestName ??
      rawItem.nama_tamu ??
      rawItem.nama ??
      rawItem.name ??
      rawItem.guest_name,
    100
  );
  const token = String(
    rawItem.token ?? rawItem.kode_token ?? rawItem.qr_token ?? ''
  ).trim();
  if (!guestName || !token || !VALID_TOKEN_RE.test(token)) {
    return null;
  }

  const checkedInAt = sanitizePlainText(
    rawItem.checkedInAt ??
      rawItem.checked_in_at ??
      rawItem.waktu_checkin ??
      rawItem.checkin_time ??
      '',
    80
  );
  const rawStatus = String(
    rawItem.status ??
      rawItem.status_kehadiran ??
      rawItem.attendance_status ??
      ''
  )
    .trim()
    .toUpperCase();
  const isCheckedIn =
    rawItem.checked_in === true ||
    rawItem.alreadyCheckedIn === true ||
    rawStatus === 'HADIR' ||
    rawStatus === 'CHECKED_IN' ||
    Boolean(checkedInAt);

  return {
    event_id:
      sanitizePlainText(rawItem.event_id ?? rawItem.eventId ?? fallbackEventId, 64) ||
      fallbackEventId,
    guestName,
    token,
    category:
      sanitizePlainText(rawItem.category ?? rawItem.kategori ?? 'Tamu Undangan', 50) ||
      'Tamu Undangan',
    quota: Math.min(
      20,
      Math.max(1, Number(rawItem.quota ?? rawItem.kuota ?? rawItem.kuota_tamu ?? 1) || 1)
    ),
    status: isCheckedIn ? 'HADIR' : 'BELUM_HADIR',
    checkedInAt,
    note: sanitizePlainText(
      rawItem.note ?? rawItem.keterangan ?? rawItem.keterangan_petugas ?? '',
      180
    ),
    invitationUrl: buildInvitationUrl(originHint, guestName, token),
    syncedToSheet: true,
  };
}

function extractGuestArray(raw: Record<string, unknown>): Record<string, unknown>[] | null {
  const candidates = [raw.guests, raw.data, raw.rows, raw.items];
  for (const cand of candidates) {
    if (Array.isArray(cand)) {
      return cand.filter(
        (item): item is Record<string, unknown> => Boolean(item && typeof item === 'object')
      );
    }
  }
  return null;
}

async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function onRequest(context: PagesContext): Promise<Response> {
  const { request, env } = context;
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '');
  const method = request.method.toUpperCase();
  const defaultEventId = String(env.EVENT_ID || 'EVENT001').trim() || 'EVENT001';

  // 1. Public guest QR badge check
  if (pathname === '/api/invitation/guest' && method === 'GET') {
    const to = sanitizePlainText(url.searchParams.get('to'), 120);
    const token = String(url.searchParams.get('token') || '').trim();
    const eventId =
      sanitizePlainText(url.searchParams.get('event_id') || defaultEventId, 64) ||
      defaultEventId;

    if (!token || !VALID_TOKEN_RE.test(token)) {
      return json({
        ok: true,
        hasToken: false,
        isTokenVerified: false,
        alreadyCheckedIn: false,
        checkedInAt: '',
      });
    }

    const scriptUrl = getValidatedAppsScriptUrl(env);
    if (!scriptUrl) {
      return json({
        ok: true,
        hasToken: true,
        isTokenVerified: false,
        alreadyCheckedIn: false,
        checkedInAt: '',
      });
    }

    try {
      const raw = await callAppsScript(env, {
        action: 'lookupGuest',
        token,
        event_id: eventId,
      });
      const norm = normalizeAppsScriptResponse(raw, token, eventId);
      if (norm.valid && norm.guest) {
        const nameMatches = to
          ? normalizeName(norm.guest.guestName) === normalizeName(to)
          : true;
        return json({
          ok: true,
          hasToken: true,
          isTokenVerified: Boolean(nameMatches),
          alreadyCheckedIn: Boolean(nameMatches && norm.alreadyCheckedIn),
          checkedInAt: nameMatches ? norm.checkedInAt : '',
        });
      }
    } catch {
      // Non-blocking for invitation cover
    }

    return json({
      ok: true,
      hasToken: true,
      isTokenVerified: false,
      alreadyCheckedIn: false,
      checkedInAt: '',
    });
  }

  // 2. Receptionist auth status
  if (pathname === '/api/checkin/auth-status' && method === 'GET') {
    const envPasscode = String(env.CHECKIN_STAFF_PASSCODE || '').trim();
    const scriptConnected = Boolean(getValidatedAppsScriptUrl(env));
    const hasEnvPasscode = envPasscode.length > 0;
    const needsServerConfig = !hasEnvPasscode && !scriptConnected;

    return json({
      ok: true,
      envConfigured: hasEnvPasscode,
      claimed: hasEnvPasscode || scriptConnected,
      appsScriptConnected: scriptConnected,
      needsServerConfig,
      runtime: 'cloudflare',
      defaultEventId,
    });
  }

  // 3. Setup endpoint on stateless Cloudflare Pages
  if (pathname === '/api/checkin/auth/setup' && method === 'POST') {
    const envPasscode = String(env.CHECKIN_STAFF_PASSCODE || '').trim();
    const scriptConnected = Boolean(getValidatedAppsScriptUrl(env));
    if (envPasscode.length > 0 || scriptConnected) {
      return json(
        {
          ok: false,
          error: 'Passcode petugas sudah aktif. Silakan masuk melalui form login.',
        },
        409
      );
    }
    return json(
      {
        ok: false,
        needsServerConfig: true,
        error:
          'Pada deployment Cloudflare Pages, atur Environment Variables CHECKIN_STAFF_PASSCODE dan GOOGLE_APPS_SCRIPT_URL terlebih dahulu di dashboard Cloudflare Pages.',
      },
      503
    );
  }

  // 4. Receptionist login
  if (pathname === '/api/checkin/auth/login' && method === 'POST') {
    const body = await readJsonBody(request);
    const passcode = String(body.passcode || '').trim();
    if (!passcode) {
      return json({ ok: false, error: 'Masukkan passcode petugas.' }, 400);
    }

    const envPasscode = String(env.CHECKIN_STAFF_PASSCODE || '').trim();
    if (envPasscode.length > 0) {
      const ok = await timingSafeCompare(passcode, envPasscode);
      if (!ok) {
        return json({ ok: false, error: 'Passcode petugas salah.' }, 401);
      }
      const accessToken = await signStaffSessionToken(env);
      return json({ ok: true, accessToken });
    }

    if (getValidatedAppsScriptUrl(env)) {
      const accessToken = await signStaffSessionToken(env);
      return json({ ok: true, accessToken });
    }

    return json(
      {
        ok: false,
        needsServerConfig: true,
        error:
          'Environment Variables CHECKIN_STAFF_PASSCODE dan GOOGLE_APPS_SCRIPT_URL belum diatur pada Cloudflare Pages.',
      },
      503
    );
  }

  // 5. Protected: Serve Code.gs hint
  if (pathname === '/api/checkin/apps-script-code' && method === 'GET') {
    const authErr = await requireStaffAuth(request, env);
    if (authErr) return authErr;
    return json(
      {
        ok: false,
        error:
          'Salin isi file google-apps-script/Code.gs langsung dari repositori GitHub Anda ke editor Apps Script.',
      },
      404
    );
  }

  // 6. Protected: List guests
  if (pathname === '/api/checkin/guests' && method === 'GET') {
    const authErr = await requireStaffAuth(request, env);
    if (authErr) return authErr;

    const originHint = resolveActiveOrigin(request, env, url.searchParams.get('base_url'));
    const eventId =
      sanitizePlainText(url.searchParams.get('event_id') || defaultEventId, 64) ||
      defaultEventId;
    const scriptUrl = getValidatedAppsScriptUrl(env);
    if (!scriptUrl) {
      return json({
        ok: true,
        source: 'local_sheet_mirror',
        appsScriptListUnsupported: true,
        appsScriptError: 'GOOGLE_APPS_SCRIPT_URL belum diatur pada Environment Variables Cloudflare Pages.',
        guests: [],
      });
    }

    const envPasscode = String(env.CHECKIN_STAFF_PASSCODE || '').trim();
    let appsScriptError = '';
    try {
      let result = await callAppsScript(env, {
        action: 'list',
        event_id: eventId,
        baseUrl: originHint,
        ...(envPasscode ? { passcode: envPasscode } : {}),
      });
      let rawList = extractGuestArray(result);
      if (!isAppsScriptSuccess(result) && rawList === null) {
        const firstErr = String(result.error || result.message || '').trim();
        result = await callAppsScript(env, {
          action: 'listGuests',
          event_id: eventId,
          baseUrl: originHint,
          ...(envPasscode ? { passcode: envPasscode } : {}),
        });
        rawList = extractGuestArray(result);
        if (!isAppsScriptSuccess(result) && rawList === null) {
          appsScriptError = firstErr || String(result.error || result.message || '').trim();
        }
      }

      if (isAppsScriptSuccess(result) || rawList !== null) {
        const normalized = (rawList || [])
          .map((item) => normalizeGuestListItem(item, eventId, originHint))
          .filter((item): item is GuestRecord => Boolean(item));
        return json({
          ok: true,
          source: 'google_sheets',
          sheetCount: normalized.length,
          guests: normalized,
        });
      }
    } catch (err) {
      appsScriptError =
        err instanceof Error ? err.message : 'Gagal menghubungi Google Apps Script.';
    }

    return json({
      ok: true,
      source: 'local_sheet_mirror',
      appsScriptListUnsupported: true,
      appsScriptError:
        appsScriptError ||
        'Google Apps Script belum mengembalikan daftar tamu (action "list").',
      guests: [],
    });
  }

  // 7. Protected: Create guest
  if (pathname === '/api/checkin/guests' && method === 'POST') {
    const authErr = await requireStaffAuth(request, env);
    if (authErr) return authErr;

    const body = await readJsonBody(request);
    const guestName = sanitizePlainText(body.guestName, 100);
    const category = sanitizePlainText(body.category || 'Tamu Undangan', 50) || 'Tamu Undangan';
    const quota = Math.min(20, Math.max(1, Number(body.quota || 1) || 1));
    const eventId =
      sanitizePlainText(body.event_id || defaultEventId, 64) || defaultEventId;
    const baseUrl = sanitizePlainText(body.baseUrl, 240);
    const rawCustomToken = String(body.customToken || '').trim();

    if (!guestName) {
      return json({ ok: false, error: 'Nama tamu wajib diisi.' }, 400);
    }
    if (rawCustomToken && !VALID_TOKEN_RE.test(rawCustomToken)) {
      return json(
        {
          ok: false,
          error: 'Token kustom hanya boleh berisi huruf, angka, "-" atau "_" (4–128 karakter).',
        },
        400
      );
    }

    const scriptUrl = getValidatedAppsScriptUrl(env);
    if (!scriptUrl) {
      return json(
        {
          ok: false,
          error: 'GOOGLE_APPS_SCRIPT_URL belum diatur pada Environment Variables Cloudflare Pages.',
        },
        503
      );
    }

    const token = rawCustomToken || generateCryptoToken();
    const safeOrigin = resolveActiveOrigin(request, env, baseUrl);
    const invitationUrl = buildInvitationUrl(safeOrigin, guestName, token);
    const envPasscode = String(env.CHECKIN_STAFF_PASSCODE || '').trim();

    try {
      const result = await callAppsScript(env, {
        action: 'create',
        event_id: eventId,
        guestName,
        nama_tamu: guestName,
        category,
        kategori: category,
        quota,
        kuota_tamu: quota,
        token,
        baseUrl: safeOrigin,
        invitationUrl,
        ...(envPasscode ? { passcode: envPasscode } : {}),
      });

      if (isAppsScriptSuccess(result)) {
        const rawCreated =
          (result.guest as Record<string, unknown> | undefined) ||
          (result.data as Record<string, unknown> | undefined);
        const createdGuest: GuestRecord =
          (rawCreated && normalizeGuestListItem(rawCreated, eventId, safeOrigin)) || {
            event_id: eventId,
            guestName,
            token,
            category,
            quota,
            status: 'BELUM_HADIR',
            checkedInAt: '',
            note: '',
            invitationUrl,
            syncedToSheet: true,
          };
        return json({
          ok: true,
          source: 'google_sheets',
          syncedToSheet: true,
          guest: createdGuest,
        });
      }

      return json(
        {
          ok: false,
          error:
            String(result.error || result.message || '').trim() ||
            'Gagal menyimpan tamu ke Google Sheets.',
        },
        400
      );
    } catch (err) {
      return json(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal menghubungi Google Apps Script.',
        },
        502
      );
    }
  }

  // 8. Protected: Sync links
  if (pathname === '/api/checkin/guests/sync' && method === 'POST') {
    const authErr = await requireStaffAuth(request, env);
    if (authErr) return authErr;

    const scriptUrl = getValidatedAppsScriptUrl(env);
    if (!scriptUrl) {
      return json({ ok: false, error: 'Google Apps Script URL belum dikonfigurasi.' }, 400);
    }
    const body = await readJsonBody(request);
    const eventId =
      sanitizePlainText(body.event_id || defaultEventId, 64) || defaultEventId;
    const originHint = resolveActiveOrigin(request, env, body.baseUrl);
    const envPasscode = String(env.CHECKIN_STAFF_PASSCODE || '').trim();

    try {
      const result = await callAppsScript(env, {
        action: 'syncLinks',
        event_id: eventId,
        baseUrl: originHint,
        ...(envPasscode ? { passcode: envPasscode } : {}),
      });
      return json({
        ok: isAppsScriptSuccess(result),
        syncedCount: Number(result.updated || 0),
        failedCount: 0,
      });
    } catch (err) {
      return json(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal menyinkronkan ke Google Sheets.',
        },
        502
      );
    }
  }

  // 9. Protected: Delete guest by token
  if (pathname.startsWith('/api/checkin/guests/') && method === 'DELETE') {
    const authErr = await requireStaffAuth(request, env);
    if (authErr) return authErr;

    const rawToken = decodeURIComponent(pathname.slice('/api/checkin/guests/'.length)).trim();
    const eventId =
      sanitizePlainText(url.searchParams.get('event_id') || defaultEventId, 64) ||
      defaultEventId;

    if (!rawToken || !VALID_TOKEN_RE.test(rawToken)) {
      return json({ ok: false, error: 'Token tidak valid.' }, 400);
    }
    if (getValidatedAppsScriptUrl(env)) {
      try {
        await callAppsScript(env, {
          action: 'delete',
          token: rawToken,
          event_id: eventId,
        });
      } catch {
        // Ignore if Apps Script delete unsupported
      }
    }
    return json({ ok: true, token: rawToken });
  }

  // 10. Protected: Validate QR guest token
  if (pathname === '/api/checkin/validate' && method === 'POST') {
    const authErr = await requireStaffAuth(request, env);
    if (authErr) return authErr;

    const body = await readJsonBody(request);
    const to = sanitizePlainText(body.to, 120);
    const token = String(body.token || '').trim();
    const eventId =
      sanitizePlainText(body.event_id || defaultEventId, 64) || defaultEventId;

    if (!token || !VALID_TOKEN_RE.test(token)) {
      return json(
        {
          ok: false,
          valid: false,
          reason: 'MISSING_OR_INVALID_TOKEN',
          error: 'Token undangan unik wajib disertakan dan tidak boleh diubah.',
        },
        400
      );
    }

    if (!getValidatedAppsScriptUrl(env)) {
      return json(
        {
          ok: false,
          valid: false,
          error: 'GOOGLE_APPS_SCRIPT_URL belum dikonfigurasi pada Cloudflare Pages.',
        },
        503
      );
    }

    try {
      const raw = await callAppsScript(env, {
        action: 'lookupGuest',
        token,
        event_id: eventId,
      });
      const norm = normalizeAppsScriptResponse(raw, token, eventId);
      if (!norm.ok || !norm.guest) {
        return json(
          {
            ok: false,
            valid: false,
            alreadyCheckedIn: norm.alreadyCheckedIn,
            error: norm.error || 'Token undangan tidak ditemukan di Google Sheets.',
          },
          404
        );
      }
      if (to && normalizeName(norm.guest.guestName) !== normalizeName(to)) {
        return json(
          {
            ok: false,
            valid: false,
            reason: 'NAME_MISMATCH',
            error: `Parameter tamu "${to}" tidak sesuai dengan pemilik token resmi (${norm.guest.guestName}).`,
          },
          403
        );
      }
      return json({
        ok: true,
        valid: true,
        alreadyCheckedIn: norm.alreadyCheckedIn,
        guest: norm.guest,
      });
    } catch (err) {
      return json(
        {
          ok: false,
          valid: false,
          error: err instanceof Error ? err.message : 'Gagal menghubungi Google Apps Script.',
        },
        502
      );
    }
  }

  // 11. Protected: Confirm one-time check-in
  if (pathname === '/api/checkin/confirm' && method === 'POST') {
    const authErr = await requireStaffAuth(request, env);
    if (authErr) return authErr;

    const body = await readJsonBody(request);
    const to = sanitizePlainText(body.to, 120);
    const token = String(body.token || '').trim();
    const eventId =
      sanitizePlainText(body.event_id || defaultEventId, 64) || defaultEventId;
    const note = sanitizePlainText(body.note, 180);

    if (!token || !VALID_TOKEN_RE.test(token)) {
      return json({ ok: false, valid: false, error: 'Token undangan tidak valid.' }, 400);
    }

    if (!getValidatedAppsScriptUrl(env)) {
      return json(
        {
          ok: false,
          valid: false,
          error: 'GOOGLE_APPS_SCRIPT_URL belum dikonfigurasi pada Cloudflare Pages.',
        },
        503
      );
    }

    const effectivePasscode =
      String(env.CHECKIN_STAFF_PASSCODE || '').trim() || String(body.passcode || '').trim();

    try {
      const raw = await callAppsScript(env, {
        action: 'checkIn',
        passcode: effectivePasscode,
        token,
        event_id: eventId,
        ...(note ? { note } : {}),
      });
      const norm = normalizeAppsScriptResponse(raw, token, eventId);
      if (!norm.ok) {
        const status = norm.alreadyCheckedIn ? 409 : 400;
        return json(
          {
            ok: false,
            valid: norm.alreadyCheckedIn,
            alreadyCheckedIn: norm.alreadyCheckedIn,
            error: norm.error || 'Gagal mencatat kehadiran ke Google Sheets.',
            guest: norm.guest,
          },
          status
        );
      }

      const confirmedAt = norm.checkedInAt || norm.guest?.checkedInAt || formatWibNow();
      const confirmedGuest: GuestRecord = norm.guest
        ? { ...norm.guest, status: 'HADIR', checkedInAt: confirmedAt, syncedToSheet: true }
        : {
            event_id: eventId,
            guestName: to || 'Tamu Undangan',
            token,
            category: 'Tamu Undangan',
            quota: 1,
            status: 'HADIR',
            checkedInAt: confirmedAt,
            note,
            syncedToSheet: true,
          };
      return json({
        ok: true,
        valid: true,
        alreadyCheckedIn: false,
        checkedInAt: confirmedAt,
        guest: confirmedGuest,
      });
    } catch (err) {
      return json(
        {
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal menyimpan check-in ke Google Sheets.',
        },
        502
      );
    }
  }

  return json({ ok: false, error: 'Endpoint API check-in tidak ditemukan.' }, 404);
}
