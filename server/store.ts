import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { EncryptedEnvelope } from './crypto.ts';
import type { ScanChannel, ScanStatus } from './validation.ts';

export type UserRole = 'USER' | 'ADMIN';
export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export interface StoredUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  passwordHash: string;
  phoneEnc: EncryptedEnvelope | null;
  localPoliceStationEnc: EncryptedEnvelope | null;
  localPoliceNumberEnc: EncryptedEnvelope | null;
  cyberCrimeNumberEnc: EncryptedEnvelope | null;
  notificationsEnabled: boolean;
  completedScenarios: string[];
  createdAt: string;
  lastLoginAt: string;
}

export interface StoredFamilyContact {
  id: string;
  userId: string;
  name: string;
  relationship: string;
  phoneEnc: EncryptedEnvelope;
  priority: number;
  createdAt: string;
}

export interface ScamIndicator {
  phrase: string;
  category: string;
  severity: RiskLevel;
  explanation: string;
}

export interface StoredScan {
  id: string;
  userId: string;
  channel: ScanChannel;
  senderEnc: EncryptedEnvelope | null;
  contentEnc: EncryptedEnvelope;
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

export interface StoredAlert {
  id: string;
  userId: string;
  type: AlertType;
  title: string;
  messageEnc: EncryptedEnvelope;
  severity: RiskLevel;
  read: boolean;
  relatedId?: string;
  createdAt: string;
}

export interface StoredAuditLog {
  id: string;
  userId: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface RevokedToken {
  jti: string;
  exp: number;
}

export interface StoreSchema {
  version: 1;
  users: StoredUser[];
  familyContacts: StoredFamilyContact[];
  scans: StoredScan[];
  alerts: StoredAlert[];
  auditLogs: StoredAuditLog[];
  revokedTokens: RevokedToken[];
}

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'scamshield-store.json');

if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path configuration.');
}

function emptyStore(): StoreSchema {
  return {
    version: 1,
    users: [],
    familyContacts: [],
    scans: [],
    alerts: [],
    auditLogs: [],
    revokedTokens: [],
  };
}

let cachedStore: StoreSchema | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadStore(): StoreSchema {
  if (cachedStore) return cachedStore;
  ensureDir();
  if (!fs.existsSync(STORE_PATH)) {
    cachedStore = emptyStore();
    return cachedStore;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreSchema>;
    cachedStore = {
      version: 1,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      familyContacts: Array.isArray(parsed.familyContacts) ? parsed.familyContacts : [],
      scans: Array.isArray(parsed.scans) ? parsed.scans : [],
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      revokedTokens: Array.isArray(parsed.revokedTokens) ? parsed.revokedTokens : [],
    };
  } catch {
    cachedStore = emptyStore();
  }
  return cachedStore;
}

export function saveStore(store: StoreSchema): void {
  ensureDir();
  const nowSec = Math.floor(Date.now() / 1000);
  store.revokedTokens = store.revokedTokens.filter((t) => t.exp > nowSec);
  const tmpPath = path.resolve(DATA_DIR, `scamshield-store.${crypto.randomUUID()}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary store path.');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpPath, STORE_PATH);
  cachedStore = store;
}

export function recordAudit(store: StoreSchema, userId: string, action: string, detail: string): void {
  store.auditLogs.unshift({
    id: crypto.randomUUID(),
    userId,
    action,
    detail,
    createdAt: new Date().toISOString(),
  });
  if (store.auditLogs.length > 500) {
    store.auditLogs = store.auditLogs.slice(0, 500);
  }
}
