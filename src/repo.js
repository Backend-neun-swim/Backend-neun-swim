import { query } from './db.js';
import { GENDERS, LEVELS, PROGRAMS, STATUS_LABELS, escapeLike } from './util.js';

const SELECT = `
  SELECT r.id, r.reg_number, r.user_id, u.email AS user_email, u.name AS user_name,
         r.participant_name, r.birth_date, r.gender, r.phone, r.address, r.program,
         r.swim_level, r.emergency_name, r.emergency_phone, r.medical_notes,
         r.fee_amount, r.status, r.payment_deadline, r.created_at, r.paid_at,
         p.payment_type, p.snap_token, p.redirect_url
    FROM registration r
    JOIN app_user u ON u.id = r.user_id
    LEFT JOIN payment p ON p.registration_id = r.id`;

/** Baris database -> objek yang dikirim API (camelCase + label + flag payable). */
export function mapRegistration(row) {
  const deadline = row.payment_deadline;
  return {
    id: row.id,
    regNumber: row.reg_number,
    userId: row.user_id,
    userEmail: row.user_email,
    userName: row.user_name,
    participantName: row.participant_name,
    birthDate: row.birth_date,
    gender: row.gender,
    genderLabel: GENDERS[row.gender] ?? row.gender,
    phone: row.phone,
    address: row.address,
    program: row.program,
    programLabel: PROGRAMS[row.program] ?? row.program,
    swimLevel: row.swim_level,
    swimLevelLabel: LEVELS[row.swim_level] ?? row.swim_level,
    emergencyName: row.emergency_name,
    emergencyPhone: row.emergency_phone,
    medicalNotes: row.medical_notes,
    feeAmount: row.fee_amount,
    status: row.status,
    statusLabel: STATUS_LABELS[row.status] ?? row.status,
    payable: row.status === 'PENDING_PAYMENT' && deadline > new Date(),
    paymentDeadline: deadline,
    createdAt: row.created_at,
    paidAt: row.paid_at,
    paymentType: row.payment_type,
    snapToken: row.snap_token,
    redirectUrl: row.redirect_url,
  };
}

// ---------- pengguna ----------

/** Buat akun saat login pertama; perbarui profil + role pada login berikutnya. */
export async function upsertUser({ sub, email, name, picture, role }) {
  const { rows } = await query(
    `INSERT INTO app_user (google_sub, email, name, picture_url, role)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (google_sub) DO UPDATE
        SET email = EXCLUDED.email, name = EXCLUDED.name, picture_url = EXCLUDED.picture_url,
            role = EXCLUDED.role, last_login_at = now()
     RETURNING id, google_sub, email, name, picture_url, role`,
    [sub, email, name, picture ?? null, role]
  );
  const u = rows[0];
  return { id: u.id, googleSub: u.google_sub, email: u.email, name: u.name, pictureUrl: u.picture_url, role: u.role };
}

// ---------- pendaftaran ----------

export async function insertRegistration(client, { regNumber, userId, form, fee, deadline }) {
  const { rows } = await client.query(
    `INSERT INTO registration
       (reg_number, user_id, participant_name, birth_date, gender, phone, address, program,
        swim_level, emergency_name, emergency_phone, medical_notes, fee_amount, status, payment_deadline)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'PENDING_PAYMENT',$14)
     RETURNING id`,
    [
      regNumber, userId, form.participantName, form.birthDate, form.gender, form.phone, form.address,
      form.program, form.swimLevel, form.emergencyName, form.emergencyPhone, form.medicalNotes, fee, deadline,
    ]
  );
  const id = rows[0].id;
  await client.query('INSERT INTO payment (registration_id, order_id, gross_amount) VALUES ($1, $2, $3)', [
    id, regNumber, fee,
  ]);
  return id;
}

export async function nextNumber(client) {
  const { rows } = await client.query("SELECT nextval('registration_number_seq') AS n");
  return rows[0].n;
}

export async function findById(id) {
  const { rows } = await query(`${SELECT} WHERE r.id = $1`, [id]);
  return rows[0] ? mapRegistration(rows[0]) : null;
}

