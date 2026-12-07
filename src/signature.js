import crypto from 'node:crypto';

/** signature_key Midtrans = SHA512(order_id + status_code + gross_amount + ServerKey). */
export function computeSignature(orderId, statusCode, grossAmount, serverKey) {
  return crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest('hex');
}

/** Memverifikasi notifikasi Midtrans dengan perbandingan waktu-konstan. */
export function verifySignature(notification, serverKey) {
  if (!notification || typeof notification !== 'object' || !serverKey) return false;
  const { order_id, status_code, gross_amount, signature_key } = notification;
  if (
    [order_id, status_code, gross_amount, signature_key].some(
      (v) => v === undefined || v === null || v === ''
    )
  ) {
    return false;
  }
  const expected = Buffer.from(computeSignature(order_id, status_code, gross_amount, serverKey));
  const actual = Buffer.from(String(signature_key).toLowerCase());
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}
