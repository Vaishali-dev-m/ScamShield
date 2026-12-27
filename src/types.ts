export type UserRole = 'USER' | 'ADMIN';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type ScanChannel = 'SMS' | 'WHATSAPP' | 'CALL_TRANSCRIPT' | 'EMAIL';
export type ScanStatus = 'OPEN' | 'RESOLVED' | 'ESCALATED';
export type AppTab = 'home' | 'scan' | 'sos' | 'drills' | 'account';

export interface CryptoStatus {
  passwordHashing: string;
  dataEncryption: string;
  tokenSigning: string;
  persistentKeysConfigured: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  localPoliceStation: string;
  localPoliceNumber: string;
  cyberCrimeNumber: string;
  notificationsEnabled: boolean;
  completedScenarios: string[];
  createdAt: string;
  lastLoginAt: string;
  sessionExpiresAt?: string;
}

export interface FamilyContact {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  priority: number;
  createdAt: string;
}

export interface ScamIndicator {
  phrase: string;
  category: string;
  severity: RiskLevel;
  explanation: string;
}

export interface ScanRecord {
  id: string;
  channel: ScanChannel;
  sender: string;
  content: string;
  riskScore: number;
  riskLevel: RiskLevel;
  scamType: string;
  summary: string;
  urgencyTactic: string;
  indicators: ScamIndicator[];
  recommendedActions: string[];
  matchedKeywords: string[];
  status: ScanStatus;
  createdAt: string;
}

export type AlertType =
  | 'HIGH_RISK_SCAN'
  | 'MEDIUM_RISK_SCAN'
  | 'SOS_FAMILY'
  | 'SOS_CYBERCRIME'
  | 'SOS_POLICE'
  | 'SECURITY';

export interface AlertRecord {
  id: string;
  type: AlertType;
  title: string;
  message: string;
  severity: RiskLevel;
  read: boolean;
  relatedId?: string;
  createdAt: string;
}

export interface AuditLogRecord {
  id: string;
  userId: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface VulnerabilityCheck {
  id: string;
  label: string;
  passed: boolean;
  actionTab: AppTab;
  hint: string;
}

export interface TrendBucket {
  date: string;
  label: string;
  high: number;
  medium: number;
  low: number;
}

export interface DashboardData {
  stats: {
    totalScans: number;
    highRisk: number;
    mediumRisk: number;
    lowRisk: number;
    unreadAlerts: number;
    familyContacts: number;
    unresolvedHigh: number;
    protectionScore: number;
    scenariosCompleted: number;
  };
  trend: TrendBucket[];
  checks: VulnerabilityCheck[];
  recentScans: ScanRecord[];
  recentAlerts: AlertRecord[];
  security: CryptoStatus;
}

export interface AdminOverview {
  totalUsers: number;
  adminUsers: number;
  totalScans: number;
  highRiskScans: number;
  mediumRiskScans: number;
  lowRiskScans: number;
  sosAlertsTriggered: number;
  activeRevokedTokens: number;
  security: CryptoStatus;
}

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  severity: RiskLevel;
  actionLabel?: string;
  onAction?: () => void;
}
