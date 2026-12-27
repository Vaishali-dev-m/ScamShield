import crypto from 'node:crypto';

const EPHEMERAL_ENCRYPTION_KEY = crypto.randomBytes(32);
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

const hasEnvEncryptionKey = Boolean(
  process.env.DATA_ENCRYPTION_KEY && process.env.DATA_ENCRYPTION_KEY.trim().length >= 16,
);
const hasEnvJwtSecret = Boolean(
  process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16,
);

function getAesKey(): Buffer {
  if (hasEnvEncryptionKey && process.env.DATA_ENCRYPTION_KEY) {
    return crypto.createHash('sha256').update(process.env.DATA_ENCRYPTION_KEY.trim()).digest();
  }
  return EPHEMERAL_ENCRYPTION_KEY;
}

function getJwtSecret(): string {
  if (hasEnvJwtSecret && process.env.JWT_SECRET) {
    return process.env.JWT_SECRET.trim();
  }
  return EPHEMERAL_JWT_SECRET;
}

export interface EncryptedEnvelope {
  v: 1;
  alg: 'aes-256-gcm';
  iv: string;
  tag: string;
  ct: string;
}

export function encryptField(plaintext: string): EncryptedEnvelope {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: 1,
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ct: encrypted.toString('base64'),
  };
}

export function decryptField(envelope: EncryptedEnvelope | null | undefined): string {
  if (!envelope || envelope.alg !== 'aes-256-gcm') {
    return '';
  }
  try {
    const iv = Buffer.from(envelope.iv, 'base64');
    const tag = Buffer.from(envelope.tag, 'base64');
    const ct = Buffer.from(envelope.ct, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getAesKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ct), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '[Encrypted with previous session key]';
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `scrypt$16384$8$1$${salt.toString('base64')}$${derived.toString('base64')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }
  const salt = Buffer.from(parts[4], 'base64');
  const expected = Buffer.from(parts[5], 'base64');
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  if (!salt.length || !expected.length || !Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p)) {
    return false;
  }
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, expected.length, { N, r, p }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: 'USER' | 'ADMIN';
  jti: string;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64').toString('utf8');
}

const JWT_TTL_SECONDS = 60 * 60 * 24; // 24 hours

export function signJwt(user: { id: string; email: string; role: 'USER' | 'ADMIN' }): {
  token: string;
  payload: JwtPayload;
} {
  const now = Math.floor(Date.now() / 1000);
  const payload: JwtPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + JWT_TTL_SECONDS,
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${headerB64}.${payloadB64}`;
  const signature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(signingInput)
    .digest();
  return {
    token: `${signingInput}.${base64UrlEncode(signature)}`,
    payload,
  };
}

export function verifyJwt(token: string): JwtPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const signingInput = `${headerB64}.${payloadB64}`;
  const expectedSig = crypto
    .createHmac('sha256', getJwtSecret())
    .update(signingInput)
    .digest();
  const providedSig = Buffer.from(
    sigB64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (sigB64.length % 4)) % 4),
    'base64',
  );
  if (providedSig.length !== expectedSig.length) {
    return null;
  }
  if (!crypto.timingSafeEqual(providedSig, expectedSig)) {
    return null;
  }
  try {
    const header = JSON.parse(base64UrlDecode(headerB64)) as { alg?: string; typ?: string };
    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      return null;
    }
    const payload = JSON.parse(base64UrlDecode(payloadB64)) as JwtPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!payload.sub || !payload.jti || !payload.exp || payload.exp <= now) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function getCryptoStatus() {
  return {
    passwordHashing: 'scrypt (N=16384, r=8, p=1, 128-bit salt)',
    dataEncryption: 'AES-256-GCM (96-bit IV, 128-bit auth tag)',
    tokenSigning: 'JWT HS256 (24h expiry, server revocation list)',
    persistentKeysConfigured: hasEnvEncryptionKey && hasEnvJwtSecret,
  };
}
