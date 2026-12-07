import { corsHandler } from './_cors.js';
import { attachUser } from '../src/auth.js';
import { getAccessible } from '../src/service.js';

export default async function handler(req, res) {
  corsHandler(req, res, async () => {
    if (req.method !== 'GET') {
      res.status(405).json({ message: 'Method not allowed.' });
      return;
    }
    const id = Number(req.query.id);
    if (!id) {
      res.status(400).json({ message: 'ID tidak valid.' });
      return;
    }
    attachUser(req, res, async () => {
      if (!req.user) {
        res.status(401).json({ message: 'Silakan login terlebih dahulu.' });
        return;
      }
      res.json(await getAccessible(req.user, id));
    });
  });
}
