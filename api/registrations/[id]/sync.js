import { corsHandler } from '../../../_cors.js';
import { attachUser, requireAuth } from '../../../src/auth.js';
import { syncRegistration } from '../../../src/service.js';

const parseId = (v) => (/^\d{1,15}$/.test(v) ? Number(v) : NaN);

export default async function handler(req, res) {
  corsHandler(req, res, async () => {
    if (req.method !== 'POST') {
      res.status(405).json({ message: 'Method not allowed.' });
      return;
    }
    const id = parseId(req.query.id);
    if (!id) {
      res.status(400).json({ message: 'ID tidak valid.' });
      return;
    }
    attachUser(req, res, async () => {
      if (!req.user) {
        res.status(401).json({ message: 'Silakan login terlebih dahulu.' });
        return;
      }
      res.json(await syncRegistration(req.user, id));
    });
  });
}