export async function findByRegNumber(regNumber) {
  const { rows } = await query(`${SELECT} WHERE r.reg_number = $1`, [regNumber]);
  return rows[0] ? mapRegistration(rows[0]) : null;
}

export async function listByUser(userId) {
  const { rows } = await query(`${SELECT} WHERE r.user_id = $1 ORDER BY r.created_at DESC, r.id DESC`, [userId]);
  return rows.map(mapRegistration);
}

function searchClause(q, params) {
  if (!q || !q.trim()) return '';
  params.push(`%${escapeLike(q.trim())}%`);
  const p = `$${params.length}`;
  return ` AND (r.participant_name ILIKE ${p} OR r.reg_number ILIKE ${p} OR u.email ILIKE ${p} OR r.phone ILIKE ${p})`;
}

export async function search(filter, q, limit, offset) {
  const params = [];
  let sql = `${SELECT} WHERE 1 = 1${filter.sql}${searchClause(q, params)}`;
  params.push(limit, offset);
  sql += ` ORDER BY r.created_at DESC, r.id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`;
  const { rows } = await query(sql, params);
  return rows.map(mapRegistration);
}

export async function count(filter, q) {
  const params = [];
  const sql = `SELECT COUNT(*) AS n FROM registration r JOIN app_user u ON u.id = r.user_id
               WHERE 1 = 1${filter.sql}${searchClause(q, params)}`;
  const { rows } = await query(sql, params);
  return rows[0].n;
}

/** Semua baris untuk laporan/ekspor, urut dari yang paling awal mendaftar. */
export async function listForReport(filter) {
  const { rows } = await query(`${SELECT} WHERE 1 = 1${filter.sql} ORDER BY r.created_at ASC, r.id ASC`);
  return rows.map(mapRegistration);
}

export async function summary() {
  const { rows } = await query(
    'SELECT status, COUNT(*) AS cnt, COALESCE(SUM(fee_amount), 0)::bigint AS amt FROM registration GROUP BY status'
  );
  const s = { total: 0, paid: 0, unpaid: 0, expired: 0, paidAmount: 0, unpaidAmount: 0 };
  for (const r of rows) {
    s.total += r.cnt;
    if (r.status === 'PAID') {
      s.paid += r.cnt;
      s.paidAmount += r.amt;
    } else if (r.status === 'PENDING_PAYMENT') {
      s.unpaid += r.cnt;
      s.unpaidAmount += r.amt;
    } else {
      s.expired += r.cnt;
    }
  }
  return s;
}

/** Pendaftaran yang belum dibayar tetapi sudah lewat batas waktu. */
export async function findOverduePending() {
  const { rows } = await query(`${SELECT} WHERE r.status = 'PENDING_PAYMENT' AND r.payment_deadline < now()`);
  return rows.map(mapRegistration);
}

/** Tandai lunas. true hanya bila status benar-benar berubah (idempoten). */
export async function markPaid(id) {
  const r = await query(
    `UPDATE registration SET status = 'PAID', paid_at = COALESCE(paid_at, now())
      WHERE id = $1 AND status <> 'PAID'`,
    [id]
  );
  return r.rowCount > 0;
}

/** Ubah status hanya bila masih menunggu pembayaran (tidak menimpa PAID). */
export async function setStatusIfPending(id, status) {
  const r = await query(
    "UPDATE registration SET status = $1 WHERE id = $2 AND status = 'PENDING_PAYMENT'",
    [status, id]
  );
  return r.rowCount > 0;
}

// ---------- pembayaran ----------

export async function saveSnap(registrationId, token, redirectUrl) {
  await query(
    'UPDATE payment SET snap_token = $1, redirect_url = $2, updated_at = now() WHERE registration_id = $3',
    [token, redirectUrl, registrationId]
  );
}

export async function updatePaymentFromNotification(orderId, { status, paymentType, transactionId, raw }) {
  await query(
    `UPDATE payment
        SET status = COALESCE($1, status), payment_type = COALESCE($2, payment_type),
            transaction_id = COALESCE($3, transaction_id), raw_notification = $4, updated_at = now()
      WHERE order_id = $5`,
    [status ?? null, paymentType ?? null, transactionId ?? null, raw, orderId]
  );
}
