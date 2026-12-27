import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  decryptField,
  encryptField,
  getCryptoStatus,
  hashPassword,
  signJwt,
  verifyJwt,
  verifyPassword,
  type JwtPayload,
} from './server/crypto.ts';
import { analyzeCommunication } from './server/scamAnalyzer.ts';
import {
  loadStore,
  recordAudit,
  saveStore,
  type StoredAlert,
  type StoredFamilyContact,
  type StoredScan,
  type StoredUser,
} from './server/store.ts';
import {
  cleanString,
  isAllowedChannel,
  isAllowedScenarioId,
  isAllowedScanStatus,
  isAllowedSosType,
  isStrongPassword,
  isValidEmail,
  isValidPhone,
  sanitizeDialNumber,
} from './server/validation.ts';

dotenv.config();

interface AuthedRequest extends Request {
  auth?: JwtPayload;
  tokenRaw?: string;
}

const DEFAULT_CYBER_CRIME_NO = '1930';
const DEFAULT_POLICE_NO = '112';

function sanitizeUser(user: StoredUser, tokenExp?: number) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phoneEnc ? decryptField(user.phoneEnc) : '',
    localPoliceStation: user.localPoliceStationEnc ? decryptField(user.localPoliceStationEnc) : '',
    localPoliceNumber: user.localPoliceNumberEnc
      ? decryptField(user.localPoliceNumberEnc)
      : DEFAULT_POLICE_NO,
    cyberCrimeNumber: user.cyberCrimeNumberEnc
      ? decryptField(user.cyberCrimeNumberEnc)
      : DEFAULT_CYBER_CRIME_NO,
    notificationsEnabled: user.notificationsEnabled,
    completedScenarios: user.completedScenarios,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    sessionExpiresAt: tokenExp ? new Date(tokenExp * 1000).toISOString() : undefined,
  };
}

function sanitizeContact(contact: StoredFamilyContact) {
  return {
    id: contact.id,
    name: contact.name,
    relationship: contact.relationship,
    phone: decryptField(contact.phoneEnc),
    priority: contact.priority,
    createdAt: contact.createdAt,
  };
}

function sanitizeScan(scan: StoredScan) {
  return {
    id: scan.id,
    channel: scan.channel,
    sender: scan.senderEnc ? decryptField(scan.senderEnc) : '',
    content: decryptField(scan.contentEnc),
    riskScore: scan.riskScore,
    riskLevel: scan.riskLevel,
    scamType: scan.scamType,
    summary: scan.summary,
    urgencyTactic: scan.urgencyTactic,
    indicators: scan.indicators,
    recommendedActions: scan.recommendedActions,
    matchedKeywords: scan.matchedKeywords,
    status: scan.status,
    createdAt: scan.createdAt,
  };
}

function sanitizeAlert(alert: StoredAlert) {
  return {
    id: alert.id,
    type: alert.type,
    title: alert.title,
    message: decryptField(alert.messageEnc),
    severity: alert.severity,
    read: alert.read,
    relatedId: alert.relatedId,
    createdAt: alert.createdAt,
  };
}

// Lightweight per-IP rate limiter for authentication routes
const authAttempts = new Map<string, { count: number; resetAt: number }>();

