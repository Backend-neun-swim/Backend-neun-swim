import { corsHandler } from './_cors.js';
import { attachUser } from '../src/auth.js';
import * as repo from '../src/repo.js';
import { parseFilter } from '../src/util.js';
import { sendFile } from '../src/receipt.js';
import { exportExcel, exportPdf } from '../src/exports.js';

export default async function handler(req, res) {
  corsHandler(req, res, async () => {
    if (req.method !== 'GET') {
      res.status(405).json({ message: 'Method not allowed.' });
      return;
    }
    attachUser(req, res, async () => {
      if (!req.user || req.user.role !== 'ADMIN') {
        res.status(403).json({ message: 'Akses khusus admin.' });
        return;
      }
      const path = req.url || '';
      if (path.includes('/summary')) {
        res.json(await repo.summary());
      } else if (path.includes('/reports/export')) {
        const filter = parseFilter(req.query.type);
        const format = String(req.query.format ?? 'xlsx').toLowerCase();
        if (format !== 'xlsx' && format !== 'pdf') {
          res.status(400).json({ message: 'Format harus xlsx atau pdf.' });
          return;
        }
        const rows = await repo.listForReport(filter);
        const base = `laporan-pendaftaran-${filter.key.toLowerCase()}-${new Date().toISOString().slice(0, 10)}`;
        if (format === 'xlsx') {
          sendFile(res, await exportExcel(filter.label, rows), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', `${base}.xlsx`);
        } else {
          sendFile(res, await exportPdf(filter.label, rows), 'application/pdf', `${base}.pdf`);
        }
      } else {
        const filter = parseFilter(req.query.status);
        const q = typeof req.query.q === 'string' ? req.query.q : '';
        const size = Math.min(Math.max(parseInt(req.query.size, 10) || 20, 1), 100);
        const page = Math.max(parseInt(req.query.page, 10) || 0, 0);
        const total = await repo.count(filter, q);
        const items = await repo.search(filter, q, size, page * size);
        res.json({ items, page, size, total, totalPages: Math.ceil(total / size) });
      }
    });
  });
}
