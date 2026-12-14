import crypto from 'crypto';

// Unambiguous Base32 alphabet (excludes 0, 1, I, O to avoid visual/voice confusion)
const ORDER_ID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const ORDER_ID_SUFFIX_LENGTH = 8;

function getIstDateStamp(date: Date): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
    const compact = formatted.replace(/-/g, '');
    if (/^\d{8}$/.test(compact)) {
      return compact;
    }
  } catch {
    // Fall back to UTC date components
  }
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/**
 * Generates a non-sequential, collision-resistant order number:
 *   ORD-YYYYMMDD-XXXXXXXX (21 chars, compatible with Razorpay's 40-char receipt limit)
 * Uses 40 bits of CSPRNG entropy per day over an unambiguous 32-char alphabet.
 */
export function generateOrderNumber(date: Date = new Date()): string {
  const dateStamp = getIstDateStamp(date);
  let suffix = '';
  for (let i = 0; i < ORDER_ID_SUFFIX_LENGTH; i++) {
    suffix += ORDER_ID_ALPHABET[crypto.randomInt(0, ORDER_ID_ALPHABET.length)];
  }
  return `ORD-${dateStamp}-${suffix}`;
}

export function isOrderNumberUniqueError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { code?: unknown; meta?: { target?: unknown } };
  if (err.code !== 'P2002') return false;
  const target = err.meta?.target;
  if (typeof target === 'string') {
    return target.includes('orderNumber');
  }
  if (Array.isArray(target)) {
    return target.some((entry) => typeof entry === 'string' && entry.includes('orderNumber'));
  }
  return true;
}
