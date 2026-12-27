import type { RiskLevel, ScanChannel } from '../types';

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatFullDateTime(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function sanitizeDialHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (!cleaned) return '#';
  return `tel:${cleaned}`;
}

export function channelLabel(channel: ScanChannel): string {
  switch (channel) {
    case 'SMS':
      return 'SMS Message';
    case 'WHATSAPP':
      return 'WhatsApp';
    case 'CALL_TRANSCRIPT':
      return 'Call Transcript';
    case 'EMAIL':
      return 'Email';
  }
}

export function riskLabel(level: RiskLevel): string {
  switch (level) {
    case 'HIGH':
      return 'High Risk';
    case 'MEDIUM':
      return 'Medium Risk';
    case 'LOW':
      return 'Low Risk';
  }
}

export function riskTextColor(level: RiskLevel): string {
  switch (level) {
    case 'HIGH':
      return 'text-[#B91C1C]';
    case 'MEDIUM':
      return 'text-[#B45309]';
    case 'LOW':
      return 'text-[#047857]';
  }
}

export function riskSurfaceColor(level: RiskLevel): string {
  switch (level) {
    case 'HIGH':
      return 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]';
    case 'MEDIUM':
      return 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]';
    case 'LOW':
      return 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]';
  }
}

export function passwordStrength(password: string): { score: number; label: string } {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;
  const clamped = Math.min(4, score);
  const labels = ['Too weak', 'Fair', 'Moderate', 'Strong', 'Very strong'];
  return { score: clamped, label: labels[clamped] };
}
