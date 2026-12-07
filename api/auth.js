import { corsHandler } from './_cors.js';
import { loginWithPassword, loginWithGoogle } from '../src/auth.js';

export default async function handler(req, res) {
  corsHandler(req, res, async () => {
    if (req.method !== 'POST') {
      res.status(405).json({ message: 'Method not allowed.' });
      return;
    }
    const { credential, email, password } = req.body || {};
    try {
      if (credential) {
        res.json(await loginWithGoogle(credential));
      } else if (email && password) {
        res.json(await loginWithPassword(email, password));
      } else {
        res.status(400).json({ message: 'Email dan password wajib diisi.', fieldErrors: {} });
      }
    } catch (e) {
      res.status(e.status || 500).json({ message: e.message || 'Login gagal.', fieldErrors: {} });
    }
  });
}
