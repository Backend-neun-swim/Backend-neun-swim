import nodemailer from 'nodemailer';
import { config } from './config.js';
import { dateTime, money } from './util.js';
import { generateReceipt } from './receipt.js';

let transporter;

function getTransporter() {
  transporter ??= nodemailer.createTransport({
    host: config.mail.host,
    port: config.mail.port,
    secure: config.mail.port === 465,
    auth: config.mail.user ? { user: config.mail.user, pass: config.mail.pass } : undefined,
  });
  return transporter;
}

/** Mengirim bukti pendaftaran + pembayaran (PDF) ke email pendaftar. Nonaktif bila MAIL_ENABLED=false. */
export async function sendReceipt(r) {
  if (!config.mail.enabled) return;
  try {
    const pdf = await generateReceipt(r);
    await getTransporter().sendMail({
      from: config.mail.from,
      to: r.userEmail,
      subject: `Bukti Pendaftaran & Pembayaran ${r.regNumber} - Neun Swimming`,
      text: [
        `Halo ${r.userName},`,
        '',
        'Terima kasih, pembayaran pendaftaran Anda telah kami terima.',
        '',
        `No. Pendaftaran : ${r.regNumber}`,
        `Peserta         : ${r.participantName}`,
        `Program         : ${r.programLabel}`,
        `Total dibayar   : ${money(r.feeAmount)}`,
        `Dibayar pada    : ${dateTime(r.paidAt)}`,
        '',
        'Bukti pendaftaran dan pembayaran terlampir dalam format PDF.',
        'Anda juga dapat mengunduhnya kapan saja dari halaman akun Anda.',
        '',
        'Salam,',
        'Neun Swimming',
      ].join('\n'),
      attachments: [{ filename: `Bukti-${r.regNumber}.pdf`, content: pdf, contentType: 'application/pdf' }],
    });
  } catch (e) {
    console.warn(`Gagal mengirim bukti ke ${r.userEmail}: ${e.message}`);
  }
}
