import PDFDocument from 'pdfkit';

const BRAND = '#0b5c8a';

/** Membuat PDF di memori: callback menggambar ke dokumen, hasilnya Buffer. */
export function buildPdf(options, draw) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, ...options });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    try {
      draw(doc);
      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

/** Memotong teks agar muat dalam lebar tertentu (Helvetica bawaan tidak punya glif elipsis khusus). */
export function fit(doc, text, width) {
  let t = String(text ?? '-');
  if (doc.widthOfString(t) <= width) return t;
  while (t.length > 1 && doc.widthOfString(`${t}...`) > width) t = t.slice(0, -1);
  return `${t}...`;
}

export { BRAND };
