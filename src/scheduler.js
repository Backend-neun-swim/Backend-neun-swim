import { syncFromMidtrans } from './payments.js';
import * as repo from './repo.js';

/** Menandai pendaftaran yang tidak dibayar dalam 1x24 jam sebagai kedaluwarsa (dicek tiap menit). */
export function startExpiryScheduler() {
  let running = false;

  const run = async () => {
    if (running) return;
    running = true;
    try {
      for (const reg of await repo.findOverduePending()) {
        // Cek ke Midtrans dulu agar pembayaran menit terakhir (atau webhook yang terlewat) tidak hilang.
        await syncFromMidtrans(reg);
        if (await repo.setStatusIfPending(reg.id, 'EXPIRED')) {
          console.log(`Pendaftaran ${reg.regNumber} kedaluwarsa (tidak dibayar dalam batas waktu)`);
        }
      }
    } catch (e) {
      console.error('Penjadwal kedaluwarsa gagal:', e.message);
    } finally {
      running = false;
    }
  };

  const first = setTimeout(run, 30_000);
  const timer = setInterval(run, 60_000);
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}
