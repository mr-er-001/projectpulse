import env from '../config/env';

interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Minimal mail abstraction. In development (or when SMTP is not configured)
 * messages are written to the server log so flows remain testable.
 */
export async function sendMail(message: MailMessage): Promise<void> {
  if (!env.smtp.host) {
    console.log('\n[mail:dev] ----------------------------------------');
    console.log(`[mail:dev] To: ${message.to}`);
    console.log(`[mail:dev] Subject: ${message.subject}`);
    console.log(`[mail:dev] ${message.text}`);
    console.log('[mail:dev] ----------------------------------------\n');
    return;
  }

  // Lazily require nodemailer so the dependency stays optional.
  const nodemailer = await import('nodemailer');
  const transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  });

  await transporter.sendMail({
    from: env.fromEmail,
    to: message.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
}

export default sendMail;
