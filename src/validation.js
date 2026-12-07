import { ApiError, GENDERS, LEVELS, PROGRAMS, todayJakarta } from './util.js';

const PHONE = /^[0-9+\-\s]{8,20}$/;

function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Memvalidasi formulir pendaftaran. Melempar ApiError(400) berisi fieldErrors bila ada yang salah. */
export function validateForm(body) {
  const b = body && typeof body === 'object' ? body : {};
  const str = (k) => (typeof b[k] === 'string' ? b[k].trim() : '');
  const errors = {};

  const v = {
    participantName: str('participantName'),
    birthDate: str('birthDate'),
    gender: str('gender'),
    phone: str('phone'),
    address: str('address'),
    program: str('program'),
    swimLevel: str('swimLevel'),
    emergencyName: str('emergencyName'),
    emergencyPhone: str('emergencyPhone'),
    medicalNotes: str('medicalNotes') || null,
  };

  if (!v.participantName) errors.participantName = 'Nama peserta wajib diisi';
  else if (v.participantName.length > 150) errors.participantName = 'Nama terlalu panjang (maks 150 karakter)';

  if (!v.birthDate) errors.birthDate = 'Tanggal lahir wajib diisi';
  else if (!validDate(v.birthDate) || v.birthDate >= todayJakarta()) errors.birthDate = 'Tanggal lahir tidak valid';

  if (!v.gender) errors.gender = 'Jenis kelamin wajib dipilih';
  else if (!Object.hasOwn(GENDERS, v.gender)) errors.gender = 'Jenis kelamin tidak valid';

  if (!v.phone) errors.phone = 'Nomor telepon wajib diisi';
  else if (!PHONE.test(v.phone)) errors.phone = 'Nomor telepon tidak valid';

  if (!v.address) errors.address = 'Alamat wajib diisi';
  else if (v.address.length > 500) errors.address = 'Alamat terlalu panjang (maks 500 karakter)';

  if (!v.program) errors.program = 'Program wajib dipilih';
  else if (!Object.hasOwn(PROGRAMS, v.program)) errors.program = 'Program tidak valid';

  if (!v.swimLevel) errors.swimLevel = 'Level renang wajib dipilih';
  else if (!Object.hasOwn(LEVELS, v.swimLevel)) errors.swimLevel = 'Level renang tidak valid';

  if (!v.emergencyName) errors.emergencyName = 'Nama kontak darurat wajib diisi';
  else if (v.emergencyName.length > 150) errors.emergencyName = 'Nama terlalu panjang (maks 150 karakter)';

  if (!v.emergencyPhone) errors.emergencyPhone = 'Telepon kontak darurat wajib diisi';
  else if (!PHONE.test(v.emergencyPhone)) errors.emergencyPhone = 'Nomor telepon kontak darurat tidak valid';

  if (v.medicalNotes && v.medicalNotes.length > 1000) errors.medicalNotes = 'Catatan terlalu panjang (maks 1000 karakter)';

  if (Object.keys(errors).length > 0) {
    throw new ApiError(400, 'Data yang dikirim belum valid.', errors);
  }
  return v;
}
