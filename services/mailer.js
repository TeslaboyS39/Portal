// Optional welcome email. Sends only when SMTP_USER and SMTP_PASS are set (see .env.example).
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

module.exports = { sendWelcomeEmail };
