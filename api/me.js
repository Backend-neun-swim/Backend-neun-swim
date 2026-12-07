import { corsHandler } from '../_cors.js';
import { attachUser, requireAuth } from '../src/auth.js';

export default async function handler(req, res) {
  corsHandler(req, res, async () => {
    if (req.method !== 'GET') {
      res.status(405).json({ message: 'Method not allowed.' });
      return;
    }
    attachUser(req, res, async () => {
      if (!req.user) {
        res.status(401).json({ message: 'Silakan login terlebih dahulu.' });
        return;
      }
      const { id, email, name, role } = req.user;
      res.json({ id, email, name, pictureUrl: null, role });
    });
  });
}
