import QRCode from 'qrcode';

export interface ParsedInvitationParams {
  to: string;
  token: string;
  eventId: string;
  hasPersonalGuest: boolean;
  hasToken: boolean;
  openCheckin: boolean;
}

export interface ParsedQrScanResult {
  valid: boolean;
  url: string;
  to: string;
  token: string;
  eventId: string;
  error?: string;
}

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F<>]/g;
const VALID_TOKEN_RE = /^[A-Za-z0-9_-]{4,128}$/;

export function sanitizeGuestName(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.replace(CONTROL_CHARS_RE, '').replace(/\s+/g, ' ').trim().slice(0, 120);
}

export function sanitizeToken(raw: string | null | undefined): string {
  if (!raw) return '';
  const cleaned = raw.trim();
  return VALID_TOKEN_RE.test(cleaned) ? cleaned : '';
}

export function parseInvitationParams(search: string, pathname = ''): ParsedInvitationParams {
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const to = sanitizeGuestName(params.get('to'));
  const rawToken = (params.get('token') || '').trim();
  const token = sanitizeToken(rawToken);
  const rawEventId = (params.get('event_id') || params.get('eventId') || '').trim();
  const eventId = VALID_TOKEN_RE.test(rawEventId) ? rawEventId : '';
  const checkinParam = (params.get('checkin') || params.get('mode') || '').trim().toLowerCase();
  const normalizedPath = pathname.replace(/\/+$/, '').toLowerCase();

  return {
    to,
    token,
    eventId,
    hasPersonalGuest: to.length > 0,
    hasToken: token.length > 0,
    openCheckin:
      to.length === 0 &&
      (normalizedPath === '/checkin' ||
        checkinParam === '1' ||
        checkinParam === 'true' ||
        checkinParam === 'checkin'),
  };
}

export function formatGuestDisplayName(rawTo: string): string {
  const cleaned = sanitizeGuestName(rawTo);
  if (!cleaned) return 'Tamu Undangan';
  return cleaned
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function buildCanonicalInvitationUrl(
  origin: string,
  pathname: string,
  to: string,
  token?: string
): string {
  let parsedBase: URL;
  try {
    parsedBase = new URL(origin);
  } catch {
    throw new Error('Origin undangan tidak valid.');
  }

  if (parsedBase.protocol !== 'http:' && parsedBase.protocol !== 'https:') {
    throw new Error('Protokol URL harus http atau https.');
  }

  const safePath = pathname && pathname.startsWith('/') ? pathname : '/';
  const targetUrl = new URL(safePath, parsedBase.origin);

  const cleanTo = sanitizeGuestName(to);
  if (cleanTo) {
    targetUrl.searchParams.set('to', cleanTo);
  }
  const cleanToken = sanitizeToken(token);
  if (cleanToken) {
    targetUrl.searchParams.set('token', cleanToken);
  }

  return targetUrl.toString();
}

export function parseScannedQrPayload(rawText: string): ParsedQrScanResult {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    return { valid: false, url: '', to: '', token: '', eventId: '', error: 'Data QR Code kosong.' };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    return {
      valid: false,
      url: trimmed,
      to: '',
      token: '',
      eventId: '',
      error: 'Format QR Code harus berupa URL undangan yang valid.',
    };
  }

  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return {
      valid: false,
      url: '',
      to: '',
      token: '',
      eventId: '',
      error: 'Protokol QR Code tidak diizinkan.',
    };
  }

  const to = sanitizeGuestName(parsedUrl.searchParams.get('to'));
  const rawToken = (parsedUrl.searchParams.get('token') || '').trim();
  const token = sanitizeToken(rawToken);
  const rawEventId = (parsedUrl.searchParams.get('event_id') || parsedUrl.searchParams.get('eventId') || '').trim();
  const eventId = VALID_TOKEN_RE.test(rawEventId) ? rawEventId : '';

  if (!to) {
    return {
      valid: false,
      url: parsedUrl.toString(),
      to: '',
      token,
      eventId,
      error: 'Parameter nama tamu (?to=...) tidak ditemukan pada QR Code.',
    };
  }

  if (!token) {
    return {
      valid: false,
      url: parsedUrl.toString(),
      to,
      token: '',
      eventId,
      error: 'Token unik undangan (?token=...) wajib ada dan tidak boleh diubah.',
    };
  }

  return {
    valid: true,
    url: parsedUrl.toString(),
    to,
    token,
    eventId,
  };
}

/**
 * Render high-resolution PNG card (1000x1260) suitable for Android/iPhone saving & crisp scanning.
 */
export async function generateHighResQrCardPng(options: {
  invitationUrl: string;
  guestDisplayName: string;
  coupleTitle: string;
  eventDate: string;
}): Promise<string> {
  const width = 1000;
  const height = 1260;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return QRCode.toDataURL(options.invitationUrl, {
      width: 1024,
      margin: 4,
      errorCorrectionLevel: 'H',
      color: { dark: '#000000', light: '#FFFFFF' },
    });
  }

  // Espresso background card
  ctx.fillStyle = '#302218';
  ctx.fillRect(0, 0, width, height);

  // Subtle inner parchment border
  ctx.strokeStyle = 'rgba(245, 235, 216, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  // Title header
  ctx.fillStyle = '#F5EBD8';
  ctx.textAlign = 'center';
  ctx.font = '600 28px Georgia, serif';
  ctx.fillText(options.coupleTitle.toUpperCase(), width / 2, 108);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.fillText('QR Code Kehadiran', width / 2, 174);

  // Guest name highlight
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '24px sans-serif';
  ctx.fillText('Kepada Yth. Tamu Undangan:', width / 2, 232);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText(options.guestDisplayName.slice(0, 36), width / 2, 286);

  // High-contrast white QR quiet-zone box for reliable Android & iOS scanning
  const qrBoxSize = 700;
  const qrBoxX = (width - qrBoxSize) / 2;
  const qrBoxY = 330;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);

  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, options.invitationUrl, {
    width: qrBoxSize - 40,
    margin: 3,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
  ctx.drawImage(qrCanvas, qrBoxX + 20, qrBoxY + 20);

  // Footer instructions
  ctx.fillStyle = '#F5EBD8';
  ctx.font = '26px sans-serif';
  ctx.fillText('Tunjukkan QR Code ini kepada petugas', width / 2, 1096);
  ctx.fillText('saat tiba di lokasi acara', width / 2, 1134);

  ctx.fillStyle = 'rgba(245, 235, 216, 0.7)';
  ctx.font = '22px sans-serif';
  ctx.fillText(options.eventDate, width / 2, 1192);

  return canvas.toDataURL('image/png');
}
