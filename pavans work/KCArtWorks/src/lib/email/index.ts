import nodemailer from 'nodemailer';
import { formatPrice } from '@/lib/money';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let cachedTransporter: { authKey: string; client: nodemailer.Transporter } | null = null;

function getTransporter(user: string, pass: string): nodemailer.Transporter {
  const host = process.env.SMTP_HOST?.trim();
  const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined;
  const secure = process.env.SMTP_SECURE === 'true';
  const authKey = `${host || 'gmail'}:${port || ''}:${user}:${pass}`;
  if (!cachedTransporter || cachedTransporter.authKey !== authKey) {
    cachedTransporter = {
      authKey,
      client: nodemailer.createTransport(
        host
          ? {
              host,
              port: port || 587,
              secure,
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

async function sendSmtpMail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
  label: string;
  throwOnError?: boolean;
}): Promise<void> {
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.replace(/\s+/g, '');
  if (!user || !pass) {
    console.warn(`[email] SMTP_USER or SMTP_PASS is unset; skipping ${params.label} email.`);
    if (params.throwOnError && process.env.NODE_ENV !== 'test') {
      throw new Error(`SMTP credentials are not configured for ${params.label}.`);
    }
    return;
  }

  const from = process.env.SMTP_FROM?.trim() || `"KC Art Works" <${user}>`;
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
    console.error(`Failed to send ${params.label} email via SMTP:`, error);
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
  const subject = `Order Confirmed: ${params.orderNumber} - KC Art Works`;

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

Thank you for your order with KC Art Works.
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
Phone / WhatsApp: +91 9079901405
Address: Opposite Temple Gate, Nathdwara, Rajasthan 313301

Warm regards,
KC Art Works, Nathdwara
`.trim();

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E4DEC9; border-radius: 4px; overflow: hidden; color: #231C10;">
      <div style="background: #231C10; padding: 24px; text-align: center; border-bottom: 2px solid #E4DEC9;">
        <h1 style="color: #E4DEC9; margin: 0; font-family: Georgia, serif; font-size: 22px; letter-spacing: 2px;">KC Art Works</h1>
        <p style="color: #FFFFFF; margin: 4px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Traditional Nathdwara Pichwai & Sanctum Art</p>
      </div>
      <div style="padding: 28px 24px;">
        <p style="font-size: 15px; margin: 0 0 16px;">Namaste <strong>${escapeHtml(params.customerName)}</strong>,</p>
        <p style="font-size: 13px; line-height: 1.6; color: #4A3E2D; margin: 0 0 20px;">
          Thank you for patronizing our sacred art. We have confirmed your order <strong>${escapeHtml(params.orderNumber)}</strong>.
        </p>

        <div style="background: #FFFFFF; border: 1px solid #E4DEC9; border-radius: 4px; padding: 16px; margin-bottom: 20px;">
          <h3 style="margin: 0 0 12px; font-size: 13px; text-transform: uppercase; letter-spacing: 1px; color: #8A6D3B; border-bottom: 1px solid #F0E6D2; pb-2;">Order Items</h3>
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
          <p style="margin: 0;">Opposite Temple Gate, Nathdwara, Rajasthan 313301</p>
          <p style="margin: 4px 0 0;">Customer Care & WhatsApp: +91 9079901405</p>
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

/**
 * Sends 6-digit OTP email for Password Reset.
 */
export async function sendPasswordResetOtpEmail(params: {
  email: string;
  otp: string;
  customerName?: string;
}) {
  const subject = `Your Password Reset OTP: ${params.otp} - KC Art Works`;

  const textBody = `
Namaste ${params.customerName || 'Collector'},

You recently requested to reset the password for your KC Art Works account.

Your 6-digit Verification Code (OTP) is:
------------------------
       ${params.otp}
------------------------

This verification code is valid for 10 minutes. Please do not share this code with anyone.

If you did not request this password reset, please disregard this email or contact our Nathdwara workshop immediately at +91 9079901405.

Warm regards,
KC Art Works, Nathdwara
`.trim();

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 540px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E4DEC9; border-radius: 4px; overflow: hidden; color: #231C10;">
      <div style="background: #231C10; padding: 20px; text-align: center; border-bottom: 2px solid #E4DEC9;">
        <h1 style="color: #E4DEC9; margin: 0; font-family: Georgia, serif; font-size: 20px; letter-spacing: 2px;">KC Art Works</h1>
        <p style="color: #FFFFFF; margin: 4px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Account Security Verification</p>
      </div>
      <div style="padding: 24px;">
        <p style="font-size: 14px; margin: 0 0 12px;">Namaste ${escapeHtml(params.customerName || 'Collector')},</p>
        <p style="font-size: 13px; line-height: 1.5; color: #4A3E2D; margin: 0 0 20px;">
          We received a request to reset your password. Use the verification code below to complete your password update.
        </p>

        <div style="background: #FFFFFF; border: 2px dashed #E4DEC9; border-radius: 6px; padding: 18px; text-align: center; margin: 20px 0;">
          <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #8A6D3B; font-weight: 600; display: block; margin-bottom: 6px;">Your One-Time Passcode</span>
          <span style="font-family: monospace, Courier; font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #231C10;">${escapeHtml(params.otp)}</span>
          <span style="display: block; font-size: 11px; color: #8A8175; margin-top: 6px;">Valid for 10 minutes</span>
        </div>

        <p style="font-size: 12px; color: #7A694F; line-height: 1.5; margin: 0 0 16px;">
          Never share this code with anyone. Gallery staff will never ask for your verification code.
        </p>

        <div style="border-top: 1px solid #E4DEC9; padding-top: 14px; font-size: 11px; color: #8A8175; text-align: center;">
          <p style="margin: 0;">KC Art Works • Nathdwara, Rajasthan 313301</p>
          <p style="margin: 4px 0 0;">Inquiries: +91 9079901405</p>
        </div>
      </div>
    </div>
  `;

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
  const subject = `Your Verification Code: ${params.otp} - KC Art Works`;

  const textBody = `
Namaste ${params.customerName || 'Collector'},

Welcome to KC Art Works, Nathdwara.
To verify your email address and activate your collector account, please enter the one-time verification code below:

Your 6-digit Verification Code (OTP) is:
------------------------
       ${params.otp}
------------------------

This verification code is valid for 10 minutes.

With your verified account, you can track hand-painted Pichwais, save custom commission requests, and receive insured shipment notifications.

Warm regards,
KC Art Works
Opposite Temple Gate, Nathdwara, Rajasthan 313301
Phone / WhatsApp: +91 9079901405
`.trim();

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 540px; margin: 0 auto; background: #FFFFFF; border: 1px solid #E4DEC9; border-radius: 4px; overflow: hidden; color: #231C10;">
      <div style="background: #231C10; padding: 20px; text-align: center; border-bottom: 2px solid #E4DEC9;">
        <h1 style="color: #E4DEC9; margin: 0; font-family: Georgia, serif; font-size: 20px; letter-spacing: 2px;">KC Art Works</h1>
        <p style="color: #FFFFFF; margin: 4px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px;">Email Verification & Patron Authentication</p>
      </div>
      <div style="padding: 24px;">
        <p style="font-size: 14px; margin: 0 0 12px;">Namaste ${escapeHtml(params.customerName || 'Collector')},</p>
        <p style="font-size: 13px; line-height: 1.5; color: #4A3E2D; margin: 0 0 20px;">
          Welcome to the sacred art tradition of Nathdwara. Please verify your email address to access your collector account, order history, and insured tracking.
        </p>

        <div style="background: #FFFFFF; border: 2px dashed #E4DEC9; border-radius: 6px; padding: 18px; text-align: center; margin: 20px 0;">
          <span style="font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px; color: #8A6D3B; font-weight: 600; display: block; margin-bottom: 6px;">Email Verification OTP</span>
          <span style="font-family: monospace, Courier; font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #231C10;">${escapeHtml(params.otp)}</span>
          <span style="display: block; font-size: 11px; color: #8A8175; margin-top: 6px;">Valid for 10 minutes</span>
        </div>

        <p style="font-size: 12px; color: #7A694F; line-height: 1.5; margin: 0 0 16px;">
          Enter this 6-digit code on the verification screen to activate your account and proceed to checkout.
        </p>

        <div style="border-top: 1px solid #E4DEC9; padding-top: 14px; font-size: 11px; color: #8A8175; text-align: center;">
          <p style="margin: 0;">KC Art Works • Nathdwara, Rajasthan 313301</p>
          <p style="margin: 4px 0 0;">Customer Care: +91 9079901405</p>
        </div>
      </div>
    </div>
  `;

  await sendSmtpMail({
    to: params.email,
    subject,
    text: textBody,
    html: htmlBody,
    label: 'Email verification OTP',
    throwOnError: true,
  });
}
