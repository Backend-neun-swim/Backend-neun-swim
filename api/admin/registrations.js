import { corsHandler } from '../_cors.js';
import { attachUser, requireAdmin } from '../src/auth.js';
import * as repo from '../src/repo.js';
import { parseFilter } from '../src/util.js';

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
      const filter = parseFilter(req.query.status);
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const size = Math.min(Math.max(parseInt(req.query.size, 10) || 20, 1), 100);
      const page = Math.max(parseInt(req.query.page, 10) || 0, 0);
      const total = await repo.count(filter, q);
      const items = await repo.search(filter, q, size, page * size);
      res.json({ items, page, size, total, totalPages: Math.ceil(total / size) });
    });
  });
}
