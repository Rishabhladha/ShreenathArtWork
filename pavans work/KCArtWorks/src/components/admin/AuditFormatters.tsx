import React from 'react';
import Link from 'next/link';
import { PATHS } from '@/lib/paths';
import { formatPrice } from '@/lib/money';
import { ExternalLink } from 'lucide-react';

export interface FormattedAudit {
  headline: string;
  chips: Array<{ label: string; value: string }>;
  entityLabel: string;
  entityLink?: string;
  actionBadge: { label: string; colorClass: string };
}

/**
 * Translates raw audit log database records into elegant, human-readable
 * presentation items instead of raw JSON dumps.
 */
export function formatAuditEntry(
  entity: string,
  entityId: string | null,
  action: string,
  detailsRaw: string | null
): FormattedAudit {
  let parsed: Record<string, unknown> = {};
  if (detailsRaw) {
    try {
      parsed = JSON.parse(detailsRaw);
    } catch {
      parsed = { note: detailsRaw };
    }
  }

  // 1. Action Badge Styling & Labels
  let actionLabel = action.replace(/_/g, ' ');
  let colorClass = 'bg-[#FFFDF8] text-[#2E2518] border-[#DEC99C] dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700';

  if (action === 'CREATE_PRODUCT' || action.includes('CREATE') || action.includes('ADD')) {
    actionLabel = action.replace('CREATE_', '').replace('ADD_', '') + ' CREATED';
    colorClass = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60';
  } else if (action === 'DELETE_PRODUCT' || action.includes('DELETE') || action.includes('REMOVE') || action.includes('CANCEL')) {
    actionLabel = action.replace('DELETE_', '') + ' REMOVED';
    colorClass = 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60';
  } else if (action === 'UPDATE_ORDER_STATUS') {
    actionLabel = 'ORDER STATUS ADVANCED';
    colorClass = 'bg-[#F8EED3] text-[#8C6205] border-[#DEC99C] dark:bg-[#C59B27]/15 dark:text-[#F0D57A] dark:border-[#C59B27]/30';
  } else if (action.includes('REFUND')) {
    actionLabel = 'REFUND ISSUED';
    colorClass = 'bg-[#F5EFE0] text-[#8C6205] border-[#DEC99C] dark:bg-neutral-800 dark:text-[#F0D57A] dark:border-neutral-700';
  } else if (action === 'EMAIL_VERIFIED') {
    actionLabel = 'EMAIL VERIFIED';
    colorClass = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60';
  } else if (action === 'PASSWORD_RESET') {
    actionLabel = 'PASSWORD RESET';
    colorClass = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60';
  } else if (action.includes('UPDATE') || action.includes('ADJUST')) {
    actionLabel = action.replace('UPDATE_', '').replace('ADJUST_', '') + ' UPDATED';
    colorClass = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60';
  }

  // 2. Entity Links & Humanized Names
  let entityLabel = entity;
  let entityLink: string | undefined;

  switch (entity.toLowerCase()) {
    case 'product':
      entityLabel = 'Artwork Painting';
      if (entityId) entityLink = PATHS.admin.productEdit(entityId);
      break;
    case 'order':
      entityLabel = 'Customer Order';
      if (entityId) entityLink = PATHS.admin.orderDetail(entityId);
      break;
    case 'category':
      entityLabel = 'Artwork Category';
      entityLink = PATHS.admin.categories;
      break;
    case 'coupon':
      entityLabel = 'Discount Coupon';
      entityLink = PATHS.admin.coupons;
      break;
    case 'inventory':
    case 'productvariant':
      entityLabel = 'Stock Inventory';
      entityLink = PATHS.admin.products;
      break;
    case 'customer':
    case 'user':
      entityLabel = 'Collector Account';
      entityLink = PATHS.admin.customers;
      break;
    case 'settings':
    case 'sitesettings':
      entityLabel = 'Gallery Settings';
      entityLink = PATHS.admin.settings;
      break;
    default:
      entityLabel = entity;
  }

  // 3. Extract Human-Friendly Headline and Chips
  let headline = `${entityLabel} modification logged`;
  const chips: Array<{ label: string; value: string }> = [];

  // Product actions
  if (parsed.title) {
    const titleClean = String(parsed.title).trim();
    if (action.includes('CREATE')) {
      headline = `Added new painting: "${titleClean}"`;
    } else if (action.includes('DELETE')) {
      headline = `Removed painting: "${titleClean}"`;
    } else if (action.includes('UPDATE')) {
      headline = `Updated painting details: "${titleClean}"`;
    } else {
      headline = `Artwork: "${titleClean}"`;
    }
  }
  if (parsed.slug) {
    chips.push({ label: 'Slug', value: String(parsed.slug) });
  }

  // Order actions
  if (parsed.orderNumber && parsed.status) {
    headline = `Order ${parsed.orderNumber} advanced to ${parsed.status}`;
    chips.push({ label: 'Order', value: String(parsed.orderNumber) });
    chips.push({ label: 'New Status', value: String(parsed.status) });
  } else if (parsed.oldStatus && parsed.newStatus) {
    headline = `Order status changed: ${parsed.oldStatus} → ${parsed.newStatus}`;
    chips.push({ label: 'Transition', value: `${parsed.oldStatus} → ${parsed.newStatus}` });
  } else if (parsed.orderNumber) {
    headline = `Order: ${parsed.orderNumber}`;
    chips.push({ label: 'Order', value: String(parsed.orderNumber) });
  }
  if (parsed.trackingNumber) {
    chips.push({ label: 'Waybill', value: String(parsed.trackingNumber) });
  }
  if (parsed.courierName) {
    chips.push({ label: 'Courier', value: String(parsed.courierName) });
  }
  if (parsed.amount) {
    chips.push({ label: 'Amount', value: formatPrice(Number(parsed.amount)) });
  }

  // Inventory actions
  if (parsed.sku) {
    chips.push({ label: 'SKU', value: String(parsed.sku) });
  }
  const prevStock = parsed.oldStock ?? parsed.previousStock;
  if (prevStock !== undefined && parsed.newStock !== undefined) {
    headline = `Inventory count adjusted for SKU ${parsed.sku || ''}: ${prevStock} → ${parsed.newStock} units`;
    chips.push({ label: 'Change', value: `${prevStock} → ${parsed.newStock}` });
  }
  if (parsed.reason) {
    chips.push({ label: 'Note', value: String(parsed.reason) });
  }

  // Category actions
  if (parsed.name) {
    headline = `Artwork Category: "${parsed.name}"`;
  }
  if (parsed.deletedName) {
    headline = `Deleted category: "${parsed.deletedName}"`;
  }

  // Coupon actions
  if (parsed.code) {
    headline = `Promo Coupon: "${parsed.code}"`;
    chips.push({ label: 'Code', value: String(parsed.code) });
  }
  if (parsed.discount) {
    chips.push({ label: 'Discount', value: `${parsed.discount}%` });
  }

  // Auth & Security actions
  if (action === 'EMAIL_VERIFIED') {
    headline = `Patron email verified via 6-digit OTP`;
    if (parsed.email) chips.push({ label: 'Email', value: String(parsed.email) });
  }
  if (action === 'PASSWORD_RESET') {
    headline = `Patron password successfully reset`;
    if (parsed.email) chips.push({ label: 'Email', value: String(parsed.email) });
  }

  // Settings actions
  if (Array.isArray(parsed.fieldsUpdated)) {
    headline = `Gallery settings updated (${parsed.fieldsUpdated.length} fields modified)`;
    chips.push({ label: 'Updated', value: parsed.fieldsUpdated.slice(0, 3).join(', ') });
  }

  // Generic fallback: format remaining primitive values without raw JSON
  if (chips.length === 0 && Object.keys(parsed).length > 0) {
    Object.entries(parsed).forEach(([k, v]) => {
      if (k === 'title' || k === 'name' || k === 'note') return;
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        chips.push({ label: k.replace(/([A-Z])/g, ' $1').trim(), value: String(v) });
      }
    });
  }

  return {
    headline,
    chips,
    entityLabel,
    entityLink,
    actionBadge: { label: actionLabel, colorClass },
  };
}

