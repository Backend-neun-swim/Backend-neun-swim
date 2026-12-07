import dotenv from 'dotenv';

// Muat .env dari folder modul, lalu dari root proyek (nilai yang sudah ada tidak ditimpa).
dotenv.config({ path: ['.env', '../.env'], quiet: true });

const env = process.env;
const list = (v) =>
  String(v ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export const config = {
  port: Number(env.BACKEND_PORT) || 8080,
  databaseUrl:
    env.DATABASE_URL ||
    `postgres://${encodeURIComponent(env.DB_USER || 'neun')}:${encodeURIComponent(env.DB_PASSWORD || 'neun')}@${
      env.DB_HOST || 'localhost'
    }:${env.DB_PORT || 5432}/${env.DB_NAME || 'neun_swimming'}`,
  registrationFee: Number(env.REGISTRATION_FEE) || 150000,
  paymentWindowHours: 24,
  adminEmails: list(env.ADMIN_EMAILS).map((e) => e.toLowerCase()),
  googleClientIds: list(env.GOOGLE_CLIENT_IDS),
  jwt: {
    secret: env.JWT_SECRET || '',
    expiryMinutes: Number(env.JWT_EXPIRY_MINUTES) || 720,
  },
  midtrans: {
    serverKey: env.MIDTRANS_SERVER_KEY || '',
    clientKey: env.MIDTRANS_CLIENT_KEY || '',
    production: env.MIDTRANS_PRODUCTION === 'true',
  },
  // URL publik Landing: dipakai Midtrans untuk mengarahkan pengguna kembali setelah membayar.
  landingUrl: (env.LANDING_URL || 'http://localhost:8081').replace(/\/+$/, ''),
  corsOrigins: list(env.CORS_ORIGINS || 'http://localhost:8081,http://localhost:8082,https://landing-neun-swim.vercel.app,https://cms-neun-swim.vercel.app'),
  mail: {
    enabled: env.MAIL_ENABLED === 'true',
    host: env.MAIL_HOST || 'localhost',
    port: Number(env.MAIL_PORT) || 587,
    user: env.MAIL_USERNAME || '',
    pass: env.MAIL_PASSWORD || '',
    from: env.MAIL_FROM || 'no-reply@neunswimming.example',
  },
};

/** Dipanggil saat start: gagal cepat bila konfigurasi wajib belum diisi. */
export function assertConfig() {
  if (config.jwt.secret.length < 32) {
    throw new Error('JWT_SECRET wajib diisi dengan minimal 32 karakter (lihat .env.example).');
  }
}
