import { corsHandler } from './_cors.js';
import { attachUser } from '../src/auth.js';
import { preparePayment, syncRegistration } from '../src/service.js';
import { getAccessible } from '../src/service.js';
import { generateReceipt, sendFile } from '../src/receipt.js';

export default async function handler(req, res) {
  corsHandler(req, res, async () => {
    const id = Number(req.query.id);
    const action = req.query.action;
    if (!id) {
      res.status(400).json({ message: 'ID tidak valid.' });
      return;
    }
    attachUser(req, res, async () => {
      if (!req.user) {
        res.status(401).json({ message: 'Silakan login terlebih dahulu.' });
        return;
      }
      if (req.method === 'POST' && action === 'pay') {
        res.json(await preparePayment(req.user, id));
      } else if (req.method === 'POST' && action === 'sync') {
        res.json(await syncRegistration(req.user, id));
      } else if (req.method === 'GET' && action === 'receipt') {
        const reg = await getAccessible(req.user, id);
        if (reg.status !== 'PAID') {
          res.status(409).json({ message: 'Bukti tersedia setelah pembayaran lunas.' });
          return;
        }
        sendFile(res, await generateReceipt(reg), 'application/pdf', `Bukti-${reg.regNumber}.pdf`);
      } else {
        res.status(405).json({ message: 'Method not allowed.' });
      }
    });
  });
}
