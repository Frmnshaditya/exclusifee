import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCanonicalInvitationUrl,
  formatGuestDisplayName,
  parseInvitationParams,
  parseScannedQrPayload,
} from './qrInvitationLogic.ts';

test('parseInvitationParams extracts guest name and token safely', () => {
  const parsed = parseInvitationParams('?to=hadi%20wijaya&token=VWS-HADI-84K2M9');
  assert.equal(parsed.to, 'hadi wijaya');
  assert.equal(parsed.token, 'VWS-HADI-84K2M9');
  assert.equal(parsed.hasPersonalGuest, true);
  assert.equal(parsed.hasToken, true);
  assert.equal(parsed.openCheckin, false);
});

test('parseInvitationParams strips unsafe control chars and rejects invalid tokens', () => {
  const parsed = parseInvitationParams('?to=Hadi<script>&token=bad token!&checkin=1');
  assert.equal(parsed.to, 'Hadiscript');
  assert.equal(parsed.token, '');
  assert.equal(parsed.hasToken, false);
  assert.equal(parsed.openCheckin, true);
});

test('buildCanonicalInvitationUrl builds full personalized URL with token', () => {
  const url = buildCanonicalInvitationUrl(
    'https://vowsss.com',
    '/',
    'Hadi',
    'TOKEN_UNIK'
  );
  assert.equal(url, 'https://vowsss.com/?to=Hadi&token=TOKEN_UNIK');
});

test('parseScannedQrPayload validates personalized check-in QR URLs', () => {
  const ok = parseScannedQrPayload('https://vowsss.com/?to=hadi&token=VWS-HADI-84K2M9&event_id=EVENT001');
  assert.equal(ok.valid, true);
  assert.equal(ok.to, 'hadi');
  assert.equal(ok.token, 'VWS-HADI-84K2M9');
  assert.equal(ok.eventId, 'EVENT001');

  const missingToken = parseScannedQrPayload('https://vowsss.com/?to=hadi');
  assert.equal(missingToken.valid, false);

  const badScheme = parseScannedQrPayload('javascript:alert(1)');
  assert.equal(badScheme.valid, false);
});

test('formatGuestDisplayName capitalizes guest name cleanly', () => {
  assert.equal(formatGuestDisplayName('hadi'), 'Hadi');
  assert.equal(formatGuestDisplayName(''), 'Tamu Undangan');
});
