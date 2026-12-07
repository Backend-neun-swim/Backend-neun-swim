import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, dateOnly, escapeLike, money, parseFilter } from '../src/util.js';
import { validateForm } from '../src/validation.js';

const valid = {
  participantName: '  Budi Santoso ',
  birthDate: '2015-04-20',
  gender: 'MALE',
  phone: '081234567890',
  address: 'Jl. Melati No. 1',
  program: 'KIDS',
  swimLevel: 'BEGINNER',
  emergencyName: 'Siti',
  emergencyPhone: '+62 812-3456-7890',
  medicalNotes: '',
};

test('formulir valid dirapikan (trim, catatan kosong -> null)', () => {
  const v = validateForm(valid);
  assert.equal(v.participantName, 'Budi Santoso');
  assert.equal(v.medicalNotes, null);
});

test('formulir kosong menghasilkan fieldErrors untuk semua kolom wajib', () => {
  assert.throws(
    () => validateForm({}),
    (e) =>
      e instanceof ApiError &&
      e.status === 400 &&
      ['participantName', 'birthDate', 'gender', 'phone', 'address', 'program', 'swimLevel', 'emergencyName', 'emergencyPhone'].every(
        (k) => k in e.fieldErrors
      )
  );
});

test('tanggal lahir di masa depan, tanggal fiktif, enum dan telepon salah ditolak', () => {
  const errs = (patch) => {
    try {
      validateForm({ ...valid, ...patch });
      return {};
    } catch (e) {
      return e.fieldErrors;
    }
  };
  assert.ok('birthDate' in errs({ birthDate: '2999-01-01' }));
  assert.ok('birthDate' in errs({ birthDate: '2015-02-31' }));
  assert.ok('gender' in errs({ gender: 'X' }));
  assert.ok('program' in errs({ program: 'HACK' }));
  assert.ok('phone' in errs({ phone: 'abc' }));
  assert.ok('medicalNotes' in errs({ medicalNotes: 'x'.repeat(1001) }));
});

test('format uang, tanggal, filter laporan, dan escape LIKE', () => {
  assert.equal(money(150000), 'Rp150.000');
  assert.equal(dateOnly('2015-04-20'), '20/04/2015');
  assert.equal(parseFilter('paid').key, 'PAID');
  assert.equal(parseFilter(undefined).key, 'ALL');
  assert.throws(() => parseFilter('DROP TABLE'), ApiError);
  assert.equal(escapeLike('50%_a\\b'), '50\\%\\_a\\\\b');
});
