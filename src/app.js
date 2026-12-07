import express from 'express';
import helmet from 'helmet';
import { attachUser, loginWithGoogle, loginWithPassword, requireAdmin, requireAuth } from './auth.js';
import { config } from './config.js';
import { exportExcel, exportPdf } from './exports.js';
import { handleNotification } from './payments.js';
import { generateReceipt } from './receipt.js';
import * as repo from './repo.js';
import { createRegistration, getAccessible, listMine, preparePayment, syncRegistration } from './service.js';
import { verifySignature } from './signature.js';
import { ApiError, GENDERS, LEVELS, PROGRAMS, parseFilter } from './util.js';

const options = (map) => Object.entries(map).map(([value, label]) => ({ value, label }));
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function sendFile(res, buffer, type, fileName) {
  res.set({
    'Content-Type': type,
    'Content-Disposition': `attachment; filename="${fileName}"`,
    'Content-Length': buffer.length,
    'Cache-Control': 'no-store',
  });
  res.send(buffer);
}

const parseId = (v) => (/^\d{1,15}$/.test(v) ? Number(v) : NaN);

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use((_req, res, next) => {
    const origin = _req.get('origin') || '';
    const allowed = config.corsOrigins.includes(origin);
    if (allowed) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.set('Access-Control-Allow-Credentials', 'true');
    }
    if (_req.method === 'OPTIONS') {
      return res.status(204).end();
    }
    next();
  });
  app.use(express.json({ limit: '100kb' }));
  app.use(attachUser);

  app.get('/health', (_req, res) => res.json({ status: 'UP' }));

  // ---------- publik ----------

  app.post('/api/auth/google', async (req, res) => {
    res.json(await loginWithGoogle(req.body?.credential));
  });

  app.post('/api/auth/login', async (req, res) => {
    res.json(await loginWithPassword(req.body?.email, req.body?.password));
  });

  /** Informasi publik untuk Landing: biaya, batas bayar, opsi formulir, dan kunci klien Midtrans. */
  app.get('/api/public/info', (_req, res) => {
    const { production, clientKey } = config.midtrans;
    res.json({
      registrationFee: config.registrationFee,
      paymentWindowHours: config.paymentWindowHours,
      midtransClientKey: clientKey,
      snapScriptUrl: production ? 'https://app.midtrans.com/snap/snap.js' : 'https://app.sandbox.midtrans.com/snap/snap.js',
      programs: options(PROGRAMS),
      levels: options(LEVELS),
      genders: options(GENDERS),
    });
  });

  /** Endpoint "Payment Notification URL" yang didaftarkan di dashboard Midtrans. */
  app.post('/api/payments/midtrans/notification', async (req, res) => {
    if (!verifySignature(req.body, config.midtrans.serverKey)) {
      throw new ApiError(403, 'Signature tidak valid.');
    }
    await handleNotification(req.body);
    res.json({ ok: true });
  });

  // ---------- pengguna ----------

  app.get('/api/me', requireAuth, (req, res) => {
    const { id, email, name, role } = req.user;
    res.json({ id, email, name, pictureUrl: null, role });
  });

  app.post('/api/registrations', requireAuth, async (req, res) => {
    res.status(201).json(await createRegistration(req.user, req.body));
  });

  app.get('/api/registrations/mine', requireAuth, async (req, res) => {
    res.json(await listMine(req.user));
  });

  app.get('/api/registrations/:id', requireAuth, async (req, res) => {
    res.json(await getAccessible(req.user, parseId(req.params.id)));
  });

  app.post('/api/registrations/:id/pay', requireAuth, async (req, res) => {
    res.json(await preparePayment(req.user, parseId(req.params.id)));
  });

  app.post('/api/registrations/:id/sync', requireAuth, async (req, res) => {
    res.json(await syncRegistration(req.user, parseId(req.params.id)));
  });

  app.get('/api/registrations/:id/receipt', requireAuth, async (req, res) => {
    const reg = await getAccessible(req.user, parseId(req.params.id));
    if (reg.status !== 'PAID') throw new ApiError(409, 'Bukti tersedia setelah pembayaran lunas.');
    sendFile(res, await generateReceipt(reg), 'application/pdf', `Bukti-${reg.regNumber}.pdf`);
  });

  // ---------- admin ----------

  app.get('/api/admin/summary', requireAdmin, async (_req, res) => {
    res.json(await repo.summary());
  });

  app.get('/api/admin/registrations', requireAdmin, async (req, res) => {
    const filter = parseFilter(req.query.status);
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const size = Math.min(Math.max(parseInt(req.query.size, 10) || 20, 1), 100);
    const page = Math.max(parseInt(req.query.page, 10) || 0, 0);
    const total = await repo.count(filter, q);
    const items = await repo.search(filter, q, size, page * size);
    res.json({ items, page, size, total, totalPages: Math.ceil(total / size) });
  });

  app.get('/api/admin/reports/export', requireAdmin, async (req, res) => {
    const filter = parseFilter(req.query.type);
    const format = String(req.query.format ?? 'xlsx').toLowerCase();
    if (format !== 'xlsx' && format !== 'pdf') throw new ApiError(400, 'Format harus xlsx atau pdf.');
    const rows = await repo.listForReport(filter);
    const base = `laporan-pendaftaran-${filter.key.toLowerCase()}-${new Date().toISOString().slice(0, 10)}`;
    if (format === 'xlsx') {
      sendFile(res, await exportExcel(filter.label, rows), XLSX, `${base}.xlsx`);
    } else {
      sendFile(res, await exportPdf(filter.label, rows), 'application/pdf', `${base}.pdf`);
    }
  });

  // ---------- error ----------

  app.use((_req, _res, next) => next(new ApiError(404, 'Endpoint tidak ditemukan.')));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof ApiError) {
      return res.status(err.status).json({ message: err.message, fieldErrors: err.fieldErrors });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'Format data tidak valid.', fieldErrors: {} });
    }
    console.error('Kesalahan tak terduga:', err);
    res.status(500).json({ message: 'Terjadi kesalahan pada server.', fieldErrors: {} });
  });

  return app;
}
