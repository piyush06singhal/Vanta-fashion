import crypto from 'node:crypto';
import { cleanEnv } from './env';
import { isNewsletterEmailSuppressed, kvGetJson, kvSetJson } from './kvStore';

export interface EmailSendResult {
  status: 'sent' | 'not-configured' | 'failed';
  delivered: boolean;
  provider: 'resend' | 'none';
  id?: string;
  message?: string;
  error?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const welcomeDedupMap = new Map<string, number>();
const WELCOME_DEDUP_MS = 24 * 60 * 60_000;

export function isEmailServiceConfigured(): boolean {
  const key = cleanEnv(process.env.RESEND_API_KEY);
  const from = cleanEnv(process.env.RESEND_FROM_EMAIL);
  return Boolean(key && from);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapVantaHtml(title: string, bodyHtml: string, footerNote: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F2F0EB;color:#111111;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F2F0EB;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #11111120;">
        <tr><td style="background:#080808;color:#F2F0EB;padding:28px 32px;letter-spacing:0.22em;font-size:18px;font-weight:700;">VANTA</td></tr>
        <tr><td style="padding:36px 32px;">
          <h1 style="margin:0 0 18px;font-size:22px;font-weight:600;letter-spacing:0.02em;color:#111111;">${escapeHtml(title)}</h1>
          ${bodyHtml}
        </td></tr>
        <tr><td style="padding:20px 32px;border-top:1px solid #11111118;background:#EAE6DE;font-size:11px;line-height:1.6;color:#595651;">
          ${footerNote}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function signUnsubscribeToken(email: string, secret: string): string {
  const payload = Buffer.from(
    JSON.stringify({ email: email.trim().toLowerCase(), iat: Date.now() }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyUnsubscribeToken(token: string, secret: string): string | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;
    const expected = crypto.createHmac('sha256', secret).update(payloadB64).digest('base64url');
    const a = Buffer.from(sigB64, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      email?: string;
    };
    const email = String(decoded.email ?? '').trim().toLowerCase();
    return EMAIL_RE.test(email) ? email : null;
  } catch {
    return null;
  }
}

export async function sendResendEmail(params: {
  to: string;
  subject: string;
  text: string;
  html?: string;
  unsubscribeUrl?: string;
}): Promise<EmailSendResult> {
  const to = params.to.trim();
  if (!EMAIL_RE.test(to)) {
    return { status: 'failed', delivered: false, provider: 'none', error: 'Valid recipient email required.' };
  }
  if (!isEmailServiceConfigured()) {
    return {
      status: 'not-configured',
      delivered: false,
      provider: 'none',
      message: 'Email provider is not configured (set RESEND_API_KEY and RESEND_FROM_EMAIL on server).',
    };
  }

  const headers: Record<string, string> = {};
  if (params.unsubscribeUrl) {
    headers['List-Unsubscribe'] = `<${params.unsubscribeUrl}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${cleanEnv(process.env.RESEND_API_KEY)}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: cleanEnv(process.env.RESEND_FROM_EMAIL),
        to: [to],
        subject: params.subject.trim().slice(0, 140),
        text: params.text,
        ...(params.html ? { html: params.html } : {}),
        ...(Object.keys(headers).length > 0 ? { headers } : {}),
      }),
    });
    if (!resp.ok) {
      const errBody = (await resp.json().catch(() => ({}))) as { message?: string; name?: string };
      const reason = errBody.message ? ` (${errBody.message})` : '';
      console.error('RESEND_DEBUG:', {
        from: cleanEnv(process.env.RESEND_FROM_EMAIL),
        to,
        status: resp.status,
        errBody,
      });
      console.warn(JSON.stringify({ event: 'resend_rejected', status: resp.status, reason: errBody.message || errBody.name || 'unknown' }));
      return {
        status: 'failed',
        delivered: false,
        provider: 'resend',
        error: `Email provider rejected request (HTTP ${resp.status})${reason}`,
      };
    }
    const data = (await resp.json().catch(() => ({}))) as { id?: string };
    return { status: 'sent', delivered: true, provider: 'resend', id: data.id };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      status: 'failed',
      delivered: false,
      provider: 'resend',
      error: isAbort ? 'Email provider request timed out.' : 'Unable to reach email provider right now.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendNewsletterWelcomeEmail(params: {
  email: string;
  baseUrl: string;
  secret: string;
}): Promise<EmailSendResult> {
  const email = params.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return { status: 'failed', delivered: false, provider: 'none', error: 'Invalid email address.' };
  }

  if (await isNewsletterEmailSuppressed(email)) {
    return {
      status: 'not-configured',
      delivered: false,
      provider: 'none',
      message: 'Address has unsubscribed from marketing emails.',
    };
  }

  // Deduplicate welcome emails per address hash for 24h so public route cannot spam
  const hash = crypto.createHash('sha256').update(email).digest('hex').slice(0, 24);
  const dedupKey = `mail:welcome:${hash}`;
  const now = Date.now();
  for (const [k, exp] of welcomeDedupMap.entries()) {
    if (now >= exp) welcomeDedupMap.delete(k);
  }
  const alreadySentRemote = await kvGetJson<{ sentAt?: number }>(dedupKey);
  if (welcomeDedupMap.has(hash) || alreadySentRemote?.sentAt) {
    return {
      status: isEmailServiceConfigured() ? 'sent' : 'not-configured',
      delivered: false,
      provider: isEmailServiceConfigured() ? 'resend' : 'none',
      message: 'Welcome email was already queued recently for this address.',
    };
  }

  if (!isEmailServiceConfigured()) {
    return {
      status: 'not-configured',
      delivered: false,
      provider: 'none',
      message: 'Email provider is not configured (set RESEND_API_KEY and RESEND_FROM_EMAIL on server).',
    };
  }

  const token = signUnsubscribeToken(email, params.secret);
  const unsubUrl = `${params.baseUrl.replace(/\/+$/, '')}/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`;
  const subject = 'Welcome to VANTA Private Access';
  const text = [
    'Welcome to VANTA.',
    '',
    'Your email address is now registered for early access to new drops, seasonal releases, and private archive previews.',
    '',
    `Explore the collection: ${params.baseUrl}`,
    '',
    `Unsubscribe anytime: ${unsubUrl}`,
  ].join('\n');

  const html = wrapVantaHtml(
    'You are on the list.',
    `<p style="margin:0 0 14px;font-size:14px;line-height:1.7;color:#3B3935;">Your address is registered for early access to upcoming VANTA drops, seasonal capsules, and studio archive previews.</p>
     <p style="margin:24px 0 0;"><a href="${escapeHtml(params.baseUrl)}" style="display:inline-block;background:#111111;color:#F2F0EB;text-decoration:none;padding:12px 24px;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;font-weight:600;">Explore Collection</a></p>`,
    `You received this because you subscribed at VANTA. <a href="${escapeHtml(unsubUrl)}" style="color:#111111;text-decoration:underline;">Unsubscribe</a>.`
  );

  const result = await sendResendEmail({ to: email, subject, text, html, unsubscribeUrl: unsubUrl });
  if (result.delivered) {
    welcomeDedupMap.set(hash, now + WELCOME_DEDUP_MS);
    await kvSetJson(dedupKey, { sentAt: now }, Math.floor(WELCOME_DEDUP_MS / 1000));
  }
  return result;
}

export async function sendOrderConfirmationEmail(params: {
  to: string;
  customerName: string;
  orderRef: string;
  totalInr: number;
  paymentStatusLabel: string;
  items: { name: string; colorName?: string; size: string; quantity: number; unitPriceInr: number }[];
  baseUrl: string;
}): Promise<EmailSendResult> {
  const safeOrderRef = params.orderRef.trim().slice(0, 64);
  const subject = `VANTA Order Confirmation · ${safeOrderRef}`;
  const itemLines = params.items.map(
    (it) =>
      `- ${it.name}${it.colorName ? ` (${it.colorName})` : ''} · Size ${it.size} × ${it.quantity} — ₹${(it.unitPriceInr * it.quantity).toLocaleString('en-IN')}`
  );
  const text = [
    `Hello ${params.customerName || 'Client'},`,
    '',
    `Your VANTA order ${safeOrderRef} has been recorded.`,
    `Payment Status: ${params.paymentStatusLabel}`,
    `Total: ₹${params.totalInr.toLocaleString('en-IN')}`,
    '',
    'Items:',
    ...itemLines,
    '',
    `View order history: ${params.baseUrl.replace(/\/+$/, '')}/account/orders`,
  ].join('\n');

  const rowsHtml = params.items
    .map(
      (it) => `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #11111114;font-size:13px;color:#111111;">${escapeHtml(it.name)}<br><span style="font-size:11px;color:#595651;">${escapeHtml(it.colorName || '')} · Size ${escapeHtml(it.size)} × ${it.quantity}</span></td>
        <td align="right" style="padding:10px 0;border-bottom:1px solid #11111114;font-size:13px;font-family:monospace;color:#111111;">₹${(it.unitPriceInr * it.quantity).toLocaleString('en-IN')}</td>
      </tr>`
    )
    .join('');

  const html = wrapVantaHtml(
    `Order ${safeOrderRef}`,
    `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#3B3935;">Hello ${escapeHtml(params.customerName || 'Client')}, your order has been received.</p>
     <p style="margin:0 0 20px;font-size:12px;text-transform:uppercase;letter-spacing:0.14em;color:#595651;">${escapeHtml(params.paymentStatusLabel)}</p>
     <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px solid #11111120;margin-bottom:20px;">
       ${rowsHtml}
       <tr>
         <td style="padding:14px 0 0;font-size:13px;font-weight:600;color:#111111;">Total</td>
         <td align="right" style="padding:14px 0 0;font-size:15px;font-weight:700;font-family:monospace;color:#111111;">₹${params.totalInr.toLocaleString('en-IN')}</td>
       </tr>
     </table>
     <a href="${escapeHtml(params.baseUrl.replace(/\/+$/, ''))}/account/orders" style="display:inline-block;background:#111111;color:#F2F0EB;text-decoration:none;padding:12px 24px;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;font-weight:600;">View Order Status</a>`,
    `Questions about ${escapeHtml(safeOrderRef)}? Reply to this message or visit your VANTA account.`
  );

  return sendResendEmail({ to: params.to, subject, text, html });
}

export async function sendAbandonedCartRecoveryEmail(params: {
  to: string;
  customerName?: string;
  recoveryUrl: string;
  itemsCount: number;
  subtotalInr: number;
  promoCode?: string;
  baseUrl: string;
  secret: string;
}): Promise<EmailSendResult> {
  if (await isNewsletterEmailSuppressed(params.to)) {
    return {
      status: 'not-configured',
      delivered: false,
      provider: 'none',
      message: 'Address has unsubscribed from marketing and recovery emails.',
    };
  }
  const token = signUnsubscribeToken(params.to, params.secret);
  const unsubUrl = `${params.baseUrl.replace(/\/+$/, '')}/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`;
  const subject = 'Your VANTA bag is still waiting';
  const promoLine = params.promoCode ? `Use code ${params.promoCode} at checkout if eligible.` : '';
  const text = [
    `Hello ${params.customerName || 'Client'},`,
    '',
    `You left ${params.itemsCount} item${params.itemsCount === 1 ? '' : 's'} (₹${params.subtotalInr.toLocaleString('en-IN')}) in your VANTA bag.`,
    promoLine,
    '',
    `Restore your bag: ${params.recoveryUrl}`,
    '',
    `Unsubscribe from reminders: ${unsubUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = wrapVantaHtml(
    'Your bag is saved.',
    `<p style="margin:0 0 14px;font-size:14px;line-height:1.7;color:#3B3935;">Hello ${escapeHtml(params.customerName || 'Client')}, you left ${params.itemsCount} piece${params.itemsCount === 1 ? '' : 's'} (₹${params.subtotalInr.toLocaleString('en-IN')}) in your shopping bag.</p>
     ${params.promoCode ? `<p style="margin:0 0 16px;font-size:13px;color:#111111;">Promo code: <strong>${escapeHtml(params.promoCode)}</strong></p>` : ''}
     <p style="margin:24px 0 0;"><a href="${escapeHtml(params.recoveryUrl)}" style="display:inline-block;background:#111111;color:#F2F0EB;text-decoration:none;padding:12px 24px;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;font-weight:600;">Restore My Bag</a></p>`,
    `You received this reminder because you opted into VANTA cart emails. <a href="${escapeHtml(unsubUrl)}" style="color:#111111;text-decoration:underline;">Unsubscribe</a>.`
  );

  return sendResendEmail({ to: params.to, subject, text, html, unsubscribeUrl: unsubUrl });
}

export async function sendSupportTicketReceiptEmail(params: {
  to: string;
  customerName: string;
  ticketRef: string;
  categoryLabel: string;
  orderRef?: string;
  subjectText: string;
  messageText: string;
  baseUrl: string;
}): Promise<EmailSendResult> {
  const safeRef = params.ticketRef.trim().slice(0, 40);
  const contactUrl = `${params.baseUrl.replace(/\/+$/, '')}/contact`;
  const subject = `VANTA Client Care · Request ${safeRef} Received`;
  const text = [
    `Hello ${params.customerName || 'Client'},`,
    '',
    `We have received your support request (${safeRef}).`,
    `Topic: ${params.categoryLabel}`,
    params.orderRef ? `Order Reference: ${params.orderRef}` : '',
    `Subject: ${params.subjectText}`,
    '',
    'Your message:',
    params.messageText,
    '',
    'Our studio concierge reviews every ticket and responds within 24 hours.',
    `View updates: ${contactUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = wrapVantaHtml(
    `Request ${safeRef}`,
    `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#3B3935;">Hello ${escapeHtml(params.customerName || 'Client')}, thank you for contacting VANTA Client Care. Our concierge team has logged your inquiry and will respond within 24 hours.</p>
     <p style="margin:0 0 16px;font-size:12px;text-transform:uppercase;letter-spacing:0.14em;color:#595651;">${escapeHtml(params.categoryLabel)}${params.orderRef ? ` · Order ${escapeHtml(params.orderRef)}` : ''}</p>
     <div style="border:1px solid #11111120;background:#F9F8F5;padding:16px 18px;margin-bottom:20px;">
       <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#111111;">${escapeHtml(params.subjectText)}</p>
       <p style="margin:0;font-size:13px;line-height:1.6;color:#3B3935;white-space:pre-line;">${escapeHtml(params.messageText)}</p>
     </div>
     <a href="${escapeHtml(contactUrl)}" style="display:inline-block;background:#111111;color:#F2F0EB;text-decoration:none;padding:12px 24px;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;font-weight:600;">View Support Portal</a>`,
    `Reference ${escapeHtml(safeRef)} · VANTA Client Concierge.`
  );

  return sendResendEmail({ to: params.to, subject, text, html });
}

export async function sendSupportTeamAlertEmail(params: {
  to: string;
  ticketRef: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  categoryLabel: string;
  orderRef?: string;
  pageUrl?: string;
  subjectText: string;
  messageText: string;
  baseUrl: string;
}): Promise<EmailSendResult> {
  const safeRef = params.ticketRef.trim().slice(0, 40);
  const adminUrl = `${params.baseUrl.replace(/\/+$/, '')}/admin/support`;
  const subject = `[VANTA Support] ${safeRef} · ${params.categoryLabel}: ${params.subjectText}`.slice(0, 140);
  const text = [
    `New customer inquiry received (${safeRef})`,
    '',
    `Customer: ${params.customerName} <${params.customerEmail}>`,
    params.customerPhone ? `Phone: ${params.customerPhone}` : '',
    `Category: ${params.categoryLabel}`,
    params.orderRef ? `Order Ref: ${params.orderRef}` : '',
    params.pageUrl ? `Page: ${params.pageUrl}` : '',
    `Subject: ${params.subjectText}`,
    '',
    params.messageText,
    '',
    `Reply & resolve in Admin Console: ${adminUrl}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = wrapVantaHtml(
    `New Issue ${safeRef}`,
    `<p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#111111;"><strong>${escapeHtml(params.customerName)}</strong> (${escapeHtml(params.customerEmail)}${params.customerPhone ? ` · ${escapeHtml(params.customerPhone)}` : ''}) submitted a support request.</p>
     <p style="margin:0 0 16px;font-size:12px;text-transform:uppercase;letter-spacing:0.14em;color:#595651;">${escapeHtml(params.categoryLabel)}${params.orderRef ? ` · Order ${escapeHtml(params.orderRef)}` : ''}${params.pageUrl ? ` · ${escapeHtml(params.pageUrl)}` : ''}</p>
     <div style="border:1px solid #11111120;background:#F9F8F5;padding:16px 18px;margin-bottom:20px;">
       <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#111111;">${escapeHtml(params.subjectText)}</p>
       <p style="margin:0;font-size:13px;line-height:1.6;color:#3B3935;white-space:pre-line;">${escapeHtml(params.messageText)}</p>
     </div>
     <a href="${escapeHtml(adminUrl)}" style="display:inline-block;background:#111111;color:#F2F0EB;text-decoration:none;padding:12px 24px;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;font-weight:600;">Open Ticket in Admin</a>`,
    `Internal VANTA Support Alert for ${escapeHtml(safeRef)}.`
  );

  return sendResendEmail({ to: params.to, subject, text, html });
}
