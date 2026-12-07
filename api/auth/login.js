import { corsHandler } from '../_cors.js';
import { loginWithPassword } from '../src/auth.js';

export default async function handler(req, res) {
  corsHandler(req, res, async () => {
    if (req.method !== 'POST') {
      res.status(405).json({ message: 'Method not allowed.' });
      return;
    }
    try {
      res.json(await loginWithPassword(req.body?.email, req.body?.password));
    } catch (e) {
      res.status(e.status || 500).json({ message: e.message || 'Login gagal.', fieldErrors: {} });
    }
  });
}
