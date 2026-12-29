import Link from 'next/link';
import { ApiStatusCard } from '@/components/ui/ApiStatusCard';

const ROLE_PORTALS = [
  {
    id: 'patient',
    title: 'Patient Portal',
    routeGroup: 'src/app/(patient)',
    owner: 'Member 4 (Core 01–03)',
    summary:
      'Browse clinicians, view open time slots, book visits, and reschedule or cancel appointments.',
    status: 'Active',
    ctaHref: '/doctors',
    ctaLabel: 'Browse Doctors',
  },
  {
    id: 'receptionist',
    title: 'Receptionist Desk',
    routeGroup: 'src/app/(receptionist)',
    owner: 'Member 5 (Core 04–05)',
    summary:
      'Check in arriving patients, issue queue tickets, manage live queue order, and trigger sandbox reminders.',
    status: 'Planned',
  },
  {
    id: 'clinician',
    title: 'Clinician Workspace',
    routeGroup: 'src/app/(clinician)',
    owner: 'Member 5 (Core 04, 06)',
    summary:
      'Review assigned daily appointments, advance consultations, and manage role-restricted internal notes.',
    status: 'Planned',
  },
];

const JOURNEY_STEPS = [
  'Find clinician',
  'Book',
  'Check in',
  'Complete visit',
];

export default function HomePage() {
  return (
    <div className="space-y-10">
      <section
        aria-labelledby="hero-heading"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <p className="text-xs font-semibold uppercase tracking-wide text-[#0f4c81]">
          TEAM-14683 &middot; Patient Scheduling
        </p>
        <h1
          id="hero-heading"
          className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
        >
          Hospital Appointment Coordination
        </h1>
        <p className="mt-3 max-w-2xl text-base text-slate-700">
          Coordinate appointment availability — no medical diagnosis. Search
          clinicians by specialty, inspect real-time slot openings, and manage
          your upcoming visits in one accessible portal.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/doctors"
            className="inline-flex items-center rounded-lg bg-[#0f4c81] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b3a63]"
          >
            Find a Doctor
          </Link>
          <Link
            href="/book"
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Book Appointment
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Patient Dashboard
          </Link>
        </div>

        <ol
          aria-label="Primary appointment journey"
          className="mt-6 flex flex-wrap items-center gap-2 text-sm"
        >
          {JOURNEY_STEPS.map((step, index) => (
            <li key={step} className="inline-flex items-center gap-2">
              <span className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 font-medium text-slate-800">
                {index + 1}. {step}
              </span>
              {index < JOURNEY_STEPS.length - 1 && (
                <span aria-hidden="true" className="text-slate-400">
                  &rarr;
                </span>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section id="role-portals" aria-labelledby="role-portals-heading">
        <div className="mb-4">
          <h2
            id="role-portals-heading"
            className="text-xl font-semibold text-slate-900"
          >
            Role Portals
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Dedicated route groups support parallel team development across{' '}
            <code className="rounded bg-slate-200 px-1 py-0.5 text-xs text-slate-800">
              dev
            </code>
            .
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {ROLE_PORTALS.map((portal) => (
            <article
              key={portal.id}
              aria-labelledby={`portal-${portal.id}`}
              className="flex flex-col justify-between rounded-xl border border-slate-300 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3
                    id={`portal-${portal.id}`}
                    className="text-base font-semibold text-slate-900"
                  >
                    {portal.title}
                  </h3>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      portal.status === 'Active'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-slate-300 bg-slate-100 text-slate-700'
                    }`}
                  >
                    {portal.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-700">{portal.summary}</p>
              </div>

              <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-600">
                <p>
                  <span className="font-semibold text-slate-800">Owner:</span>{' '}
                  {portal.owner}
                </p>
                <p className="mt-1">
                  <span className="font-semibold text-slate-800">Folder:</span>{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-800">
                    {portal.routeGroup}
                  </code>
                </p>
                {portal.ctaHref && portal.ctaLabel && (
                  <div className="mt-3">
                    <Link
                      href={portal.ctaHref}
                      className="inline-flex items-center text-sm font-semibold text-[#0f4c81] hover:underline"
                    >
                      {portal.ctaLabel} &rarr;
                    </Link>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <ApiStatusCard />
    </div>
  );
}
