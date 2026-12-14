import nodemailer from 'nodemailer';

export interface OtpMailResult {
  deliveryMode: 'smtp' | 'sandbox';
  recipient: string;
  sandboxCode?: string;
  messageId?: string;
}

export function isSmtpConfigured(): boolean {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  return Boolean(host && user && pass);
}

export function getMailerStatus(): {
  smtpConfigured: boolean;
  providerLabel: string;
  senderAddress: string;
} {
  const configured = isSmtpConfigured();
  return {
    smtpConfigured: configured,
    providerLabel: configured
      ? `${process.env.SMTP_HOST}:${process.env.SMTP_PORT || '587'}`
      : 'Alpha Local Sandbox Inbox (SMTP unconfigured)',
    senderAddress: process.env.SMTP_FROM || process.env.SMTP_USER || 'noreply@alphabank.uz',
  };
}

function createSmtpTransport() {
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

export async function sendVerificationEmail(params: {
  to: string;
  code: string;
  recipientName?: string;
}): Promise<OtpMailResult> {
  const { to, code, recipientName } = params;

  if (isSmtpConfigured()) {
    const transporter = createSmtpTransport();
    const from = process.env.SMTP_FROM || `Alpha Bank <${process.env.SMTP_USER}>`;
    const subject = `Alpha Bank — ${code} (Roʻyxatdan oʻtishni tasdiqlash kodi)`;
    const text = `Assalomu alaykum${recipientName ? `, ${recipientName}` : ''}!\n\nAlpha Bank roʻyxatdan oʻtish tasdiqlash kodingiz: ${code}\n\nUshbu kod 5 daqiqa davomida amal qiladi.\n\n— Alpha Bank Everest Security`;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background: #0B1320; color: #F8FAFC; border-radius: 18px; overflow: hidden; border: 1px solid #1E293B;">
        <div style="padding: 28px 32px; border-bottom: 1px solid #1E293B;">
          <p style="margin: 0; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #F59E0B; font-weight: 700;">ALPHA BANK · EVEREST REGISTRATION</p>
          <h1 style="margin: 8px 0 0; font-size: 22px; font-weight: 700; color: #FFFFFF;">Emailni tasdiqlash kodi</h1>
        </div>
        <div style="padding: 32px;">
          <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6; color: #CBD5E1;">
            Assalomu alaykum${recipientName ? ` <strong style="color:#FFFFFF;">${recipientName}</strong>` : ''}! Alpha Bankda hisob ochish uchun bir martalik tasdiqlash kodingiz:
          </p>
          <div style="background: #111C2E; border: 1px solid #334155; border-radius: 14px; padding: 20px; text-align: center; margin-bottom: 20px;">
            <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 34px; letter-spacing: 10px; font-weight: 800; color: #FFFFFF;">${code}</span>
          </div>
          <p style="margin: 0; font-size: 12px; color: #94A3B8; line-height: 1.5;">
            Kod <strong>5 daqiqa</strong> amal qiladi. Tasdiqlashdan soʻng sizga kirish uchun Kompaniya ID taqdim etiladi.
          </p>
        </div>
      </div>
    `;

    const info = await transporter.sendMail({ from, to, subject, text, html });
    return {
      deliveryMode: 'smtp',
      recipient: to,
      messageId: info.messageId,
    };
  }

  console.log(`[Alpha Mail Sandbox] REGISTER OTP for ${to}: ${code}`);
  return {
    deliveryMode: 'sandbox',
    recipient: to,
    sandboxCode: code,
  };
}

export async function sendWelcomeCredentialsEmail(params: {
  to: string;
  firstName: string;
  lastName: string;
  companyIssuedId: string;
}): Promise<void> {
  if (!isSmtpConfigured()) return;
  const { to, firstName, lastName, companyIssuedId } = params;
  const transporter = createSmtpTransport();
  const from = process.env.SMTP_FROM || `Alpha Bank <${process.env.SMTP_USER}>`;

  await transporter.sendMail({
    from,
    to,
    subject: `Alpha Bank — Sizning Kompaniya ID raqamingiz: ${companyIssuedId}`,
    text: `Tabriklaymiz, ${firstName} ${lastName}!\n\nAlpha Bank hisobingiz yaratildi.\nKirish uchun maʼlumotlaringiz:\n• Ism: ${firstName}\n• Kompaniya ID: ${companyIssuedId}\n• Parol: Roʻyxatdan oʻtishda oʻrnatgan parolingiz\n\n— Alpha Bank Everest Core`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background: #0B1320; color: #F8FAFC; border-radius: 18px; overflow: hidden; border: 1px solid #1E293B;">
        <div style="padding: 28px 32px; border-bottom: 1px solid #1E293B;">
          <p style="margin: 0; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #10B981; font-weight: 700;">ALPHA BANK · HISOB TASDIQLANDI</p>
          <h1 style="margin: 8px 0 0; font-size: 22px; font-weight: 700; color: #FFFFFF;">Xush kelibsiz, ${firstName} ${lastName}!</h1>
        </div>
        <div style="padding: 32px;">
          <p style="margin: 0 0 16px; font-size: 14px; color: #CBD5E1;">
            Tizimga kirish (Login) uchun Alpha Bank tomonidan sizga ajratilgan shaxsiy ID:
          </p>
          <div style="background: #111C2E; border: 1px solid #F59E0B; border-radius: 14px; padding: 18px; text-align: center; margin-bottom: 18px;">
            <p style="margin: 0 0 6px; font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #F59E0B;">KOMPANIYA BERGAN ID</p>
            <span style="font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 28px; letter-spacing: 3px; font-weight: 800; color: #FFFFFF;">${companyIssuedId}</span>
          </div>
          <p style="margin: 0; font-size: 13px; color: #94A3B8; line-height: 1.6;">
            Login oynasida <strong>Ism (${firstName})</strong>, <strong>Kompaniya ID (${companyIssuedId})</strong> va oʻzingiz yaratgan <strong>Parol</strong> bilan kiring.
          </p>
        </div>
      </div>
    `,
  });
}
