import { createApp } from './app.js';
import { assertConfig, config } from './config.js';
import { migrate, pool } from './db.js';
import { startExpiryScheduler } from './scheduler.js';

assertConfig();
if (config.googleClientIds.length === 0) {
  console.warn('GOOGLE_CLIENT_IDS kosong: login Google akan ditolak sampai dikonfigurasi.');
}
if (!config.midtrans.serverKey) {
  console.warn('MIDTRANS_SERVER_KEY kosong: pembayaran belum dapat dibuat.');
}

await migrate();

const app = createApp();
const server = app.listen(config.port, () => {
  console.log(`Neun backend berjalan di http://localhost:${config.port}`);
});
const stopScheduler = startExpiryScheduler();

async function shutdown() {
  stopScheduler();
  server.close(async () => {
    await pool.end().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
