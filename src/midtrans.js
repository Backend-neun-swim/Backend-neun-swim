import { config } from './config.js';

const { serverKey, production } = config.midtrans;
const SNAP_URL = production ? 'https://app.midtrans.com/snap/v1' : 'https://app.sandbox.midtrans.com/snap/v1';
const CORE_URL = production ? 'https://api.midtrans.com/v2' : 'https://api.sandbox.midtrans.com/v2';

function headers() {
  return {
    Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString('base64')}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
}

/**
 * Membuat transaksi Snap. order_id = nomor pendaftaran; kedaluwarsa mengikuti sisa waktu bayar.
 * Mengembalikan { token, redirectUrl }.
 */
export async function createTransaction({ orderId, amount, customerName, email, phone, expiryMinutes, finishUrl }) {
  if (!serverKey) throw new Error('MIDTRANS_SERVER_KEY belum dikonfigurasi.');
  const body = {
    transaction_details: { order_id: orderId, gross_amount: amount },
    item_details: [{ id: 'REGISTRATION', price: amount, quantity: 1, name: 'Biaya Pendaftaran Neun Swimming' }],
    customer_details: { first_name: customerName, email, phone },
    expiry: { unit: 'minutes', duration: Math.max(1, expiryMinutes) },
    callbacks: { finish: finishUrl },
  };
  const res = await fetch(`${SNAP_URL}/transactions`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) {
    console.warn(`Midtrans menolak transaksi ${orderId}: ${res.status} ${JSON.stringify(data)}`);
    throw new Error('Midtrans menolak pembuatan transaksi.');
  }
  return { token: data.token, redirectUrl: data.redirect_url ?? null };
}

/** Status transaksi dari Midtrans; null bila belum ada/gagal. */
export async function getStatus(orderId) {
  if (!serverKey) return null;
  const res = await fetch(`${CORE_URL}/${encodeURIComponent(orderId)}/status`, {
    headers: headers(),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  // Midtrans membalas 200 dengan status_code "404" bila order belum ada.
  return data && data.transaction_status ? data : null;
}
