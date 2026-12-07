import { corsHandler } from './_cors.js';
import { config } from '../src/config.js';
import { PROGRAMS, LEVELS, GENDERS } from '../src/util.js';

const options = (map) => Object.entries(map).map(([value, label]) => ({ value, label }));

export default async function handler(req, res) {
  corsHandler(req, res, async () => {
    if (req.method !== 'GET') {
      res.status(405).json({ message: 'Method not allowed.' });
      return;
    }
    const { production, clientKey } = config.midtrans;
    res.json({
      registrationFee: config.registrationFee,
      paymentWindowHours: config.paymentWindowHours,
      midtransClientKey: clientKey,
      snapScriptUrl: production ? 'https://app.midtrans.com/snap/snap.js' : 'https://app.sandbox.midtrans.com/snap/snap.js',
      programs: options(PROGRAMS),
      levels: options(LEVELS),
      genders: options(GENDERS),
    });
  });
}
