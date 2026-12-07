import { corsHandler } from '../../../_cors.js';
import { verifySignature } from '../../../src/signature.js';
import { handleNotification } from '../../../src/payments.js';

export default async function handler(req, res) {
  corsHandler(req, res, async () => {
    if (req.method !== 'POST') {
      res.status(405).json({ message: 'Method not allowed.' });
      return;
    }
    try {
      if (!verifySignature(req.body, 'unused')) {
        res.status(403).json({ message: 'Signature tidak valid.' });
        return;
      }
      await handleNotification(req.body);
      res.json({ ok: true });
    } catch (e) {
      res.status(e.status || 500).json({ message: e.message || 'Notifikasi gagal.' });
    }
  });
}
