export function isEmailDeliveryConfigured(): boolean {
  return Boolean(process.env['RESEND_API_KEY']?.trim());
}

export function getMailSender(): string {
  return (
    process.env['MAIL_FROM']?.trim() ||
    'Cahier du tailleur <onboarding@resend.dev>'
  );
}

export interface SendAuthCodeEmailInput {
  to: string;
  code: string;
  purpose: 'login' | 'pin_reset';
  atelierName?: string;
}

export async function sendAuthCodeEmail(
  input: SendAuthCodeEmailInput,
): Promise<{ sent: boolean; reason?: 'not_configured' | 'send_failed' }> {
  const apiKey = process.env['RESEND_API_KEY']?.trim();
  if (!apiKey) {
    return { sent: false, reason: 'not_configured' };
  }

  const subject =
    input.purpose === 'pin_reset'
      ? `Votre code de réinitialisation : ${input.code}`
      : `Votre code de connexion : ${input.code}`;

  const heading =
    input.purpose === 'pin_reset'
      ? 'Réinitialisation de votre code PIN'
      : 'Votre code de connexion';

  const brand = input.atelierName?.trim() || 'Cahier du tailleur';
  const safeCode = input.code.replace(/\D/g, '').slice(0, 6);

  const text = [
    `${brand}`,
    '',
    heading,
    `Code d'authentification : ${safeCode}`,
    '',
    'Ce code est valable pendant 15 minutes et ne peut être utilisé qu’une seule fois.',
    'Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.',
  ].join('\n');

  const html = `
    <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; background:#faf7f2; padding:28px; color:#141311;">
      <div style="max-width:460px; margin:0 auto; background:#ffffff; border:1px solid #e5ddd0; border-radius:16px; padding:28px;">
        <p style="margin:0 0 8px; font-size:13px; font-weight:600; color:#8c6626;">${escapeHtml(brand)}</p>
        <h1 style="margin:0 0 12px; font-size:20px; color:#141311;">${escapeHtml(heading)}</h1>
        <p style="margin:0 0 20px; font-size:14px; color:#5e574e; line-height:1.5;">
          Saisissez ce code unique pour confirmer votre identité. Il expire dans 15 minutes.
        </p>
        <div style="background:#f7f1e5; border:1px solid #e2d6c1; border-radius:12px; padding:18px; text-align:center; font-family:monospace; font-size:32px; font-weight:700; letter-spacing:8px; color:#8c6626;">
          ${safeCode}
        </div>
        <p style="margin:20px 0 0; font-size:12px; color:#7c7469; line-height:1.5;">
          Si vous n’avez pas demandé ce code, vous pouvez ignorer cet e-mail.
        </p>
      </div>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: getMailSender(),
        to: [input.to],
        subject,
        text,
        html,
      }),
    });
    if (!res.ok) {
      console.error('Resend API error:', res.status, await res.text().catch(() => ''));
      return { sent: false, reason: 'send_failed' };
    }
    return { sent: true };
  } catch (error) {
    console.error('Failed to send auth code email:', error);
    return { sent: false, reason: 'send_failed' };
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
