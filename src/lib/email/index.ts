import nodemailer from 'nodemailer';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';

export class EmailConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EmailConfigurationError';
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

function cleanEnvValue(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isRetryableConnectionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = String((error as { code?: unknown }).code || '').toUpperCase();
  return (
    code === 'ETIMEDOUT' ||
    code === 'ECONNREFUSED' ||
    code === 'ENETUNREACH' ||
    code === 'ESOCKET' ||
    code === 'ECONNRESET' ||
    code === 'EAI_AGAIN'
  );
}

let cachedTransporter: { authKey: string; client: nodemailer.Transporter } | null = null;

function getTransporter(
  user: string,
  pass: string,
  override?: { host: string; port: number; secure: boolean }
): nodemailer.Transporter {
  const host = override?.host ?? cleanEnvValue(process.env.SMTP_HOST);
  const rawPort = override?.port ?? (process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined);
  const port = rawPort && Number.isFinite(rawPort) ? rawPort : undefined;
  const rawSecure = cleanEnvValue(process.env.SMTP_SECURE);
  const secure =
    override?.secure ?? (rawSecure !== undefined ? rawSecure === 'true' : port === 465);

  const authKey = `${host || 'gmail'}:${port || ''}:${secure}:${user}:${pass}`;
  if (!cachedTransporter || cachedTransporter.authKey !== authKey) {
    cachedTransporter = {
      authKey,
      client: nodemailer.createTransport(
        host
          ? {
              host,
              port: port || 587,
              secure,
              ...(port === 587 && !secure ? { requireTLS: true } : {}),
              auth: { user, pass },
              connectionTimeout: 10_000,
              greetingTimeout: 10_000,
              socketTimeout: 15_000,
            }
          : {
              service: 'gmail',
              auth: { user, pass },
              connectionTimeout: 10_000,
              greetingTimeout: 10_000,
              socketTimeout: 15_000,
            }
      ),
    };
  }
  return cachedTransporter.client;
}

function resolveResendFromAddress(): string {
  const configured =
    cleanEnvValue(process.env.SMTP_FROM) || cleanEnvValue(process.env.EMAIL_FROM);
  if (configured) {
    return configured;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new EmailConfigurationError(
      'SMTP_FROM or EMAIL_FROM must be configured when sending via Resend in production.'
    );
  }
  return 'KC Art <onboarding@resend.dev>';
}

async function getGalleryContactInfo(): Promise<{
  businessName: string;
  address: string;
  phone: string;
}> {
  const fallback = {
    businessName: 'KC Art',
    address: 'Lal Bazar, Lakhotiya wali gali, Nathdwara, Rajasthan 313301',
    phone: '+91 9079901405',
  };
  try {
    const siteSettingsModel = (
      prisma as unknown as {
        siteSettings?: {
          findFirst?: (args: {
            select: { businessName: true; address: true; phone: true };
          }) => Promise<{ businessName?: string | null; address?: string | null; phone?: string | null } | null>;
        };
      }
    )?.siteSettings;
    if (typeof siteSettingsModel?.findFirst !== 'function') {
      return fallback;
    }
    const settings = await siteSettingsModel.findFirst({
      select: { businessName: true, address: true, phone: true },
    });
    if (!settings) return fallback;
    const rawPhone = settings.phone?.trim();
    const formattedPhone = rawPhone
      ? rawPhone.startsWith('+')
        ? rawPhone
        : `+91 ${rawPhone}`
      : fallback.phone;
    return {
      businessName: settings.businessName?.trim() || fallback.businessName,
      address: settings.address?.trim() || fallback.address,
      phone: formattedPhone,
    };
  } catch {
    return fallback;
  }
}

async function sendViaResendApi(params: {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  label: string;
}): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      text: params.text,
      html: params.html,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    const errorBody = await res.text().catch(() => '');
    throw new Error(`Resend API error (${res.status}) for ${params.label}: ${errorBody}`);
  }
  console.log(`${params.label} email dispatched via Resend API to ${params.to}`);
}

