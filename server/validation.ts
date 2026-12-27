const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[+\d][\d\s\-()]{2,20}$/;

export function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export function isValidEmail(email: string): boolean {
  return email.length <= 160 && EMAIL_RE.test(email);
}

export function isStrongPassword(password: string): { valid: boolean; reason?: string } {
  if (password.length < 8) {
    return { valid: false, reason: 'Password must be at least 8 characters long.' };
  }
  if (password.length > 128) {
    return { valid: false, reason: 'Password must be 128 characters or fewer.' };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { valid: false, reason: 'Password must include both letters and numbers.' };
  }
  return { valid: true };
}

export function isValidPhone(phone: string): boolean {
  if (!phone) return false;
  return PHONE_RE.test(phone.trim());
}

export function sanitizeDialNumber(phone: string): string {
  return phone.replace(/[^\d+]/g, '').slice(0, 18);
}

export const ALLOWED_CHANNELS = ['SMS', 'WHATSAPP', 'CALL_TRANSCRIPT', 'EMAIL'] as const;
export type ScanChannel = (typeof ALLOWED_CHANNELS)[number];

export function isAllowedChannel(value: unknown): value is ScanChannel {
  return typeof value === 'string' && (ALLOWED_CHANNELS as readonly string[]).includes(value);
}

export const ALLOWED_SCAN_STATUSES = ['OPEN', 'RESOLVED', 'ESCALATED'] as const;
export type ScanStatus = (typeof ALLOWED_SCAN_STATUSES)[number];

export function isAllowedScanStatus(value: unknown): value is ScanStatus {
  return typeof value === 'string' && (ALLOWED_SCAN_STATUSES as readonly string[]).includes(value);
}

export const ALLOWED_SCENARIO_IDS = [
  'customs-parcel',
  'video-digital-arrest',
  'safe-account-transfer',
  'aadhaar-sim-block',
] as const;

export function isAllowedScenarioId(value: unknown): value is string {
  return typeof value === 'string' && (ALLOWED_SCENARIO_IDS as readonly string[]).includes(value);
}

export const ALLOWED_SOS_TYPES = ['FAMILY', 'CYBERCRIME', 'POLICE'] as const;
export type SosType = (typeof ALLOWED_SOS_TYPES)[number];

export function isAllowedSosType(value: unknown): value is SosType {
  return typeof value === 'string' && (ALLOWED_SOS_TYPES as readonly string[]).includes(value);
}
