// Outgoing email. Sends only when SMTP_USER and SMTP_PASS are set (see .env.example);
// without them the welcome mail is skipped and reset links are printed to the
// server console instead, so the flow can still be tried locally.
const nodemailer = require('nodemailer');

let transporter = null;
if (process.env.SMTP_USER && process.env.SMTP_PASS) {
  transporter = nodemailer.createTransport({
    service: process.env.SMTP_SERVICE || 'gmail',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

async function sendWelcomeEmail(user, t) {
  if (!transporter) return;
  await transporter.sendMail({
    from: process.env.SMTP_USER,
    to: user.email,
    subject: t('mail.subject'),
    text: t('mail.text', { name: user.displayName }),
  });
}

async function sendResetEmail(user, link, t) {
  if (!transporter) {
    console.log(`[mail disabled] Password reset link for ${user.email}: ${link}`);
    return;
  }
  await transporter.sendMail({
    from: process.env.SMTP_USER,
    to: user.email,
    subject: t('mail.resetSubject'),
    text: t('mail.resetText', { name: user.displayName, link }),
  });
}

module.exports = { sendWelcomeEmail, sendResetEmail };