async function sendSmtpMail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
  label: string;
  throwOnError?: boolean;
}): Promise<void> {
  const user =
    cleanEnvValue(process.env.SMTP_USER) ||
    cleanEnvValue(process.env.EMAIL_USER) ||
    cleanEnvValue(process.env.GMAIL_USER);
  const pass = (
    cleanEnvValue(process.env.SMTP_PASS) ||
    cleanEnvValue(process.env.EMAIL_PASS) ||
    cleanEnvValue(process.env.GMAIL_PASS) ||
    cleanEnvValue(process.env.GMAIL_APP_PASSWORD)
  )?.replace(/\s+/g, '');
  const resendApiKey = cleanEnvValue(process.env.RESEND_API_KEY);

  if (!user || !pass) {
    if (resendApiKey) {
      try {
        const resendFrom = resolveResendFromAddress();
        await sendViaResendApi({
          apiKey: resendApiKey,
          from: resendFrom,
          to: params.to,
          subject: params.subject,
          text: params.text,
          html: params.html,
          label: params.label,
        });
        return;
      } catch (resendErr) {
        console.error(`[email] Failed to send ${params.label} email via Resend:`, resendErr);
        if (params.throwOnError) throw resendErr;
        return;
      }
    }

    console.warn(`[email] SMTP_USER or SMTP_PASS is unset; skipping ${params.label} email.`);
    if (params.throwOnError && process.env.NODE_ENV !== 'test') {
      throw new EmailConfigurationError(
        `Email credentials (SMTP_USER/SMTP_PASS or RESEND_API_KEY) are not configured for ${params.label}.`
      );
    }
    return;
  }

  const from =
    cleanEnvValue(process.env.SMTP_FROM) ||
    cleanEnvValue(process.env.EMAIL_FROM) ||
    `"KC Art" <${user}>`;
  const hasExplicitHost = Boolean(cleanEnvValue(process.env.SMTP_HOST));

  try {
    const mailer = getTransporter(user, pass);
    await mailer.sendMail({
      from,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    console.log(`${params.label} email dispatched via SMTP to ${params.to}`);
  } catch (error) {
    cachedTransporter = null;

    // On serverless/cloud platforms where Gmail port 465 can time out or be blocked, retry once on port 587 STARTTLS
    if (!hasExplicitHost && isRetryableConnectionError(error)) {
      try {
        const starttlsMailer = getTransporter(user, pass, {
          host: 'smtp.gmail.com',
          port: 587,
          secure: false,
        });
        await starttlsMailer.sendMail({
          from,
          to: params.to,
          subject: params.subject,
          text: params.text,
          html: params.html,
        });
        console.log(`${params.label} email dispatched via Gmail STARTTLS (587) to ${params.to}`);
        return;
      } catch (retryError) {
        cachedTransporter = null;
        console.error(`Failed to send ${params.label} email via Gmail STARTTLS fallback:`, retryError);
      }
    }

    // Fall back to Resend HTTP API if configured
    if (resendApiKey) {
      try {
        await sendViaResendApi({
          apiKey: resendApiKey,
          from: resolveResendFromAddress(),
          to: params.to,
          subject: params.subject,
          text: params.text,
          html: params.html,
          label: params.label,
        });
        return;
      } catch (resendError) {
        console.error(`[email] Resend fallback also failed for ${params.label}:`, resendError);
      }
    }

    console.error(`[email] Failed to send ${params.label} email via SMTP:`, {
      to: params.to,
      label: params.label,
      error: error instanceof Error ? error.message : String(error),
    });
    if (params.throwOnError) {
      throw error;
    }
  }
}

/**
 * Sends order confirmation email to the patron upon checkout.
 */
export async function sendOrderConfirmationEmail(params: {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  items: Array<{
    title: string;
    size: string;
    frame: string;
    quantity: number;
    price: number;
  }>;
  total: number;
  paymentMethod: string;
  shippingAddress: {
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
  };
}) {
  const contact = await getGalleryContactInfo();
  const subject = `Order Confirmed: ${params.orderNumber} - ${contact.businessName}`;

  const itemsList = params.items
    .map(
      (item) =>
        `- ${item.title} (${item.size}, ${item.frame}) x ${item.quantity}: ${formatPrice(
          item.price * item.quantity
        )}`
    )
    .join('\n');

  const textBody = `
Namaste ${params.customerName},

Thank you for your order with ${contact.businessName}.
We have safely received your order ${params.orderNumber}.

Order Summary:
${itemsList}

Total Amount: ${formatPrice(params.total)}
Payment Method: ${params.paymentMethod}

Shipping Address:
${params.shippingAddress.addressLine1}
${params.shippingAddress.city}, ${params.shippingAddress.state} - ${params.shippingAddress.postalCode}

Each artwork is inspected and carefully packed in our Nathdwara workshop in multi-layer moisture-resistant wooden box packaging.
You will receive courier waybill tracking details once your order is dispatched.

For any inquiries, reach us at:
Phone / WhatsApp: ${contact.phone}
Address: ${contact.address}

Warm regards,
${contact.businessName}, Nathdwara
`.trim();

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E4DEC9; border-radius: 4px; overflow: hidden; color: #231C10;">
      <div style="background: #231C10; padding: 24px; text-align: center; border-bottom: 2px solid #E4DEC9;">
        <h1 style="color: #E4DEC9; margin: 0; font-family: Georgia, serif; font-size: 22px; letter-spacing: 2px;">${escapeHtml(contact.businessName)}</h1>
        <p style="color: #FFFFFF; margin: 4px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Traditional Nathdwara Pichwai & Sanctum Art</p>
      </div>
      <div style="padding: 28px 24px;">
        <p style="font-size: 15px; margin: 0 0 16px;">Namaste <strong>${escapeHtml(params.customerName)}</strong>,</p>
        <p style="font-size: 13px; line-height: 1.6; color: #4A3E2D; margin: 0 0 20px;">
          Thank you for patronizing our sacred art. We have confirmed your order <strong>${escapeHtml(params.orderNumber)}</strong>.
        </p>

        <div style="background: #FFFFFF; border: 1px solid #E4DEC9; border-radius: 4px; padding: 16px; margin-bottom: 20px;">
          <h3 style="margin: 0 0 12px; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; color: #8A6D3B; border-bottom: 1px solid #F0E6D2; padding-bottom: 8px;">Order Items</h3>
          <ul style="margin: 0; padding-left: 20px; font-size: 13px; color: #231C10;">
            ${params.items.map((i) => `<li style="margin-bottom: 8px;"><strong>${escapeHtml(i.title)}</strong> (${escapeHtml(i.size)}, ${escapeHtml(i.frame)}) × ${i.quantity} — <strong>${escapeHtml(formatPrice(i.price * i.quantity))}</strong></li>`).join('')}
          </ul>
          <div style="margin-top: 16px; padding-top: 12px; border-top: 1px solid #F0E6D2; display: flex; justify-content: space-between; font-size: 14px; font-weight: bold;">
            <span>Total Amount:</span>
            <span style="color: #8A5A32;">${escapeHtml(formatPrice(params.total))}</span>
          </div>
        </div>

        <p style="font-size: 12px; color: #7A694F; line-height: 1.5; margin: 0 0 16px;">
          <strong>Delivery Address:</strong><br/>
          ${escapeHtml(params.shippingAddress.addressLine1)}, ${escapeHtml(params.shippingAddress.city)}, ${escapeHtml(params.shippingAddress.state)} - ${escapeHtml(params.shippingAddress.postalCode)}
        </p>

        <p style="font-size: 12px; color: #7A694F; line-height: 1.5; margin: 0 0 20px;">
          Every artwork is handcrafted and packed in insured museum-grade crates. You will receive live courier tracking as soon as it leaves our Nathdwara gallery.
        </p>

        <div style="border-top: 1px solid #E4DEC9; padding-top: 16px; font-size: 11px; color: #8A8175; text-align: center;">
          <p style="margin: 0;">${escapeHtml(contact.address)}</p>
          <p style="margin: 4px 0 0;">Customer Care & WhatsApp: ${escapeHtml(contact.phone)}</p>
        </div>
      </div>
    </div>
  `;

  await sendSmtpMail({
    to: params.customerEmail,
    subject,
    text: textBody,
    html: htmlBody,
    label: 'Order confirmation',
  });
}

function buildOtpEmailHtml(params: {
  businessName: string;
  address: string;
  phone: string;
  customerName?: string;
  badgeText: string;
  heading: string;
  introText: string;
  otpLabel: string;
  otp: string;
  instructionText: string;
  securityNote: string;
}) {
  const digits = params.otp.split('');
  const digitCellsHtml = digits
    .map(
      (digit) => `
        <td style="padding: 0 4px;">
          <div style="width: 42px; height: 50px; line-height: 50px; text-align: center; background: #FFFFFF; border: 1.5px solid #CBD5E1; border-radius: 8px; font-family: 'SFMono-Regular', Menlo, Monaco, Consolas, 'Liberation Mono', monospace; font-size: 24px; font-weight: 700; color: #0F172A;">
            ${escapeHtml(digit)}
          </div>
        </td>
      `
    )
    .join('');

  return `
    <div style="margin: 0; padding: 32px 16px; background-color: #F1F5F9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0F172A;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width: 540px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(15, 23, 42, 0.04);">
        <tr>
          <td style="padding: 22px 28px 18px; border-bottom: 1px solid #E2E8F0; background-color: #FFFFFF;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%">
              <tr>
                <td style="vertical-align: middle;">
                  <span style="display: inline-block; font-size: 16px; font-weight: 700; letter-spacing: -0.01em; color: #0F172A;">${escapeHtml(params.businessName)}</span>
                  <span style="display: block; font-size: 11px; color: #64748B; margin-top: 2px;">Nathdwara Pichwai &amp; Sanctum Art</span>
                </td>
                <td align="right" style="vertical-align: middle;">
                  <span style="display: inline-block; padding: 4px 10px; background-color: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 999px; font-size: 11px; font-weight: 600; color: #1D4ED8; letter-spacing: 0.02em;">
                    ${escapeHtml(params.badgeText)}
                  </span>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding: 28px;">
            <h1 style="margin: 0 0 10px; font-size: 20px; font-weight: 700; color: #0F172A; letter-spacing: -0.02em;">${escapeHtml(params.heading)}</h1>
            <p style="margin: 0 0 8px; font-size: 14px; line-height: 1.6; color: #334155;">
              Namaste <strong>${escapeHtml(params.customerName || 'Collector')}</strong>,
            </p>
            <p style="margin: 0 0 24px; font-size: 14px; line-height: 1.6; color: #475569;">
              ${escapeHtml(params.introText)}
            </p>

            <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 22px 16px; text-align: center; margin-bottom: 22px;">
              <div style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; color: #64748B; margin-bottom: 14px;">
                ${escapeHtml(params.otpLabel)}
              </div>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;">
                <tr>
                  ${digitCellsHtml}
                </tr>
              </table>
              <div style="margin-top: 14px; font-size: 12px; color: #475569;">
                Code: <strong style="font-family: 'SFMono-Regular', Menlo, Consolas, monospace; color: #0F172A; letter-spacing: 0.08em;">${escapeHtml(params.otp)}</strong>
                <span style="color: #CBD5E1; padding: 0 6px;">•</span>
                <span style="color: #64748B;">Valid for 10 minutes</span>
              </div>
            </div>

            <p style="margin: 0 0 18px; font-size: 13px; line-height: 1.6; color: #475569;">
              ${escapeHtml(params.instructionText)}
            </p>

            <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 14px; font-size: 12px; line-height: 1.55; color: #475569;">
              ${escapeHtml(params.securityNote)}
            </div>
          </td>
        </tr>
        <tr>
          <td style="padding: 16px 28px; background-color: #F8FAFC; border-top: 1px solid #E2E8F0; text-align: center; font-size: 11px; line-height: 1.6; color: #64748B;">
            <div style="font-weight: 600; color: #334155;">${escapeHtml(params.businessName)}</div>
            <div>${escapeHtml(params.address)}</div>
            <div>Customer Care &amp; WhatsApp: ${escapeHtml(params.phone)}</div>
          </td>
        </tr>
      </table>
    </div>
  `;
}

/**
 * Sends 6-digit OTP email for Password Reset.
 */
export async function sendPasswordResetOtpEmail(params: {
  email: string;
  otp: string;
  customerName?: string;
}) {
  const contact = await getGalleryContactInfo();
  const subject = `Your Password Reset Code - ${contact.businessName}`;

  const textBody = `
Namaste ${params.customerName || 'Collector'},

You recently requested to reset the password for your ${contact.businessName} account.

Your 6-digit Verification Code (OTP) is:
------------------------
       ${params.otp}
------------------------

This verification code is valid for 10 minutes. Please do not share this code with anyone.

If you did not request this password reset, please disregard this email or contact our Nathdwara workshop immediately at ${contact.phone}.

Warm regards,
${contact.businessName}, Nathdwara
`.trim();

  const htmlBody = buildOtpEmailHtml({
    businessName: contact.businessName,
    address: contact.address,
    phone: contact.phone,
    customerName: params.customerName,
    badgeText: 'Password Reset',
    heading: 'Reset your password',
    introText: `We received a request to reset the password for your ${contact.businessName} account. Enter the 6-digit code below to continue.`,
    otpLabel: 'One-Time Passcode',
    otp: params.otp,
    instructionText: 'Enter these 6 digits on the password reset screen to choose a new password.',
    securityNote:
      'Never share this code with anyone. Gallery staff will never ask for your verification code. If you did not request a reset, you can safely ignore this email.',
  });

  await sendSmtpMail({
    to: params.email,
    subject,
    text: textBody,
    html: htmlBody,
    label: 'Password reset OTP',
    throwOnError: true,
  });
}

/**
 * Sends 6-digit OTP email for Account Verification & Login Verification.
 */
export async function sendEmailVerificationOtpEmail(params: {
  email: string;
  otp: string;
  customerName?: string;
}) {
  const contact = await getGalleryContactInfo();
  const subject = `Your Verification Code - ${contact.businessName}`;

  const textBody = `
Namaste ${params.customerName || 'Collector'},

Welcome to ${contact.businessName}, Nathdwara.
To verify your email address and activate your collector account, please enter the one-time verification code below:

Your 6-digit Verification Code (OTP) is:
------------------------
       ${params.otp}
------------------------

This verification code is valid for 10 minutes.

With your verified account, you can track hand-painted Pichwais, save custom commission requests, and receive insured shipment notifications.

Warm regards,
${contact.businessName}
${contact.address}
Phone / WhatsApp: ${contact.phone}
`.trim();

  const htmlBody = buildOtpEmailHtml({
    businessName: contact.businessName,
    address: contact.address,
    phone: contact.phone,
    customerName: params.customerName,
    badgeText: 'Email Verification',
    heading: 'Verify your email address',
    introText: `Thank you for creating an account with ${contact.businessName}. Enter the 6-digit code below to confirm your email and activate your account.`,
    otpLabel: 'Email Verification Code',
    otp: params.otp,
    instructionText:
      'Enter this 6-digit code on the verification screen to activate your collector profile, saved addresses, and order tracking.',
    securityNote:
      'Never share this code with anyone. If you did not try to register an account, no action is needed and you can safely delete this message.',
  });

  await sendSmtpMail({
    to: params.email,
    subject,
    text: textBody,
    html: htmlBody,
    label: 'Email verification OTP',
    throwOnError: true,
  });
}
