import ExcelJS from 'exceljs';
import { BRAND, buildPdf, fit } from './pdf.js';
import { dateOnly, dateTime, money, orDash } from './util.js';

// ---------- Excel ----------

const XLSX_COLUMNS = [
  ['No', 6], ['No. Pendaftaran', 20], ['Nama Peserta', 28], ['Tgl Lahir', 12], ['Jenis Kelamin', 14],
  ['Program', 26], ['Level', 28], ['Telepon', 16], ['Nama Akun', 24], ['Email Akun', 32],
  ['Biaya (Rp)', 14], ['Status', 22], ['Batas Bayar', 20], ['Tgl Daftar', 20], ['Tgl Bayar', 20], ['Metode Bayar', 16],
];

export async function exportExcel(title, rows) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Neun Swimming Registration System';
  const ws = wb.addWorksheet('Pendaftaran', { views: [{ state: 'frozen', ySplit: 4 }] });

  ws.getCell('A1').value = `Neun Swimming Registration System - ${title}`;
  ws.getCell('A1').font = { bold: true, size: 13 };
  ws.getCell('A2').value = `Dibuat: ${dateTime(new Date())}`;

  const header = ws.getRow(4);
  XLSX_COLUMNS.forEach(([name, width], i) => {
    const cell = header.getCell(i + 1);
    cell.value = name;
    cell.font = { bold: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBFD9EC' } };
    ws.getColumn(i + 1).width = width;
  });

  let paidTotal = 0;
  rows.forEach((r, i) => {
    const row = ws.getRow(5 + i);
    [
      i + 1, r.regNumber, r.participantName, dateOnly(r.birthDate), r.genderLabel, r.programLabel,
      r.swimLevelLabel, r.phone, r.userName, r.userEmail, r.feeAmount, r.statusLabel,
      dateTime(r.paymentDeadline), dateTime(r.createdAt), dateTime(r.paidAt), orDash(r.paymentType),
    ].forEach((v, c) => {
      row.getCell(c + 1).value = v;
    });
    row.getCell(11).numFmt = '#,##0';
    if (r.status === 'PAID') paidTotal += r.feeAmount;
  });

  const end = 5 + rows.length + 1;
  ws.getCell(`B${end}`).value = 'Jumlah data';
  ws.getCell(`C${end}`).value = rows.length;
  ws.getCell(`B${end + 1}`).value = 'Total lunas (Rp)';
  ws.getCell(`C${end + 1}`).value = paidTotal;
  ws.getCell(`C${end + 1}`).numFmt = '#,##0';
  ws.getCell(`B${end}`).font = ws.getCell(`B${end + 1}`).font = { bold: true };

  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ---------- PDF ----------

const PDF_COLUMNS = [
  ['No', 24, 'center'], ['No. Pendaftaran', 96, 'left'], ['Nama Peserta', 112, 'left'], ['Program', 96, 'left'],
  ['Email Akun', 142, 'left'], ['Biaya', 62, 'right'], ['Status', 72, 'left'], ['Tgl Daftar', 86, 'left'], ['Tgl Bayar', 86, 'left'],
];
const ROW_H = 20;
const MARGIN = 28;
const TABLE_W = PDF_COLUMNS.reduce((s, c) => s + c[1], 0);

export function exportPdf(title, rows) {
  return buildPdf({ size: 'A4', layout: 'landscape', margin: MARGIN, bufferPages: true }, (doc) => {
    const bottom = () => doc.page.height - MARGIN - 18;

    doc.font('Helvetica-Bold').fontSize(15).fillColor(BRAND).text('Neun Swimming Registration System', MARGIN, MARGIN);
    doc.font('Helvetica').fontSize(9).fillColor('#6b7280')
      .text(`Laporan: ${title}  |  Dibuat: ${dateTime(new Date())}`, MARGIN, doc.y + 2);

    let y = doc.y + 12;

    const drawRow = (cells, { head = false, zebra = false } = {}) => {
      if (head) doc.rect(MARGIN, y, TABLE_W, ROW_H).fill(BRAND);
      else if (zebra) doc.rect(MARGIN, y, TABLE_W, ROW_H).fill('#f3f4f6');
      doc.font(head ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.5).fillColor(head ? '#ffffff' : '#111827');
      let x = MARGIN;
      cells.forEach((text, i) => {
        const [, w, align] = PDF_COLUMNS[i];
        doc.text(fit(doc, text, w - 8), x + 4, y + 6, { width: w - 8, align, lineBreak: false });
        x += w;
      });
      y += ROW_H;
    };

    drawRow(PDF_COLUMNS.map((c) => c[0]), { head: true });

    let paidTotal = 0;
    rows.forEach((r, i) => {
      if (y + ROW_H > bottom()) {
        doc.addPage();
        y = MARGIN;
        drawRow(PDF_COLUMNS.map((c) => c[0]), { head: true });
      }
      drawRow(
        [
          i + 1, r.regNumber, r.participantName, r.programLabel, r.userEmail, money(r.feeAmount),
          r.statusLabel, dateTime(r.createdAt), dateTime(r.paidAt),
        ],
        { zebra: i % 2 === 1 }
      );
      if (r.status === 'PAID') paidTotal += r.feeAmount;
    });

    if (y + 30 > bottom()) {
      doc.addPage();
      y = MARGIN;
    }
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#111827')
      .text(`Jumlah data: ${rows.length}   |   Total lunas: ${money(paidTotal)}`, MARGIN, y + 12, { lineBreak: false });

    // Nomor halaman
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      doc.font('Helvetica').fontSize(8).fillColor('#9ca3af')
        .text(`Halaman ${i + 1} dari ${range.count}`, MARGIN, doc.page.height - MARGIN - 18, {
          width: TABLE_W, align: 'right', lineBreak: false,
        });
    }
  });
}
