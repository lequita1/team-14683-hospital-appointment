import type { ReactNode } from 'react';

export type StatTone = 'sky' | 'teal' | 'amber' | 'green' | 'navy';

const ICON_TONES: Record<StatTone, string> = {
  sky: 'bg-[#ddf6fc] text-[#0e7fa3]',
  teal: 'bg-[#e6f9f6] text-[#1c7568]',
  amber: 'bg-amber-50 text-amber-800',
  green: 'bg-emerald-50 text-emerald-800',
  navy: 'bg-slate-100 text-[#17324d]',
};

export interface StatCardProps {
  label: string;
  value: number | string;
  subtitle?: string;
  tone?: StatTone;
  icon: ReactNode;
}

export function StatCard({
  label,
  value,
  subtitle,
  tone = 'sky',
  icon,
}: StatCardProps) {
  return (
    <div className="card-interactive rounded-[18px] border border-[#dce8f0] bg-white p-5 shadow-[0_8px_24px_-14px_rgba(23,50,77,0.12)]">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#526476]">
            {label}
          </p>
          <p className="text-3xl font-bold tracking-tight text-[#17324d]">
            {value}
          </p>
        </div>
        <div
          aria-hidden="true"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${ICON_TONES[tone]}`}
        >
          {icon}
        </div>
      </div>
      {subtitle && (
        <p className="mt-2.5 text-xs text-[#718497]">{subtitle}</p>
      )}
    </div>
  );
}
