import React from 'react';

interface AnnouncementBarProps {
  text?: string | null;
  active?: boolean;
}

export function AnnouncementBar({
  text = null,
  active = false,
}: AnnouncementBarProps) {
  if (!active || !text) return null;

  return (
    <aside
      aria-label="Gallery announcement"
      className="bg-[#231C10] text-[#FAF7EE] text-xs py-2 px-4 text-center border-b border-[#3D3222] print:hidden"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-center gap-2">
        <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#C59B27] shrink-0" aria-hidden="true" />
        <p className="leading-snug font-medium lining-nums tabular-nums">{text}</p>
      </div>
    </aside>
  );
}
