import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SHOP_CATALOG } from '../shared/shopCatalog.mjs';
import { applyExpGain, getExpRequiredForNextLevel, getLevelBonusStats } from '../shared/levelProgression.mjs';

const VALID_WEAPONS = ['brick', 'thunder', 'fridge', 'bazooka', 'boomerang'];
const RESERVED_USERNAMES = new Set(['__proto__', 'constructor', 'prototype', 'system', 'admin_root']);
const COMMON_WEAK_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  'password',
  'password1',
  'qwerty123',
  'abc12345',
  'gunny123'
]);

const DEFAULT_STARTER_GOLD = 5000;
const DEFAULT_STARTER_STATS = {
  atk: 120,
  def: 100,
  agi: 100,
  luk: 100,
  dmg: 250,
  arm: 40,
  hp: 1200,
  cp: 1500
};

export function stripUnsafeKeys(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    clean[k] = v;
  }
  return clean;
}

export function sanitizeDisplayName(raw) {
  const cleaned = String(raw || '')
    .replace(/[\u0000-\u001F\u007F<>`"'\\]/g, '')
    .trim()
    .slice(0, 16);
  return cleaned;
}

export function validateUsername(raw) {
  const u = String(raw || '').trim();
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(u)) {
    return { ok: false, message: 'Tên đăng nhập chỉ gồm chữ, số, dấu "_" (3–20 ký tự)!' };
  }
  const key = u.toLowerCase();
  if (RESERVED_USERNAMES.has(key)) {
    return { ok: false, message: 'Tên đăng nhập này không được phép sử dụng!' };
  }
  return { ok: true, username: u, key };
}

export function validatePassword(raw, username = '') {
  if (typeof raw !== 'string' || raw.length < 8 || raw.length > 128) {
    return { ok: false, message: 'Mật khẩu phải từ 8 đến 128 ký tự!' };
  }
  if (!/[a-zA-Z]/.test(raw) || !/[0-9]/.test(raw)) {
    return { ok: false, message: 'Mật khẩu phải chứa ít nhất 1 chữ cái và 1 chữ số!' };
  }
  const low = raw.toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(low) || (username && low === username.toLowerCase())) {
    return { ok: false, message: 'Mật khẩu quá yếu hoặc trùng tên đăng nhập!' };
  }
  return { ok: true };
}

function base64UrlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str) {
  const padLen = (4 - (str.length % 4)) % 4;
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  return Buffer.from(b64, 'base64').toString('utf8');
}

// 36 golden plots plus chicken, cow and fish in a single harvest.
const MAX_HARVEST_EXP = 36 * 70 + 15 + 28 + 38;

export class AuthStore {
  constructor(opts = {}) {
    this.storagePath = opts.storagePath === undefined ? path.resolve(process.cwd(), 'server/data/accounts.json') : opts.storagePath;
    this.maxLoginAttempts = opts.maxLoginAttempts ?? 5;
    this.loginWindowMs = opts.loginWindowMs ?? 15 * 60 * 1000;
    this.maxRegisterPerHour = opts.maxRegisterPerHour ?? 3;
    this.sessionTtlMs = opts.sessionTtlMs ?? 24 * 60 * 60 * 1000;
    this.requireCaptcha = opts.requireCaptcha ?? true;

    this.secret = this.resolveSecret(opts.secret);
    this.accountsById = new Map();
    this.accountIdByUsernameKey = new Map();
    this.accountIdByGoogleSub = new Map();
    this.revokedJtis = new Set();
    this.wsTickets = new Map(); // ticket -> { accountId, expiresAt }
    this.usedCaptchaIds = new Map(); // jti -> expiresAt
    this.oauthTransactions = new Map(); // stateId -> { bindSecret, codeVerifier, nonce, preferredTeam, starterWeaponId, expiresAt }
    this.oauthExchangeCodes = new Map(); // code -> { accountId, bindSecret, isNew, expiresAt }
    this.loginFailures = new Map(); // key (ip|user) -> { count, windowStart, lockedUntil, lockTier }
    this.registerHistory = new Map(); // ip -> number[] timestamps

    this.loadFromDisk();
  }

  resolveSecret(explicitSecret) {
    if (explicitSecret) return String(explicitSecret);
    if (process.env.GUNNY_AUTH_SECRET) return process.env.GUNNY_AUTH_SECRET;
    if (this.storagePath) {
      const dir = path.dirname(this.storagePath);
      const secretPath = path.join(dir, '.auth_secret');
      try {
        if (fs.existsSync(secretPath)) {
          const existing = fs.readFileSync(secretPath, 'utf8').trim();
          if (existing.length >= 32) return existing;
        }
        fs.mkdirSync(dir, { recursive: true });
        const fresh = crypto.randomBytes(48).toString('hex');
        fs.writeFileSync(secretPath, fresh, { mode: 0o600 });
        return fresh;
      } catch {
        // Fallback sang khóa ngẫu nhiên trong bộ nhớ
      }
    }
    return crypto.randomBytes(48).toString('hex');
  }

  loadFromDisk() {
    if (!this.storagePath) return;
    try {
      if (!fs.existsSync(this.storagePath)) return;
      const raw = fs.readFileSync(this.storagePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.accounts)) {
        for (const acc of parsed.accounts) {
          if (!acc?.accountId || !acc?.usernameKey) continue;
          this.accountsById.set(acc.accountId, acc);
          this.accountIdByUsernameKey.set(acc.usernameKey, acc.accountId);
          if (acc.googleSub) {
            this.accountIdByGoogleSub.set(acc.googleSub, acc.accountId);
          }
        }
      }
    } catch {
      // Bỏ qua file hỏng, tránh crash server
    }
  }

  persistToDisk() {
    if (!this.storagePath) return true;
    try {
      const dir = path.dirname(this.storagePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${this.storagePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      const payload = JSON.stringify({ version: 1, accounts: Array.from(this.accountsById.values()) }, null, 2);
      fs.writeFileSync(tmp, payload, { mode: 0o600 });
      fs.renameSync(tmp, this.storagePath);
      return true;
    } catch {
      return false;
    }
  }

  hashPassword(password, saltHex = crypto.randomBytes(16).toString('hex')) {
    const derived = crypto.scryptSync(password, saltHex, 64, { N: 16384, r: 8, p: 1 });
    return { salt: saltHex, hash: derived.toString('hex') };
  }

  verifyPassword(password, saltHex, expectedHashHex) {
    try {
      const derived = crypto.scryptSync(password, saltHex, 64, { N: 16384, r: 8, p: 1 });
      const expected = Buffer.from(expectedHashHex, 'hex');
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  signPayload(payloadObj) {
    const encoded = base64UrlEncode(JSON.stringify(payloadObj));
    const sig = crypto.createHmac('sha256', this.secret).update(encoded).digest();
    return `${encoded}.${base64UrlEncode(sig)}`;
  }

  verifySignedPayload(token) {
    if (typeof token !== 'string' || !token.includes('.')) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sigB64] = parts;
    const expectedSig = base64UrlEncode(crypto.createHmac('sha256', this.secret).update(encoded).digest());
    const bufA = Buffer.from(sigB64, 'utf8');
    const bufB = Buffer.from(expectedSig, 'utf8');
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      return null;
    }
    try {
      const payload = JSON.parse(base64UrlDecode(encoded));
      if (!payload || typeof payload !== 'object') return null;
      if (typeof payload.exp === 'number' && Date.now() > payload.exp) return null;
      return payload;
    } catch {
      return null;
    }
  }

  createCaptcha() {
    const a = crypto.randomInt(2, 19);
    const b = crypto.randomInt(1, 15);
    const jti = crypto.randomBytes(10).toString('hex');
    const answerHash = crypto
      .createHmac('sha256', this.secret)
      .update(`${jti}:${a + b}`)
      .digest('hex');
    const captchaToken = this.signPayload({
      typ: 'captcha',
      jti,
      ans: answerHash,
      exp: Date.now() + 3 * 60 * 1000
    });
    return { captchaToken, question: `${a} + ${b} = ?` };
  }

  verifyCaptcha(captchaToken, rawAnswer) {
    const now = Date.now();
    for (const [k, exp] of this.usedCaptchaIds.entries()) {
      if (exp < now) this.usedCaptchaIds.delete(k);
    }
    const payload = this.verifySignedPayload(captchaToken);
    if (!payload || payload.typ !== 'captcha' || !payload.jti) {
      return { ok: false, message: 'Mã xác thực đã hết hạn, vui lòng tải mã mới!' };
    }
    if (this.usedCaptchaIds.has(payload.jti)) {
      return { ok: false, message: 'Mã xác thực đã được sử dụng, vui lòng tải mã mới!' };
    }
    const ansNum = String(rawAnswer ?? '').trim();
    if (!/^\d{1,3}$/.test(ansNum)) {
      return { ok: false, message: 'Đáp án xác thực không đúng!' };
    }
    const expected = crypto
      .createHmac('sha256', this.secret)
      .update(`${payload.jti}:${Number(ansNum)}`)
      .digest('hex');
    const bufA = Buffer.from(expected, 'utf8');
    const bufB = Buffer.from(String(payload.ans || ''), 'utf8');
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      return { ok: false, message: 'Đáp án xác thực không đúng!' };
    }
    this.usedCaptchaIds.set(payload.jti, payload.exp);
    return { ok: true };
  }

  toPublicUser(acc) {
    const lv = Math.max(1, Number(acc.level) || 1);
    const exp = Math.max(0, Number(acc.exp) || 0);
    return {
      accountId: acc.accountId,
      username: acc.username,
      displayName: acc.displayName,
      authProvider: acc.authProvider || 'local',
      email: acc.email || undefined,
      level: lv,
      exp,
      expToNext: getExpRequiredForNextLevel(lv),
      gold: acc.gold,
      walletVersion: acc.walletVersion ?? 0,
      shopPurchases: { ...acc.shopPurchases },
      preferredTeam: acc.preferredTeam,
      weaponId: acc.weaponId,
      enhanceLevel: acc.enhanceLevel,
      stats: { ...acc.stats }
    };
  }

  checkLoginLockout(keys) {
    const now = Date.now();
    let maxRetrySec = 0;
    for (const key of keys) {
      const rec = this.loginFailures.get(key);
      if (!rec) continue;
      if (rec.lockedUntil > now) {
        const sec = Math.ceil((rec.lockedUntil - now) / 1000);
        if (sec > maxRetrySec) maxRetrySec = sec;
      }
    }
    return maxRetrySec;
  }

  recordLoginFailure(keys) {
    const now = Date.now();
    const lockDurations = [30 * 1000, 120 * 1000, 900 * 1000];
    for (const key of keys) {
      const cur = this.loginFailures.get(key);
      if (!cur || now - cur.windowStart > this.loginWindowMs) {
        this.loginFailures.set(key, { count: 1, windowStart: now, lockedUntil: 0, lockTier: 0 });
        continue;
      }
      cur.count += 1;
      if (cur.count >= this.maxLoginAttempts) {
        const dur = lockDurations[Math.min(cur.lockTier, lockDurations.length - 1)];
        cur.lockedUntil = now + dur;
        cur.lockTier += 1;
        cur.count = 0;
      }
    }
  }

  clearLoginFailures(keys) {
    for (const key of keys) {
      this.loginFailures.delete(key);
    }
  }

  register(inputRaw, ip = '127.0.0.1') {
    const input = stripUnsafeKeys(inputRaw);
    const now = Date.now();

    // Rate limit tạo tài khoản theo IP
    const hist = (this.registerHistory.get(ip) || []).filter((ts) => now - ts < 60 * 60 * 1000);
    if (hist.length >= this.maxRegisterPerHour) {
      return {
        ok: false,
        status: 429,
        message: 'IP của bạn tạo quá nhiều tài khoản trong 1 giờ. Vui lòng thử lại sau!'
      };
    }

    if (this.requireCaptcha) {
      const capCheck = this.verifyCaptcha(input.captchaToken, input.captchaAnswer);
      if (!capCheck.ok) {
        return { ok: false, status: 400, message: capCheck.message };
      }
    }

    const userCheck = validateUsername(input.username);
    if (!userCheck.ok) {
      return { ok: false, status: 400, message: userCheck.message };
    }

    if (this.accountIdByUsernameKey.has(userCheck.key)) {
      return { ok: false, status: 409, message: 'Tên đăng nhập đã tồn tại, hãy chọn tên khác!' };
    }

    const passCheck = validatePassword(input.password, userCheck.username);
    if (!passCheck.ok) {
      return { ok: false, status: 400, message: passCheck.message };
    }

    const displayName = sanitizeDisplayName(input.displayName || userCheck.username);
    if (displayName.length < 2) {
      return { ok: false, status: 400, message: 'Tên nhân vật hiển thị phải từ 2 đến 16 ký tự hợp lệ!' };
    }

    const preferredTeam = input.preferredTeam === 2 ? 2 : 1;
    const weaponId = VALID_WEAPONS.includes(input.starterWeaponId) ? input.starterWeaponId : 'bazooka';

    const { salt, hash } = this.hashPassword(input.password);
    const accountId = `acc_${crypto.randomBytes(6).toString('hex')}`;
    const account = {
      accountId,
      username: userCheck.username,
      usernameKey: userCheck.key,
      displayName,
      passwordHash: hash,
      salt,
      preferredTeam,
      weaponId,
      enhanceLevel: 0,
      level: 1,
      exp: 0,
      gold: DEFAULT_STARTER_GOLD,
      stats: { ...DEFAULT_STARTER_STATS },
      createdAt: now,
      lastLoginAt: now
    };

    this.accountsById.set(accountId, account);
    this.accountIdByUsernameKey.set(userCheck.key, accountId);
    hist.push(now);
    this.registerHistory.set(ip, hist);
    this.persistToDisk();

    const sessionToken = this.createSessionToken(accountId);
    return {
      ok: true,
      status: 201,
      user: this.toPublicUser(account),
      sessionToken
    };
  }

  login(inputRaw, ip = '127.0.0.1') {
    const input = stripUnsafeKeys(inputRaw);
    const rawUser = String(input.username || '').trim();
    const rawPass = typeof input.password === 'string' ? input.password : '';
    const userKey = rawUser.toLowerCase();
    const lockKeys = [`ip:${ip}`, `user:${userKey}`];

    const retrySec = this.checkLoginLockout(lockKeys);
    if (retrySec > 0) {
      return {
        ok: false,
        status: 429,
        retryAfterSec: retrySec,
        message: `Đăng nhập sai quá nhiều lần! Tài khoản tạm khóa ${retrySec} giây.`
      };
    }

    const accountId = this.accountIdByUsernameKey.get(userKey);
    const account = accountId ? this.accountsById.get(accountId) : null;

    if (!account || !this.verifyPassword(rawPass, account.salt, account.passwordHash)) {
      this.recordLoginFailure(lockKeys);
      const nextLock = this.checkLoginLockout(lockKeys);
      if (nextLock > 0) {
        return {
          ok: false,
          status: 429,
          retryAfterSec: nextLock,
          message: `Đăng nhập sai quá nhiều lần! Tạm khóa ${nextLock} giây.`
        };
      }
      return {
        ok: false,
        status: 401,
        message: 'Sai tên đăng nhập hoặc mật khẩu!'
      };
    }

    this.clearLoginFailures(lockKeys);
    if (input.preferredTeam === 1 || input.preferredTeam === 2) {
      account.preferredTeam = input.preferredTeam;
    }
    account.lastLoginAt = Date.now();
    this.persistToDisk();

    const sessionToken = this.createSessionToken(account.accountId);
    return {
      ok: true,
      status: 200,
      user: this.toPublicUser(account),
      sessionToken
    };
  }

  createGoogleOAuthTransaction(opts = {}) {
    const now = Date.now();
    for (const [k, tx] of this.oauthTransactions.entries()) {
      if (tx.expiresAt < now) this.oauthTransactions.delete(k);
    }
    const stateId = crypto.randomBytes(16).toString('hex');
    const bindSecret = crypto.randomBytes(24).toString('hex');
    const codeVerifier = base64UrlEncode(crypto.randomBytes(32));
    const codeChallenge = base64UrlEncode(crypto.createHash('sha256').update(codeVerifier).digest());
    const nonce = crypto.randomBytes(16).toString('hex');
    const preferredTeam = Number(opts.preferredTeam) === 2 ? 2 : 1;
    const starterWeaponId = VALID_WEAPONS.includes(opts.starterWeaponId) ? opts.starterWeaponId : 'bazooka';

    this.oauthTransactions.set(stateId, {
      bindSecret,
      codeVerifier,
      nonce,
      preferredTeam,
      starterWeaponId,
      expiresAt: now + 5 * 60 * 1000
    });

    const state = this.signPayload({
      typ: 'google_state',
      sid: stateId,
      exp: now + 5 * 60 * 1000
    });

    return { state, bindSecret, codeChallenge, nonce };
  }

  consumeGoogleOAuthTransaction(state, bindCookie) {
    const payload = this.verifySignedPayload(state);
    if (!payload || payload.typ !== 'google_state' || !payload.sid) return null;
    const tx = this.oauthTransactions.get(payload.sid);
    if (!tx) return null;
    if (Date.now() > tx.expiresAt) {
      this.oauthTransactions.delete(payload.sid);
      return null;
    }
    if (typeof bindCookie !== 'string' || bindCookie.length !== tx.bindSecret.length) return null;
    const bufA = Buffer.from(bindCookie, 'utf8');
    const bufB = Buffer.from(tx.bindSecret, 'utf8');
    if (!crypto.timingSafeEqual(bufA, bufB)) return null;
    this.oauthTransactions.delete(payload.sid); // Chỉ tiêu hủy sau khi xác thực đúng bindCookie
    return tx;
  }

  loginOrRegisterWithGoogle(claimsRaw, opts = {}, ip = '127.0.0.1') {
    const claims = stripUnsafeKeys(claimsRaw);
    const sub = String(claims.sub || '').trim();
    const email = String(claims.email || '').trim().toLowerCase();
    const emailVerified = claims.emailVerified === true || claims.email_verified === true || claims.email_verified === 'true';
    if (!sub || !email || !emailVerified) {
      return { ok: false, status: 403, message: 'Tài khoản Google chưa xác minh email hợp lệ!' };
    }

    const existingId = this.accountIdByGoogleSub.get(sub);
    if (existingId) {
      const existingAcc = this.accountsById.get(existingId);
      if (existingAcc) {
        if (opts.preferredTeam === 1 || opts.preferredTeam === 2) {
          existingAcc.preferredTeam = opts.preferredTeam;
        }
        existingAcc.lastLoginAt = Date.now();
        this.persistToDisk();
        return {
          ok: true,
          status: 200,
          isNew: false,
          user: this.toPublicUser(existingAcc),
          sessionToken: this.createSessionToken(existingAcc.accountId)
        };
      }
    }

    const now = Date.now();
    const hist = (this.registerHistory.get(ip) || []).filter((ts) => now - ts < 60 * 60 * 1000);
    if (hist.length >= this.maxRegisterPerHour) {
      return {
        ok: false,
        status: 429,
        message: 'IP của bạn tạo quá nhiều tài khoản trong 1 giờ. Vui lòng thử lại sau!'
      };
    }

    const emailBase = (email.split('@')[0] || 'gunner').replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 14) || 'gunner';
    let username = `gg_${emailBase}`.slice(0, 20);
    while (this.accountIdByUsernameKey.has(username.toLowerCase()) || RESERVED_USERNAMES.has(username.toLowerCase())) {
      const suffix = crypto.randomBytes(2).toString('hex');
      username = `gg_${emailBase.slice(0, 12)}_${suffix}`.slice(0, 20);
    }

    const displayName = sanitizeDisplayName(claims.name || emailBase) || 'Xạ Thủ Google';
    const preferredTeam = opts.preferredTeam === 2 ? 2 : 1;
    const weaponId = VALID_WEAPONS.includes(opts.starterWeaponId) ? opts.starterWeaponId : 'bazooka';
    const accountId = `acc_${crypto.randomBytes(6).toString('hex')}`;
    const account = {
      accountId,
      username,
      usernameKey: username.toLowerCase(),
      displayName: displayName.length >= 2 ? displayName : 'Xạ Thủ Google',
      authProvider: 'google',
      googleSub: sub,
      email,
      passwordHash: '',
      salt: '',
      preferredTeam,
      weaponId,
      enhanceLevel: 0,
      level: 1,
      exp: 0,
      gold: DEFAULT_STARTER_GOLD,
      stats: { ...DEFAULT_STARTER_STATS },
      createdAt: now,
      lastLoginAt: now
    };

    this.accountsById.set(accountId, account);
    this.accountIdByUsernameKey.set(account.usernameKey, accountId);
    this.accountIdByGoogleSub.set(sub, accountId);
    hist.push(now);
    this.registerHistory.set(ip, hist);
    this.persistToDisk();

    return {
      ok: true,
      status: 201,
      isNew: true,
      user: this.toPublicUser(account),
      sessionToken: this.createSessionToken(accountId)
    };
  }

  issueGoogleExchangeCode(accountId, bindSecret, isNew) {
    const now = Date.now();
    for (const [k, v] of this.oauthExchangeCodes.entries()) {
      if (v.expiresAt < now) this.oauthExchangeCodes.delete(k);
    }
    const code = crypto.randomBytes(24).toString('hex');
    this.oauthExchangeCodes.set(code, {
      accountId,
      bindSecret: String(bindSecret || ''),
      isNew: Boolean(isNew),
      expiresAt: now + 30 * 1000
    });
    return code;
  }

  redeemGoogleExchangeCode(code, bindCookie) {
    if (typeof code !== 'string' || code.length < 16) return null;
    const entry = this.oauthExchangeCodes.get(code);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.oauthExchangeCodes.delete(code);
      return null;
    }
    if (typeof bindCookie !== 'string' || bindCookie.length !== entry.bindSecret.length) return null;
    const bufA = Buffer.from(bindCookie, 'utf8');
    const bufB = Buffer.from(entry.bindSecret, 'utf8');
    if (!crypto.timingSafeEqual(bufA, bufB)) return null;
    this.oauthExchangeCodes.delete(code);
    const acc = this.accountsById.get(entry.accountId);
    if (!acc) return null;
    return {
      isNew: entry.isNew,
      user: this.toPublicUser(acc),
      sessionToken: this.createSessionToken(acc.accountId)
    };
  }

  createSessionToken(accountId) {
    const now = Date.now();
    return this.signPayload({
      typ: 'session',
      sub: accountId,
      jti: crypto.randomBytes(12).toString('hex'),
      iat: now,
      exp: now + this.sessionTtlMs
    });
  }

  verifySessionToken(token) {
    const payload = this.verifySignedPayload(token);
    if (!payload || payload.typ !== 'session' || !payload.sub || !payload.jti) return null;
    if (this.revokedJtis.has(payload.jti)) return null;
    const acc = this.accountsById.get(payload.sub);
    if (!acc) return null;
    return { account: acc, payload };
  }

  revokeToken(token) {
    const payload = this.verifySignedPayload(token);
    if (payload?.jti) {
      this.revokedJtis.add(payload.jti);
    }
  }

  issueWsTicket(accountId) {
    const acc = this.accountsById.get(accountId);
    if (!acc) return null;
    const now = Date.now();
    for (const [k, v] of this.wsTickets.entries()) {
      if (v.expiresAt < now) this.wsTickets.delete(k);
    }
    const ticket = crypto.randomBytes(24).toString('hex');
    this.wsTickets.set(ticket, { accountId, expiresAt: now + 30 * 1000 });
    return ticket;
  }

  redeemWsTicket(ticket) {
    if (typeof ticket !== 'string' || ticket.length < 16) return null;
    const entry = this.wsTickets.get(ticket);
    if (!entry) return null;
    this.wsTickets.delete(ticket); // Dùng 1 lần duy nhất
    if (Date.now() > entry.expiresAt) return null;
    return this.accountsById.get(entry.accountId) || null;
  }

  getAccountById(accountId) {
    return this.accountsById.get(accountId) || null;
  }

  // Publish the balance and its associated receipt in the same atomic file replacement.
  commitWallet(acc, next) {
    next.walletVersion = (acc.walletVersion ?? 0) + 1;
    this.accountsById.set(acc.accountId, next);
    const saved = this.persistToDisk();
    this.accountsById.set(acc.accountId, acc);
    if (saved) Object.assign(acc, next);
    return saved;
  }

  adjustGold(accountId, delta) {
    const acc = this.accountsById.get(accountId);
    if (!acc || !Number.isFinite(delta)) return null;
    const gold = Math.max(0, Math.round(acc.gold + delta));
    return this.commitWallet(acc, { ...acc, gold }) ? gold : null;
  }

  buyShopOffer(accountId, offerId, expectedCount) {
    const acc = this.accountsById.get(accountId);
    const offer = SHOP_CATALOG.find((item) => item.id === offerId);
    if (!acc || !offer || !Number.isSafeInteger(expectedCount) || expectedCount < 0) {
      return { ok: false, status: 400, message: 'Giao dịch không hợp lệ!' };
    }
    const count = acc.shopPurchases?.[offer.id] ?? 0;
    if (expectedCount !== count) {
      return { ok: false, status: 409, user: this.toPublicUser(acc), message: 'Đã cập nhật các lần mua trước. Hãy kiểm tra túi đồ.' };
    }
    if (acc.gold < offer.priceGold) {
      return { ok: false, status: 400, user: this.toPublicUser(acc), message: 'Không đủ Vàng!' };
    }
    const next = {
      ...acc,
      gold: acc.gold - offer.priceGold,
      shopPurchases: { ...acc.shopPurchases, [offer.id]: count + 1 }
    };
    if (!this.commitWallet(acc, next)) {
      return { ok: false, status: 503, message: 'Không lưu được giao dịch, vui lòng thử lại.' };
    }
    return { ok: true, status: 200, user: this.toPublicUser(acc), message: 'Mua thành công ' + offer.name + '!' };
  }

  applyFarmGoldDelta(accountId, delta, exp = 0, operationId) {
    const acc = this.accountsById.get(accountId);
    if (!acc || !Number.isSafeInteger(delta) || delta > 250000 ||
        !Number.isSafeInteger(exp) || exp < 0 || exp > MAX_HARVEST_EXP || (delta <= 0 && exp !== 0) ||
        (operationId !== undefined && (typeof operationId !== 'string' || !/^[a-f0-9]{32}$/.test(operationId)))) {
      return null;
    }
    const recent = acc.farmOperations ?? [];
    if (!delta || (operationId && recent.includes(operationId))) {
      return { ok: true, gold: acc.gold, user: this.toPublicUser(acc) };
    }
    if (acc.gold + delta < 0) {
      return { ok: false, message: 'Không đủ Vàng!', gold: acc.gold, user: this.toPublicUser(acc) };
    }
    const next = { ...acc, gold: acc.gold + delta };
    if (operationId) next.farmOperations = [...recent.slice(-63), operationId];
    if (exp) this.applyExperience(next, exp);
    if (!this.commitWallet(acc, next)) {
      return { ok: false, status: 503, message: 'Không lưu được giao dịch!', gold: acc.gold };
    }
    return { ok: true, gold: acc.gold, user: this.toPublicUser(acc) };
  }

  grantExp(accountId, amount) {
    const acc = this.accountsById.get(accountId);
    if (!acc || !Number.isFinite(amount) || amount <= 0) return null;
    const next = { ...acc };
    const res = this.applyExperience(next, Math.min(250, Math.round(amount)));
    if (!this.commitWallet(acc, next)) return null;
    return { user: this.toPublicUser(acc), ...res };
  }

  applyExperience(acc, amount) {
    const res = applyExpGain(acc.level || 1, acc.exp || 0, amount);
    acc.level = res.level;
    acc.exp = res.exp;
    if (res.rewardGold > 0) {
      acc.gold = Math.max(0, Math.round(acc.gold + res.rewardGold));
    }
    const lvBonus = getLevelBonusStats(res.level);
    acc.stats = {
      ...DEFAULT_STARTER_STATS,
      atk: DEFAULT_STARTER_STATS.atk + lvBonus.atk,
      def: DEFAULT_STARTER_STATS.def + lvBonus.def,
      agi: DEFAULT_STARTER_STATS.agi + lvBonus.agi,
      luk: DEFAULT_STARTER_STATS.luk + lvBonus.luk,
      hp: DEFAULT_STARTER_STATS.hp + lvBonus.hp,
      cp:
        DEFAULT_STARTER_STATS.cp +
        Math.floor((lvBonus.atk + lvBonus.def + lvBonus.agi + lvBonus.luk) * 1.4 + lvBonus.hp * 0.35)
    };
    return res;
  }

  updatePreferences(accountId, patchRaw) {
    const acc = this.accountsById.get(accountId);
    if (!acc) return null;
    const patch = stripUnsafeKeys(patchRaw);
    if (typeof patch.displayName === 'string') {
      const safe = sanitizeDisplayName(patch.displayName);
      if (safe.length >= 2) acc.displayName = safe;
    }
    if (patch.preferredTeam === 1 || patch.preferredTeam === 2) {
      acc.preferredTeam = patch.preferredTeam;
    }
    if (typeof patch.weaponId === 'string' && VALID_WEAPONS.includes(patch.weaponId)) {
      acc.weaponId = patch.weaponId;
    }
    this.persistToDisk();
    return this.toPublicUser(acc);
  }
}