function authRateLimit(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const windowMs = 60_000;
  const maxAttempts = 25;
  const current = authAttempts.get(key);
  if (!current || current.resetAt <= now) {
    authAttempts.set(key, { count: 1, resetAt: now + windowMs });
    next();
    return;
  }
  if (current.count >= maxAttempts) {
    res.status(429).json({ error: 'Too many authentication requests. Please wait a minute and try again.' });
    return;
  }
  current.count += 1;
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyJwt(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token. Please sign in again.' });
    return;
  }
  const store = loadStore();
  if (store.revokedTokens.some((t) => t.jti === payload.jti)) {
    res.status(401).json({ error: 'Session has been signed out. Please sign in again.' });
    return;
  }
  const user = store.users.find((u) => u.id === payload.sub);
  if (!user) {
    res.status(401).json({ error: 'Account no longer exists.' });
    return;
  }
  req.auth = { ...payload, role: user.role };
  req.tokenRaw = token;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.auth || req.auth.role !== 'ADMIN') {
    res.status(403).json({ error: 'Administrator permission required to view this resource.' });
    return;
  }
  next();
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
    next();
  });

  app.use(express.json({ limit: '100kb' }));

  // Health check (non-sensitive)
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, security: getCryptoStatus() });
  });

  // Register
  app.post('/api/auth/register', authRateLimit, async (req: Request, res: Response) => {
    try {
      const name = cleanString(req.body?.name, 80);
      const email = cleanString(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const phone = cleanString(req.body?.phone, 24);

      if (name.length < 2) {
        res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
        return;
      }
      if (!isValidEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      const pwCheck = isStrongPassword(password);
      if (!pwCheck.valid) {
        res.status(400).json({ error: pwCheck.reason });
        return;
      }
      if (phone && !isValidPhone(phone)) {
        res.status(400).json({ error: 'Please enter a valid phone number or leave it blank.' });
        return;
      }

      const store = loadStore();
      if (store.users.some((u) => u.email === email)) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const passwordHash = await hashPassword(password);
      const now = new Date().toISOString();
      const isFirstUser = store.users.length === 0;
      const newUser: StoredUser = {
        id: crypto.randomUUID(),
        name,
        email,
        role: isFirstUser ? 'ADMIN' : 'USER',
        passwordHash,
        phoneEnc: phone ? encryptField(phone) : null,
        localPoliceStationEnc: null,
        localPoliceNumberEnc: encryptField(DEFAULT_POLICE_NO),
        cyberCrimeNumberEnc: encryptField(DEFAULT_CYBER_CRIME_NO),
        notificationsEnabled: false,
        completedScenarios: [],
        createdAt: now,
        lastLoginAt: now,
      };

      store.users.push(newUser);
      recordAudit(
        store,
        newUser.id,
        'Account Registered',
        isFirstUser
          ? 'Created first account with scrypt password hash and AES-256-GCM field encryption (Admin role).'
          : 'Created protected member account with scrypt password hash and AES-256-GCM field encryption.',
      );
      store.alerts.unshift({
        id: crypto.randomUUID(),
        userId: newUser.id,
        type: 'SECURITY',
        title: 'ScamShield Protection Active',
        messageEnc: encryptField(
          'Your account is secured with scrypt hashing, HS256 JWT sessions, and AES-256-GCM encryption. Add a trusted family contact next.',
        ),
        severity: 'LOW',
        read: false,
        createdAt: now,
      });
      saveStore(store);

      const { token, payload } = signJwt(newUser);
      res.status(201).json({
        token,
        user: sanitizeUser(newUser, payload.exp),
        security: getCryptoStatus(),
      });
    } catch {
      res.status(500).json({ error: 'Unable to create account right now. Please try again.' });
    }
  });

  // Login
  app.post('/api/auth/login', authRateLimit, async (req: Request, res: Response) => {
    try {
      const email = cleanString(req.body?.email, 160).toLowerCase();
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!isValidEmail(email) || !password) {
        res.status(400).json({ error: 'Please enter both a valid email and password.' });
        return;
      }

      const store = loadStore();
      const user = store.users.find((u) => u.email === email);
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const matches = await verifyPassword(password, user.passwordHash);
      if (!matches) {
        recordAudit(store, user.id, 'Failed Sign-In', 'Rejected an incorrect password attempt.');
        saveStore(store);
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      user.lastLoginAt = new Date().toISOString();
      recordAudit(store, user.id, 'Signed In', 'Authenticated successfully and issued a new HS256 JWT session.');
      saveStore(store);

      const { token, payload } = signJwt(user);
      res.json({
        token,
        user: sanitizeUser(user, payload.exp),
        security: getCryptoStatus(),
      });
    } catch {
      res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
    }
  });

  // Logout (revokes current JWT)
  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    if (req.auth) {
      store.revokedTokens.push({ jti: req.auth.jti, exp: req.auth.exp });
      recordAudit(store, req.auth.sub, 'Signed Out', 'Ended active session and revoked the JWT token.');
      saveStore(store);
    }
    res.json({ ok: true });
  });

  // Current user session
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const user = store.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({
      user: sanitizeUser(user, req.auth!.exp),
      security: getCryptoStatus(),
    });
  });

  // Update profile & emergency dispatch settings
  app.put('/api/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const user = store.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const name = cleanString(req.body?.name, 80);
    const phone = cleanString(req.body?.phone, 24);
    const localPoliceStation = cleanString(req.body?.localPoliceStation, 100);
    const localPoliceNumber = cleanString(req.body?.localPoliceNumber, 24);
    const cyberCrimeNumber = cleanString(req.body?.cyberCrimeNumber, 24);
    const notificationsEnabled =
      typeof req.body?.notificationsEnabled === 'boolean'
        ? req.body.notificationsEnabled
        : user.notificationsEnabled;

    if (name.length < 2) {
      res.status(400).json({ error: 'Name must be at least 2 characters.' });
      return;
    }
    if (phone && !isValidPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid personal phone number.' });
      return;
    }
    if (localPoliceNumber && !isValidPhone(localPoliceNumber)) {
      res.status(400).json({ error: 'Please enter a valid local police dispatch number.' });
      return;
    }
    if (cyberCrimeNumber && !isValidPhone(cyberCrimeNumber)) {
      res.status(400).json({ error: 'Please enter a valid cyber crime helpline number.' });
      return;
    }

    user.name = name;
    user.phoneEnc = phone ? encryptField(phone) : null;
    user.localPoliceStationEnc = localPoliceStation ? encryptField(localPoliceStation) : null;
    user.localPoliceNumberEnc = encryptField(localPoliceNumber || DEFAULT_POLICE_NO);
    user.cyberCrimeNumberEnc = encryptField(cyberCrimeNumber || DEFAULT_CYBER_CRIME_NO);
    user.notificationsEnabled = notificationsEnabled;

    recordAudit(store, user.id, 'Profile Updated', 'Updated encrypted profile and emergency dispatch preferences.');
    saveStore(store);

    res.json({ user: sanitizeUser(user, req.auth!.exp) });
  });

  // Change password (rotates JWT)
  app.put('/api/auth/password', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      const pwCheck = isStrongPassword(newPassword);
      if (!pwCheck.valid) {
        res.status(400).json({ error: pwCheck.reason });
        return;
      }

      const store = loadStore();
      const user = store.users.find((u) => u.id === req.auth!.sub);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      const matches = await verifyPassword(currentPassword, user.passwordHash);
      if (!matches) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }

      user.passwordHash = await hashPassword(newPassword);
      store.revokedTokens.push({ jti: req.auth!.jti, exp: req.auth!.exp });
      recordAudit(store, user.id, 'Password Changed', 'Password re-hashed with a fresh scrypt salt and session rotated.');
      store.alerts.unshift({
        id: crypto.randomUUID(),
        userId: user.id,
        type: 'SECURITY',
        title: 'Password Updated',
        messageEnc: encryptField('Your account password was changed and your previous session token was revoked.'),
        severity: 'LOW',
        read: false,
        createdAt: new Date().toISOString(),
      });
      saveStore(store);

      const { token, payload } = signJwt(user);
      res.json({
        token,
        user: sanitizeUser(user, payload.exp),
      });
    } catch {
      res.status(500).json({ error: 'Could not update password right now.' });
    }
  });

  // Real-time Dashboard summary
  app.get('/api/dashboard', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const userId = req.auth!.sub;
    const user = store.users.find((u) => u.id === userId);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const userScans = store.scans
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const userContacts = store.familyContacts.filter((c) => c.userId === userId);
    const userAlerts = store.alerts
      .filter((a) => a.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const highCount = userScans.filter((s) => s.riskLevel === 'HIGH').length;
    const mediumCount = userScans.filter((s) => s.riskLevel === 'MEDIUM').length;
    const lowCount = userScans.filter((s) => s.riskLevel === 'LOW').length;
    const unresolvedHigh = userScans.filter((s) => s.riskLevel === 'HIGH' && s.status === 'OPEN').length;
    const unreadAlerts = userAlerts.filter((a) => !a.read).length;

    // Real 7-day trend buckets
    const today = new Date();
    const trend: Array<{ date: string; label: string; high: number; medium: number; low: number }> = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const isoDay = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayScans = userScans.filter((s) => s.createdAt.slice(0, 10) === isoDay);
      trend.push({
        date: isoDay,
        label,
        high: dayScans.filter((s) => s.riskLevel === 'HIGH').length,
        medium: dayScans.filter((s) => s.riskLevel === 'MEDIUM').length,
        low: dayScans.filter((s) => s.riskLevel === 'LOW').length,
      });
    }

    // Real vulnerability readiness checks based on user account state
    const policeStationSet = Boolean(user.localPoliceStationEnc && decryptField(user.localPoliceStationEnc).trim());
    const checks = [
      {
        id: 'family-guard',
        label: 'Family Guard contact configured',
        passed: userContacts.length >= 1,
        actionTab: 'sos' as const,
        hint: userContacts.length >= 1 ? `${userContacts.length} trusted contact(s) ready` : 'Add at least 1 family member',
      },
      {
        id: 'local-police',
        label: 'Local police station saved',
        passed: policeStationSet,
        actionTab: 'sos' as const,
        hint: policeStationSet ? decryptField(user.localPoliceStationEnc) : 'Save your nearest police station',
      },
      {
        id: 'alerts-opt-in',
        label: 'Instant device notifications enabled',
        passed: user.notificationsEnabled,
        actionTab: 'account' as const,
        hint: user.notificationsEnabled ? 'Browser alerts permitted' : 'Enable push alerts for threats',
      },
      {
        id: 'drill-complete',
        label: 'Digital arrest awareness drill completed',
        passed: user.completedScenarios.length >= 1,
        actionTab: 'drills' as const,
        hint: `${user.completedScenarios.length} of 4 scenarios finished`,
      },
      {
        id: 'no-open-high',
        label: 'No unresolved high-risk incidents',
        passed: unresolvedHigh === 0,
        actionTab: 'scan' as const,
        hint: unresolvedHigh === 0 ? 'All high-risk alerts reviewed' : `${unresolvedHigh} open threat(s) need review`,
      },
    ];

    const passedCount = checks.filter((c) => c.passed).length;
    const protectionScore = Math.round((passedCount / checks.length) * 100);

    res.json({
      stats: {
        totalScans: userScans.length,
        highRisk: highCount,
        mediumRisk: mediumCount,
        lowRisk: lowCount,
        unreadAlerts,
        familyContacts: userContacts.length,
        unresolvedHigh,
        protectionScore,
        scenariosCompleted: user.completedScenarios.length,
      },
      trend,
      checks,
      recentScans: userScans.slice(0, 6).map(sanitizeScan),
      recentAlerts: userAlerts.slice(0, 5).map(sanitizeAlert),
      security: getCryptoStatus(),
    });
  });

  // List scans
  app.get('/api/scans', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const userId = req.auth!.sub;
    const riskFilter = typeof req.query.risk === 'string' ? req.query.risk.toUpperCase() : 'ALL';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const scans = store.scans
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(sanitizeScan)
      .filter((s) => (riskFilter === 'ALL' ? true : s.riskLevel === riskFilter))
      .filter((s) => {
        if (!q) return true;
        return (
          s.scamType.toLowerCase().includes(q) ||
          s.summary.toLowerCase().includes(q) ||
          s.content.toLowerCase().includes(q) ||
          s.sender.toLowerCase().includes(q)
        );
      });

    res.json({ scans });
  });

  // Analyze suspicious message or call transcript with Gemini
  app.post('/api/scans/analyze', requireAuth, async (req: AuthedRequest, res: Response) => {
    try {
      const text = cleanString(req.body?.content, 5000);
      const sender = cleanString(req.body?.sender, 120);
      const channel = req.body?.channel;

      if (!isAllowedChannel(channel)) {
        res.status(400).json({ error: 'Please select a valid communication channel.' });
        return;
      }
      if (text.length < 12) {
        res.status(400).json({
          error: 'Please paste at least 12 characters of the message or call transcript to analyze.',
        });
        return;
      }

      const result = await analyzeCommunication({ text, channel, sender });

      const store = loadStore();
      const now = new Date().toISOString();
      const scan: StoredScan = {
        id: crypto.randomUUID(),
        userId: req.auth!.sub,
        channel,
        senderEnc: sender ? encryptField(sender) : null,
        contentEnc: encryptField(text),
        riskScore: result.riskScore,
        riskLevel: result.riskLevel,
        scamType: result.scamType,
        summary: result.summary,
        urgencyTactic: result.urgencyTactic,
        indicators: result.indicators,
        recommendedActions: result.recommendedActions,
        matchedKeywords: result.matchedKeywords,
        status: result.riskLevel === 'HIGH' ? 'OPEN' : 'RESOLVED',
        createdAt: now,
      };

      store.scans.unshift(scan);

      let createdAlert: StoredAlert | null = null;
      if (result.riskLevel === 'HIGH' || result.riskLevel === 'MEDIUM') {
        createdAlert = {
          id: crypto.randomUUID(),
          userId: req.auth!.sub,
          type: result.riskLevel === 'HIGH' ? 'HIGH_RISK_SCAN' : 'MEDIUM_RISK_SCAN',
          title:
            result.riskLevel === 'HIGH'
              ? `High Risk Detected: ${result.scamType}`
              : `Caution: ${result.scamType}`,
          messageEnc: encryptField(
            `Risk score ${result.riskScore}/100 on ${channel}. ${result.summary}`,
          ),
          severity: result.riskLevel,
          read: false,
          relatedId: scan.id,
          createdAt: now,
        };
        store.alerts.unshift(createdAlert);
      }

      recordAudit(
        store,
        req.auth!.sub,
        'Communication Analyzed',
        `Evaluated ${channel} input (${result.riskLevel} risk, score ${result.riskScore}/100). Content stored encrypted.`,
      );
      saveStore(store);

      res.status(201).json({
        scan: sanitizeScan(scan),
        alert: createdAlert ? sanitizeAlert(createdAlert) : null,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to complete threat analysis.';
      if (message.includes('GEMINI_API_KEY')) {
        res.status(503).json({
          error: 'AI threat analysis requires GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      res.status(502).json({
        error: `Analysis service error: ${message}`,
      });
    }
  });

  // Update scan status
  app.patch('/api/scans/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = cleanString(req.params.id, 64);
    const status = req.body?.status;
    if (!isAllowedScanStatus(status)) {
      res.status(400).json({ error: 'Invalid scan status.' });
      return;
    }

    const store = loadStore();
    const scan = store.scans.find((s) => s.id === id && s.userId === req.auth!.sub);
    if (!scan) {
      res.status(404).json({ error: 'Scan record not found.' });
      return;
    }

    scan.status = status;
    recordAudit(store, req.auth!.sub, 'Scan Status Updated', `Marked "${scan.scamType}" as ${status}.`);
    saveStore(store);

    res.json({ scan: sanitizeScan(scan) });
  });

  // Delete scan
  app.delete('/api/scans/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = cleanString(req.params.id, 64);
    const store = loadStore();
    const idx = store.scans.findIndex((s) => s.id === id && s.userId === req.auth!.sub);
    if (idx === -1) {
      res.status(404).json({ error: 'Scan record not found.' });
      return;
    }
    store.scans.splice(idx, 1);
    recordAudit(store, req.auth!.sub, 'Scan Deleted', 'Removed encrypted scan record from vault.');
    saveStore(store);
    res.json({ ok: true });
  });

  // Family Contacts CRUD (encrypted at rest)
  app.get('/api/family', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const contacts = store.familyContacts
      .filter((c) => c.userId === req.auth!.sub)
      .sort((a, b) => a.priority - b.priority)
      .map(sanitizeContact);
    res.json({ contacts });
  });

  app.post('/api/family', requireAuth, (req: AuthedRequest, res: Response) => {
    const name = cleanString(req.body?.name, 80);
    const relationship = cleanString(req.body?.relationship, 40) || 'Family';
    const phone = cleanString(req.body?.phone, 24);

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter the contact name.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid phone number.' });
      return;
    }

    const store = loadStore();
    const existing = store.familyContacts.filter((c) => c.userId === req.auth!.sub);
    if (existing.length >= 5) {
      res.status(400).json({ error: 'You can save up to 5 trusted family contacts.' });
      return;
    }

    const contact: StoredFamilyContact = {
      id: crypto.randomUUID(),
      userId: req.auth!.sub,
      name,
      relationship,
      phoneEnc: encryptField(phone),
      priority: existing.length + 1,
      createdAt: new Date().toISOString(),
    };
    store.familyContacts.push(contact);
    recordAudit(store, req.auth!.sub, 'Family Contact Added', `Added ${name} (${relationship}) with encrypted phone number.`);
    saveStore(store);

    res.status(201).json({ contact: sanitizeContact(contact) });
  });

  app.put('/api/family/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = cleanString(req.params.id, 64);
    const name = cleanString(req.body?.name, 80);
    const relationship = cleanString(req.body?.relationship, 40) || 'Family';
    const phone = cleanString(req.body?.phone, 24);

    if (name.length < 2 || !isValidPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid contact name and phone number.' });
      return;
    }

    const store = loadStore();
    const contact = store.familyContacts.find((c) => c.id === id && c.userId === req.auth!.sub);
    if (!contact) {
      res.status(404).json({ error: 'Family contact not found.' });
      return;
    }

    contact.name = name;
    contact.relationship = relationship;
    contact.phoneEnc = encryptField(phone);
    recordAudit(store, req.auth!.sub, 'Family Contact Updated', `Updated trusted contact ${name}.`);
    saveStore(store);

    res.json({ contact: sanitizeContact(contact) });
  });

  app.delete('/api/family/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = cleanString(req.params.id, 64);
    const store = loadStore();
    const idx = store.familyContacts.findIndex((c) => c.id === id && c.userId === req.auth!.sub);
    if (idx === -1) {
      res.status(404).json({ error: 'Family contact not found.' });
      return;
    }
    const [removed] = store.familyContacts.splice(idx, 1);
    recordAudit(store, req.auth!.sub, 'Family Contact Removed', `Removed ${removed.name} from Family Guard.`);
    saveStore(store);
    res.json({ ok: true });
  });

  // Quick Emergency SOS Trigger (Family / Cyber Crime / Local Police)
  app.post('/api/sos/trigger', requireAuth, (req: AuthedRequest, res: Response) => {
    const type = req.body?.type;
    const note = cleanString(req.body?.note, 280);
    const contactId = cleanString(req.body?.contactId, 64);

    if (!isAllowedSosType(type)) {
      res.status(400).json({ error: 'Invalid emergency channel.' });
      return;
    }

    const store = loadStore();
    const user = store.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    let title = '';
    let message = '';
    let dialNumber = '';
    let alertType: StoredAlert['type'] = 'SOS_FAMILY';

    if (type === 'FAMILY') {
      const target = contactId
        ? store.familyContacts.find((c) => c.id === contactId && c.userId === user.id)
        : store.familyContacts.find((c) => c.userId === user.id);
      if (!target) {
        res.status(400).json({ error: 'Add a trusted family contact before triggering a Family Guard alert.' });
        return;
      }
      dialNumber = sanitizeDialNumber(decryptField(target.phoneEnc));
      alertType = 'SOS_FAMILY';
      title = `Family Guard Alert Prepared: ${target.name}`;
      message = note
        ? `Emergency alert logged for ${target.name} (${target.relationship}). Note: "${note}". Use the dial or share button to reach them immediately.`
        : `Emergency alert logged for ${target.name} (${target.relationship}). Use the dial button to call them now and verify before taking any action.`;
    } else if (type === 'CYBERCRIME') {
      dialNumber = sanitizeDialNumber(
        user.cyberCrimeNumberEnc ? decryptField(user.cyberCrimeNumberEnc) : DEFAULT_CYBER_CRIME_NO,
      );
      alertType = 'SOS_CYBERCRIME';
      title = `Cyber Crime Helpline Logged (${dialNumber})`;
      message = note
        ? `Incident note saved for Cyber Crime Desk (${dialNumber}): "${note}". Report financial fraud immediately at cybercrime.gov.in.`
        : `Ready to call National Cyber Crime Helpline (${dialNumber}). Keep sender number and screenshots ready for reporting at cybercrime.gov.in.`;
    } else {
      const station = user.localPoliceStationEnc ? decryptField(user.localPoliceStationEnc) : 'Local Police Dispatch';
      dialNumber = sanitizeDialNumber(
        user.localPoliceNumberEnc ? decryptField(user.localPoliceNumberEnc) : DEFAULT_POLICE_NO,
      );
      alertType = 'SOS_POLICE';
      title = `Police Dispatch Ready: ${station || 'Local Police'} (${dialNumber})`;
      message = note
        ? `Emergency dispatch alert logged for ${station || 'Local Police'} (${dialNumber}): "${note}".`
        : `Emergency dispatch alert logged for ${station || 'Local Police'} (${dialNumber}). Real police will never ask for money transfers over video calls.`;
    }

    const alert: StoredAlert = {
      id: crypto.randomUUID(),
      userId: user.id,
      type: alertType,
      title,
      messageEnc: encryptField(message),
      severity: 'HIGH',
      read: false,
      createdAt: new Date().toISOString(),
    };
    store.alerts.unshift(alert);
    recordAudit(store, user.id, 'SOS Dispatched', `${title}.`);
    saveStore(store);

    res.status(201).json({
      alert: sanitizeAlert(alert),
      dialNumber,
    });
  });

  // Alerts
  app.get('/api/alerts', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const alerts = store.alerts
      .filter((a) => a.userId === req.auth!.sub)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(sanitizeAlert);
    res.json({ alerts });
  });

  app.patch('/api/alerts/:id/read', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = cleanString(req.params.id, 64);
    const store = loadStore();
    const alert = store.alerts.find((a) => a.id === id && a.userId === req.auth!.sub);
    if (!alert) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    alert.read = true;
    saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/alerts/read-all', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    for (const a of store.alerts) {
      if (a.userId === req.auth!.sub) {
        a.read = true;
      }
    }
    saveStore(store);
    res.json({ ok: true });
  });

  app.delete('/api/alerts/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const id = cleanString(req.params.id, 64);
    const store = loadStore();
    const idx = store.alerts.findIndex((a) => a.id === id && a.userId === req.auth!.sub);
    if (idx === -1) {
      res.status(404).json({ error: 'Alert not found.' });
      return;
    }
    store.alerts.splice(idx, 1);
    saveStore(store);
    res.json({ ok: true });
  });

  // Simulator scenario completion
  app.post('/api/simulator/complete', requireAuth, (req: AuthedRequest, res: Response) => {
    const scenarioId = req.body?.scenarioId;
    if (!isAllowedScenarioId(scenarioId)) {
      res.status(400).json({ error: 'Unknown simulator scenario.' });
      return;
    }
    const store = loadStore();
    const user = store.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (!user.completedScenarios.includes(scenarioId)) {
      user.completedScenarios.push(scenarioId);
      recordAudit(store, user.id, 'Simulator Drill Completed', `Completed digital arrest scenario "${scenarioId}".`);
      saveStore(store);
    }
    res.json({ user: sanitizeUser(user, req.auth!.exp) });
  });

  // Security Audit Log for current user
  app.get('/api/audit', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = loadStore();
    const logs = store.auditLogs
      .filter((l) => l.userId === req.auth!.sub)
      .slice(0, 40);
    res.json({ logs });
  });

  // Role-Based Access Control (Admin-only aggregate metrics, zero other users' PII)
  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req: AuthedRequest, res: Response) => {
    const store = loadStore();
    res.json({
      totalUsers: store.users.length,
      adminUsers: store.users.filter((u) => u.role === 'ADMIN').length,
      totalScans: store.scans.length,
      highRiskScans: store.scans.filter((s) => s.riskLevel === 'HIGH').length,
      mediumRiskScans: store.scans.filter((s) => s.riskLevel === 'MEDIUM').length,
      lowRiskScans: store.scans.filter((s) => s.riskLevel === 'LOW').length,
      sosAlertsTriggered: store.alerts.filter((a) => a.type.startsWith('SOS_')).length,
      activeRevokedTokens: store.revokedTokens.length,
      security: getCryptoStatus(),
    });
  });

  // API 404 handler
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Central error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Server error:', err.message);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  const isProduction = process.env.NODE_ENV === 'production';
  const PORT = Number(process.env.PORT) || 3000;

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ScamShield server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start ScamShield server:', err);
  process.exit(1);
});
