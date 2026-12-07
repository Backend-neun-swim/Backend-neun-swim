import { config } from './config.js';
import { withTransaction } from './db.js';
import { createTransaction } from './midtrans.js';
import { syncFromMidtrans } from './payments.js';
import * as repo from './repo.js';
import { ApiError, todayJakarta } from './util.js';
import { validateForm } from './validation.js';

/**
 * Membuat pendaftaran (status menunggu pembayaran, batas 1x24 jam) lalu menyiapkan token Midtrans.
 * Bila Midtrans gagal, pendaftaran tetap tersimpan dan token dibuat ulang saat "Bayar sekarang".
 */
export async function createRegistration(user, body) {
  const form = validateForm(body);
  const deadline = new Date(Date.now() + config.paymentWindowHours * 3600 * 1000);
  const year = todayJakarta().slice(0, 4);

  const id = await withTransaction(async (client) => {
    const n = await repo.nextNumber(client);
    const regNumber = `NSRS-${year}-${String(n).padStart(6, '0')}`;
    return repo.insertRegistration(client, {
      regNumber, userId: user.id, form, fee: config.registrationFee, deadline,
    });
  });

  await ensureSnapToken(await repo.findById(id));
  return repo.findById(id);
}

export const listMine = (user) => repo.listByUser(user.id);

/** Pemilik atau admin saja; selain itu dianggap tidak ditemukan agar ID tidak bisa ditebak. */
export async function getAccessible(user, id) {
  const reg = Number.isInteger(id) ? await repo.findById(id) : null;
  if (!reg || (user.role !== 'ADMIN' && reg.userId !== user.id)) {
    throw new ApiError(404, 'Pendaftaran tidak ditemukan.');
  }
  return reg;
}

/** Menyiapkan (atau memakai ulang) token Snap selama masih dalam batas waktu bayar. */
export async function preparePayment(user, id) {
  let reg = await getAccessible(user, id);
  if (!reg.payable) {
    throw new ApiError(
      409,
      reg.status === 'PAID'
        ? 'Pendaftaran ini sudah lunas.'
        : 'Batas waktu pembayaran sudah lewat. Silakan buat pendaftaran baru.'
    );
  }
  if (!reg.snapToken) {
    await ensureSnapToken(reg);
    reg = await repo.findById(id);
    if (!reg.snapToken) throw new ApiError(502, 'Gagal menyiapkan pembayaran. Coba lagi sebentar lagi.');
  }
  return reg;
}

/** Menyelaraskan status dengan Midtrans (dipakai setelah pengguna selesai membayar). */
export async function syncRegistration(user, id) {
  let reg = await getAccessible(user, id);
  if (reg.status !== 'PAID') {
    await syncFromMidtrans(reg);
    reg = await repo.findById(id);
  }
  return reg;
}

async function ensureSnapToken(reg) {
  if (!reg || reg.snapToken) return;
  try {
    const minutes = Math.max(1, Math.floor((reg.paymentDeadline.getTime() - Date.now()) / 60000));
    const snap = await createTransaction({
      orderId: reg.regNumber,
      amount: reg.feeAmount,
      customerName: reg.userName,
      email: reg.userEmail,
      phone: reg.phone,
      expiryMinutes: minutes,
      finishUrl: `${config.landingUrl}/akun`,
    });
    await repo.saveSnap(reg.id, snap.token, snap.redirectUrl);
  } catch (e) {
    console.warn(`Token pembayaran untuk ${reg.regNumber} belum dapat dibuat: ${e.message}`);
  }
}
