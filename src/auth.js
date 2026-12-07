import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { config } from './config.js';
import { upsertUser } from './repo.js';
import { ApiError } from './util.js';

// ---------- JWT ----------

export function issueToken(user) {
  return jwt.sign({ email: user.email, name: user.name, role: user.role }, config.jwt.secret, {
    subject: String(user.id),
    expiresIn: config.jwt.expiryMinutes * 60,
    algorithm: 'HS256',
  });
}

function parseToken(token) {
  try {
    const c = jwt.verify(token, config.jwt.secret, { algorithms: ['HS256'] });
    return { id: Number(c.sub), email: c.email, name: c.name, role: c.role };
  } catch {
    return null;
  }
}

/** Mengisi req.user bila header Authorization: Bearer valid. */
export function attachUser(req, _res, next) {
  const header = (req.headers?.authorization || req.get?.('authorization') || '');
  if (header.startsWith('Bearer ')) {
    const user = parseToken(header.slice(7).trim());
    if (user) req.user = user;
  }
  next();
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(new ApiError(401, 'Silakan login terlebih dahulu.'));
  next();
}

export function requireAdmin(req, _res, next) {
  if (!req.user) return next(new ApiError(401, 'Silakan login terlebih dahulu.'));
  if (req.user.role !== 'ADMIN') return next(new ApiError(403, 'Akses khusus admin.'));
  next();
}

// ---------- Google ----------

const googleClient = new OAuth2Client();

/** Verifikasi ID token Google (tanda tangan, audience, kedaluwarsa) lalu buat/perbarui akun. */
export async function loginWithGoogle(credential) {
  if (config.googleClientIds.length === 0) {
    throw new ApiError(503, 'Login Google belum dikonfigurasi di server.');
  }
  if (typeof credential !== 'string' || !credential.trim()) {
    throw new ApiError(400, 'Kredensial Google tidak ditemukan.');
  }
  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: config.googleClientIds });
    payload = ticket.getPayload();
  } catch (e) {
    console.warn('Verifikasi token Google gagal:', e.message);
    throw new ApiError(401, 'Token Google tidak valid atau sudah kedaluwarsa.');
  }
  if (!payload?.email || payload.email_verified !== true) {
    throw new ApiError(401, 'Email Google belum terverifikasi.');
  }
  const email = payload.email.toLowerCase();
  const user = await upsertUser({
    sub: payload.sub,
    email,
    name: payload.name?.trim() || email.split('@')[0],
    picture: payload.picture,
    role: config.adminEmails.includes(email) ? 'ADMIN' : 'USER',
  });
  return { token: issueToken(user), user };
}


// ---------- Login uji coba (email/password) ----------

const TEST_USERS = {
  'lofiforlife732@gmail.com': { password: 'coba1234', role: 'ADMIN', name: 'Admin Uji' },
  'user123@gmail.com': { password: 'coba1234', role: 'USER', name: 'User Uji' },
};

export async function loginWithPassword(email, password) {
  const e = String(email ?? '').trim().toLowerCase();
  const u = TEST_USERS[e];
  if (!u || u.password !== String(password ?? '')) {
    throw new ApiError(401, 'Email atau password salah.');
  }
  const user = await upsertUser({
    sub: `test:${e}`,
    email: e,
    name: u.name,
    picture: null,
    role: u.role,
  });
  return { token: issueToken(user), user };
}
