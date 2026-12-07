import { corsHandler } from './_cors.js';

export default async function handler(req, res) {
  corsHandler(req, res, () => {
    if (req.method !== 'GET') {
      res.status(405).json({ message: 'Method not allowed.' });
      return;
    }
    res.json({ status: 'UP' });
  });
}
