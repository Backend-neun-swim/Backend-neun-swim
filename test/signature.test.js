import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeSignature, verifySignature } from '../src/signature.js';

const KEY = 'SB-Mid-server-test';
const EXPECTED =
  'a14a40841c39c654fc54b22924163d0976717a6991f0ff2e18cc0161352e4dc137d50823f82f8677d8292ae922f8052bbc51d8ea4968cf2c9c8bdd0d521010ea';

test('signature = SHA512(order_id + status_code + gross_amount + serverKey)', () => {
  assert.equal(computeSignature('NSRS-2026-000001', '200', '150000.00', KEY), EXPECTED);
});

test('menerima notifikasi valid dan menolak yang dimanipulasi', () => {
  const valid = {
    order_id: 'NSRS-2026-000001', status_code: '200', gross_amount: '150000.00', signature_key: EXPECTED,
  };
  assert.equal(verifySignature(valid, KEY), true);
  assert.equal(verifySignature({ ...valid, gross_amount: '1.00' }, KEY), false);
  assert.equal(verifySignature(valid, 'kunci-lain'), false);
  assert.equal(verifySignature({ ...valid, signature_key: undefined }, KEY), false);
  assert.equal(verifySignature(null, KEY), false);
  assert.equal(verifySignature(valid, ''), false);
});
