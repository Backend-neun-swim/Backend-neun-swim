import { corsHandler } from '../_cors.js';
import { attachUser, requireAuth } from '../src/auth.js';
import { createRegistration, listMine } from '../src/service.js';

export default async function handler(req, res) {
  corsHandler(req, res, async () => {
    attachUser(req, res, async () => {
      if (!req.user) {
        res.status(401).json({ message: 'Silakan login terlebih dahulu.' });
        return;
      }
      if (req.method === 'GET') {
        res.json(await listMine(req.user));
      } else if (req.method === 'POST') {
        res.status(201).json(await createRegistration(req.user, req.body));
      } else {
        res.status(405).json({ message: 'Method not allowed.' });
      }
    });
  });
}
