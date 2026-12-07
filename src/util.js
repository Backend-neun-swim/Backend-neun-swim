export class ApiError extends Error {
  constructor(status, message, fieldErrors = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export const GENDERS = { MALE: 'Laki-laki', FEMALE: 'Perempuan' };

export const PROGRAMS = {
  KIDS: 'Anak (6-12 tahun)',
  TEENS: 'Remaja (13-17 tahun)',
  ADULT: 'Dewasa (18 tahun ke atas)',
  PRIVATE: 'Kelas Privat',
};

export const LEVELS = {
  BEGINNER: 'Pemula (belum bisa berenang)',
  INTERMEDIATE: 'Menengah (bisa berenang dasar)',
  ADVANCED: 'Mahir (menyempurnakan teknik)',
};

export const STATUS_LABELS = {
  PENDING_PAYMENT: 'Menunggu Pembayaran',
  PAID: 'Lunas',
  EXPIRED: 'Kedaluwarsa',
  CANCELLED: 'Dibatalkan',
};

/** Filter laporan admin. Potongan SQL bersifat tetap (bukan input pengguna). */
export const REPORT_FILTERS = {
  ALL: { label: 'Semua Pendaftar', sql: '' },
  PAID: { label: 'Sudah Membayar', sql: " AND r.status = 'PAID'" },
  UNPAID: { label: 'Belum Membayar', sql: " AND r.status = 'PENDING_PAYMENT'" },
  EXPIRED: { label: 'Kedaluwarsa / Dibatalkan', sql: " AND r.status IN ('EXPIRED', 'CANCELLED')" },
};

export function parseFilter(value) {
  const key = String(value ?? 'ALL').trim().toUpperCase() || 'ALL';
  if (!Object.hasOwn(REPORT_FILTERS, key)) {
    throw new ApiError(400, `Jenis laporan tidak dikenal: ${value}`);
  }
  return { key, ...REPORT_FILTERS[key] };
}

// ---------- format tampilan (zona waktu WIB) ----------

const ZONE = 'Asia/Jakarta';

export function money(amount) {
  return `Rp${Number(amount).toLocaleString('id-ID')}`;
}

export function dateTime(value) {
  if (!value) return '-';
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: ZONE,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(value))
      .map((p) => [p.type, p.value])
  );
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute} WIB`;
}

/** Tanggal 'YYYY-MM-DD' -> 'DD/MM/YYYY'. */
export function dateOnly(value) {
  if (!value) return '-';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(value);
}

export function todayJakarta() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONE }).format(new Date());
}

export function orDash(s) {
  return s === null || s === undefined || String(s).trim() === '' ? '-' : String(s);
}

export function escapeLike(s) {
  return String(s).replace(/[\\%_]/g, '\\$&');
}
