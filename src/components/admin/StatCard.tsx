import React from 'react';
import Link from 'next/link';
import { type LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  accent?: string;
  href?: string;
  trend?: string;
  trendPositive?: boolean;
}

export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = '#2563EB',
  href,
  trend,
  trendPositive,
}: StatCardProps) {
  const content = (
    <div className="stat-card p-5 text-left flex flex-col justify-between h-full group">
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider font-mono text-slate-500">
          {label}
        </span>
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center transition-transform group-hover:scale-105 shrink-0"
          style={{ background: `${accent}14`, color: accent }}
        >
          <Icon size={16} strokeWidth={2.2} />
        </div>
      </div>

      <div>
        <div
          className="font-display font-bold text-2xl sm:text-[26px] font-mono-data text-slate-900 tracking-tight leading-none"
        >
          {value}
        </div>

        {(sublabel || trend) && (
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-2 font-mono">
            {trend && (
              <span
                className="font-semibold px-1.5 py-0.5 rounded text-[10px]"
                style={{
                  color: trendPositive ? '#047857' : '#475569',
                  background: trendPositive ? '#ECFDF5' : '#F1F5F9',
                  border: `1px solid ${trendPositive ? '#A7F3D0' : '#E2E8F0'}`,
                }}
              >
                {trend}
              </span>
            )}
            {sublabel && <span className="truncate">{sublabel}</span>}
          </div>
        )}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl">
        {content}
      </Link>
    );
  }

  return content;
}
