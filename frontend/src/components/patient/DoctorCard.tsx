import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import type { Clinician } from '@/types/api';

export function DoctorCard({ clinician }: { clinician: Clinician }) {
  return (
    <article
      aria-labelledby={`clinician-${clinician.id}`}
      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2
              id={`clinician-${clinician.id}`}
              className="text-lg font-semibold text-slate-900"
            >
              {clinician.fullName}
            </h2>
            <p className="text-sm font-medium text-[#0f4c81]">
              {clinician.specialty}
            </p>
          </div>
          <Badge tone={clinician.isActive ? 'success' : 'neutral'}>
            {clinician.isActive ? 'Accepting Bookings' : 'Inactive'}
          </Badge>
        </div>

        <p className="text-xs font-medium text-slate-600">
          Department: <span className="text-slate-800">{clinician.department}</span>
        </p>

        {clinician.bio && (
          <p className="text-sm text-slate-700">{clinician.bio}</p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-slate-200 pt-4">
        <Link
          href={`/doctors/${clinician.id}`}
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          View Profile &amp; Slots
        </Link>
        <Link
          href={`/book?clinicianId=${encodeURIComponent(clinician.id)}`}
          className="inline-flex items-center justify-center rounded-lg bg-[#0f4c81] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#0b3a63]"
        >
          Book Visit
        </Link>
      </div>
    </article>
  );
}
