import { sendReceipt } from './mail.js';
import { getStatus } from './midtrans.js';
import * as repo from './repo.js';

/** Dipanggil dari webhook setelah signature terverifikasi. */
export async function handleNotification(n) {
  const orderId = n?.order_id;
  if (!orderId) return;
  const reg = await repo.findByRegNumber(String(orderId));
  if (!reg) {
    console.warn(`Notifikasi Midtrans untuk order tak dikenal: ${orderId}`);
    return;
  }
  await apply(reg, n);
}

/** Menarik status terkini dari Midtrans (bila webhook terlambat/terlewat). */
export async function syncFromMidtrans(reg) {
  try {
    const status = await getStatus(reg.regNumber);
    if (status) await apply(reg, status);
  } catch (e) {
    console.warn(`Sinkronisasi status ${reg.regNumber} gagal: ${e.message}`);
  }
}

async function apply(reg, n) {
  // Nominal harus sama dengan biaya pendaftaran.
  const gross = Number(n.gross_amount);
  if (Number.isFinite(gross) && Math.abs(gross - reg.feeAmount) > 0.001) {
    console.warn(`Nominal tidak cocok untuk ${reg.regNumber}: ${gross} != ${reg.feeAmount}`);
    return;
  }

  await repo.updatePaymentFromNotification(reg.regNumber, {
    status: n.transaction_status,
    paymentType: n.payment_type,
    transactionId: n.transaction_id,
    raw: JSON.stringify(n),
  });

  const status = n.transaction_status;
  const fraud = n.fraud_status;
  switch (status) {
    case 'settlement':
      await markPaid(reg);
      break;
    case 'capture':
      if (!fraud || fraud === 'accept') await markPaid(reg);
      break;
    case 'expire':
      await repo.setStatusIfPending(reg.id, 'EXPIRED');
      break;
    case 'cancel':
    case 'deny':
    case 'failure':
      await repo.setStatusIfPending(reg.id, 'CANCELLED');
      break;
    default:
      // pending, refund, dll: tidak mengubah status pendaftaran
      break;
  }
}

/** Pembayaran yang masuk tetap dihormati walau pendaftaran sempat ditandai kedaluwarsa. */
async function markPaid(reg) {
  if (await repo.markPaid(reg.id)) {
    console.log(`Pendaftaran ${reg.regNumber} lunas`);
    const fresh = await repo.findById(reg.id);
    if (fresh) sendReceipt(fresh); // tanpa await: pengiriman email tidak menahan webhook
  }
}
