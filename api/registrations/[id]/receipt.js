import { corsHandler } from '../../../_cors.js';
import { attachUser, requireAuth } from '../../../src/auth.js';
import { getAccessible } from '../../../src/service.js';
import { generateReceipt, sendFile } from '../../../src/receipt.js';

const parseId = (v) => (/^\d{1,15}$/.test(v) ? Number(v) : NaN);

export default async function handler(req, res) {
  corsHandler(req, res, async () => {
    if (req.method !== 'GET') {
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
      const reg = await getAccessible(req.user, id);
      if (reg.status !== 'PAID') {
        res.status(409).json({ message: 'Bukti tersedia setelah pembayaran lunas.' });
        return;
      }
      sendFile(res, await generateReceipt(reg), 'application/pdf', `Bukti-${reg.regNumber}.pdf`);
    });
  });
}
