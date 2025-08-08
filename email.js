const nodemailer = require('nodemailer');
const twilio = require('twilio');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
});

async function sendMail(to, subject, html) {
  await transporter.sendMail({ from: process.env.EMAIL_FROM, to, subject, html });
}

module.exports = { sendMail };

// Optional: SMS support via Twilio if env vars are present
let smsClient = null;
if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
  smsClient = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
}

async function sendSms(toNumber, message) {
  if (!smsClient || !process.env.TWILIO_FROM) return;
  await smsClient.messages.create({ from: process.env.TWILIO_FROM, to: toNumber, body: message });
}

module.exports.sendSms = sendSms;
