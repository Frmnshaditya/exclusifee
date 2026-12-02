import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCountdown,
  padTwoDigits,
  getInitials,
  validateWishInput,
  validateRsvpInput,
  computeNextGuestCount,
} from './invitationLogic';

test('computeCountdown calculates days, hours, minutes, seconds accurately', () => {
  const target = '2027-01-08T09:00:00+07:00';
  const targetMs = Date.parse(target);
  const nowMs = targetMs - ((2 * 86400 + 5 * 3600 + 12 * 60 + 9) * 1000);
  const result = computeCountdown(target, nowMs);
  assert.deepEqual(result, {
    days: 2,
    hours: 5,
    minutes: 12,
    seconds: 9,
    isPast: false,
  });
});

test('computeCountdown returns zeros and isPast true when target has passed', () => {
  const target = '2026-01-01T00:00:00Z';
  const nowMs = Date.parse('2026-02-01T00:00:00Z');
  assert.deepEqual(computeCountdown(target, nowMs), {
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isPast: true,
  });
});

test('padTwoDigits pads single digits with leading zero', () => {
  assert.equal(padTwoDigits(4), '04');
  assert.equal(padTwoDigits(19), '19');
  assert.equal(padTwoDigits(-2), '00');
});

test('getInitials handles single and multi-word names', () => {
  assert.equal(getInitials('Dee'), 'DE');
  assert.equal(getInitials('Our Wedding Link'), 'OW');
  assert.equal(getInitials('  adinda mawaria  '), 'AM');
});

test('validateWishInput rejects empty fields and accepts complete input', () => {
  assert.equal(validateWishInput({ name: '', address: 'Bogor', message: 'Congrats' }).valid, false);
  assert.equal(validateWishInput({ name: 'Dee', address: '', message: 'Congrats' }).valid, false);
  assert.equal(validateWishInput({ name: 'Dee', address: 'Bogor', message: '' }).valid, false);
  assert.equal(validateWishInput({ name: 'Dee', address: 'Bogor', message: 'Happy wedding!' }).valid, true);
});

test('validateRsvpInput and computeNextGuestCount work correctly', () => {
  assert.equal(
    validateRsvpInput({ name: 'Budi', phone: '08123', attendance: 'hadir', guestCount: 2 }).valid,
    true
  );
  assert.equal(
    validateRsvpInput({ name: '', phone: '08123', attendance: 'hadir', guestCount: 2 }).valid,
    false
  );
  assert.equal(computeNextGuestCount(357, 'hadir', 2), 359);
  assert.equal(computeNextGuestCount(357, 'tidak_hadir', 2), 357);
});
