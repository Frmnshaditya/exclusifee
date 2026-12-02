export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

export function computeCountdown(targetIso: string, nowMs: number = Date.now()): CountdownParts {
  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, isPast: false };
}

export function padTwoDigits(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return '?';
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function getAvatarColor(name: string): string {
  const palette = ['#85adad', '#858ead', '#ad9485', '#8fa88e', '#a8859a', '#8c9c85'];
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return palette[hash % palette.length];
}

export interface WishInput {
  name: string;
  address: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function validateWishInput(input: WishInput): ValidationResult {
  if (!input.name.trim()) {
    return { valid: false, error: 'Please enter your full name.' };
  }
  if (!input.address.trim()) {
    return { valid: false, error: 'Please enter your address or city.' };
  }
  if (!input.message.trim()) {
    return { valid: false, error: 'Please write a wedding wish.' };
  }
  return { valid: true };
}

export type RsvpAttendance = 'hadir' | 'tidak_hadir';

export interface RsvpInput {
  name: string;
  phone: string;
  attendance: RsvpAttendance;
  guestCount: number;
}

export function validateRsvpInput(input: RsvpInput): ValidationResult {
  if (!input.name.trim()) {
    return { valid: false, error: 'Please enter your name.' };
  }
  if (!input.phone.trim()) {
    return { valid: false, error: 'Please enter your phone / WhatsApp number.' };
  }
  if (input.attendance === 'hadir' && (!Number.isFinite(input.guestCount) || input.guestCount < 1 || input.guestCount > 10)) {
    return { valid: false, error: 'Guest count must be between 1 and 10.' };
  }
  return { valid: true };
}

export function computeNextGuestCount(
  currentCount: number,
  attendance: RsvpAttendance,
  guests: number
): number {
  if (attendance !== 'hadir') return currentCount;
  const safeGuests = Math.max(1, Math.min(10, Math.floor(guests)));
  return currentCount + safeGuests;
}
