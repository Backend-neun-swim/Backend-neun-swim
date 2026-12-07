import { buildPdf, BRAND } from './pdf.js';
import { dateOnly, dateTime, money, orDash } from './util.js';

const LEFT = 48;
const LABEL_W = 150;
const VALUE_X = 210;
const VALUE_W = 337;

/** PDF "Bukti Pendaftaran & Pembayaran" untuk pendaftaran berstatus lunas. */
export function generateReceipt(r) {
  return buildPdf({ size: 'A4', margin: LEFT }, (doc) => {
    doc.font('Helvetica-Bold').fontSize(11).fillColor(BRAND).text('NEUN SWIMMING REGISTRATION SYSTEM', LEFT, 48);
    doc.font('Helvetica-Bold').fontSize(20).fillColor('#111827').text('Bukti Pendaftaran & Pembayaran', LEFT, doc.y + 4);
    doc.font('Helvetica-Bold').fontSize(12).fillColor('#15803d').text('STATUS: LUNAS', LEFT, doc.y + 8);

    let y = doc.y + 18;

    const section = (title, rows) => {
      doc.font('Helvetica-Bold').fontSize(12).fillColor(BRAND).text(title, LEFT, y);
      y = doc.y + 6;
      for (const [label, value] of rows) {
        const text = orDash(value);
        doc.font('Helvetica').fontSize(11);
        const h = Math.max(doc.heightOfString(text, { width: VALUE_W }), 14);
        if (y + h + 12 > 780) {
          doc.addPage();
          y = 48;
        }
        doc.font('Helvetica').fontSize(10).fillColor('#6b7280').text(label, LEFT, y + 1, { width: LABEL_W });
        doc.font('Helvetica').fontSize(11).fillColor('#111827').text(text, VALUE_X, y, { width: VALUE_W });
        y += h + 6;
        doc.moveTo(LEFT, y - 2).lineTo(LEFT + 499, y - 2).strokeColor('#e5e7eb').lineWidth(0.7).stroke();
      }
      y += 12;
    };

    section('Data Pendaftaran', [
      ['No. Pendaftaran', r.regNumber],
      ['Tanggal Daftar', dateTime(r.createdAt)],
      ['Nama Peserta', r.participantName],
      ['Tanggal Lahir', dateOnly(r.birthDate)],
      ['Jenis Kelamin', r.genderLabel],
      ['Telepon', r.phone],
      ['Alamat', r.address],
      ['Program', r.programLabel],
      ['Level Renang', r.swimLevelLabel],
      ['Kontak Darurat', `${r.emergencyName} (${r.emergencyPhone})`],
      ['Catatan Kesehatan', r.medicalNotes],
      ['Akun Pendaftar', `${r.userName} <${r.userEmail}>`],
    ]);

    section('Pembayaran', [
      ['Keterangan', 'Biaya administrasi pendaftaran'],
      ['Total Dibayar', money(r.feeAmount)],
      ['Metode', r.paymentType],
      ['Dibayar Pada', dateTime(r.paidAt)],
      ['Order ID', r.regNumber],
    ]);

    doc.font('Helvetica').fontSize(9).fillColor('#6b7280').text(
      `Dokumen ini dibuat otomatis oleh sistem dan sah tanpa tanda tangan. Dicetak ${dateTime(new Date())}.`,
      LEFT, y, { width: 499 }
    );
  });
}

/** Set response headers and send a file buffer (PDF/XLSX). */
export function sendFile(res, buffer, type, fileName) {
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.setHeader('Content-Length', buffer.length);
  res.setHeader('Cache-Control', 'no-store');
  res.end(buffer);
}