/**
 * React Component for rendering formatted audit row cells.
 */
export function AuditDetailCell({
  entity,
  entityId,
  action,
  detailsRaw,
}: {
  entity: string;
  entityId: string | null;
  action: string;
  detailsRaw: string | null;
}) {
  const formatted = formatAuditEntry(entity, entityId, action, detailsRaw);

  return (
    <div className="space-y-1.5 py-1">
      <div className="flex items-center gap-2">
        <span className="font-semibold text-[#231C10] dark:text-neutral-100 text-xs">
          {formatted.headline}
        </span>
        {formatted.entityLink && (
          <Link
            href={formatted.entityLink}
            className="text-[#8C6205] dark:text-[#E5C158] hover:text-[#7D5903] dark:hover:text-[#F0D57A] inline-flex items-center text-[10px] gap-0.5 font-medium ml-1"
            title="Inspect record"
          >
            <span>View Record</span>
            <ExternalLink className="w-2.5 h-2.5" />
          </Link>
        )}
      </div>

      {formatted.chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {formatted.chips.map((c, i) => (
            <span
              key={i}
              className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 text-[#4A3E2D] dark:text-neutral-300"
            >
              <strong className="text-[#231C10] dark:text-neutral-100 mr-1">{c.label}:</strong> {c.value}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
