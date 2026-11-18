import React from 'react';

export type StatusType =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PACKED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'RETURNED'
  | 'PAID'
  | 'PENDING'
  | 'CREATED'
  | 'AUTHORIZED'
  | 'FAILED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED'
  | 'ACTIVE'
  | 'INACTIVE'
  | 'DRAFT'
  | 'ARCHIVED'
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK'
  | 'IN_STOCK'
  | string;

export const STATUS_PALETTE: Record<string, { color: string; bg: string; border: string; dot: string }> = {
  DELIVERED:   { color: '#047857', bg: '#ECFDF5', border: '#A7F3D0', dot: '#10B981' },
  PAID:        { color: '#047857', bg: '#ECFDF5', border: '#A7F3D0', dot: '#10B981' },
  ACTIVE:      { color: '#047857', bg: '#ECFDF5', border: '#A7F3D0', dot: '#10B981' },
  IN_STOCK:    { color: '#047857', bg: '#ECFDF5', border: '#A7F3D0', dot: '#10B981' },
  CONFIRMED:   { color: '#0369A1', bg: '#F0F9FF', border: '#BAE6FD', dot: '#0284C7' },
  SHIPPED:     { color: '#1D4ED8', bg: '#EFF6FF', border: '#BFDBFE', dot: '#2563EB' },
  PACKED:      { color: '#4338CA', bg: '#EEF2FF', border: '#C7D2FE', dot: '#4F46E5' },
  DISPATCHED:  { color: '#1D4ED8', bg: '#EFF6FF', border: '#BFDBFE', dot: '#2563EB' },
  IN_TRANSIT:  { color: '#1D4ED8', bg: '#EFF6FF', border: '#BFDBFE', dot: '#2563EB' },
  PENDING:     { color: '#B45309', bg: '#FFFBEB', border: '#FDE68A', dot: '#F59E0B' },
  PLACED:      { color: '#B45309', bg: '#FFFBEB', border: '#FDE68A', dot: '#F59E0B' },
  PROCESSING:  { color: '#B45309', bg: '#FFFBEB', border: '#FDE68A', dot: '#F59E0B' },
  LOW_STOCK:   { color: '#B45309', bg: '#FFFBEB', border: '#FDE68A', dot: '#F59E0B' },
  DRAFT:       { color: '#475569', bg: '#F1F5F9', border: '#CBD5E1', dot: '#64748B' },
  INACTIVE:    { color: '#475569', bg: '#F1F5F9', border: '#CBD5E1', dot: '#64748B' },
  ARCHIVED:    { color: '#475569', bg: '#F1F5F9', border: '#CBD5E1', dot: '#64748B' },
  CANCELLED:   { color: '#B91C1C', bg: '#FEF2F2', border: '#FECACA', dot: '#EF4444' },
  FAILED:      { color: '#B91C1C', bg: '#FEF2F2', border: '#FECACA', dot: '#EF4444' },
  OUT_OF_STOCK:{ color: '#B91C1C', bg: '#FEF2F2', border: '#FECACA', dot: '#EF4444' },
  RETURNED:    { color: '#B91C1C', bg: '#FEF2F2', border: '#FECACA', dot: '#EF4444' },
  REFUNDED:    { color: '#6D28D9', bg: '#F5F3FF', border: '#DDD6FE', dot: '#8B5CF6' },
};

interface StatusBadgeProps {
  status: StatusType;
  label?: string;
  className?: string;
}

export function StatusBadge({ status, label, className = '' }: StatusBadgeProps) {
  const norm = (status || '').toUpperCase();
  const displayLabel = label || norm.replace(/_/g, ' ');

  const config = STATUS_PALETTE[norm] || {
    color: '#475569',
    bg: '#F1F5F9',
    border: '#E2E8F0',
    dot: '#64748B',
  };

  return (
    <span
      className={`stamp-badge gap-1.5 ${className}`}
      style={{
        color: config.color,
        background: config.bg,
        borderColor: config.border,
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: config.dot }}
      />
      <span>{displayLabel}</span>
    </span>
  );
}
