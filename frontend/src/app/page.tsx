import Link from 'next/link';
import { ApiStatusCard } from '@/components/ui/ApiStatusCard';

const QUICK_ACTION_TILES = [
  {
    href: '/doctors',
    title: 'Doctor Directory',
    subtitle: 'Search by specialty',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} className="h-7 w-7">
        <circle cx="11" cy="11" r="7" />
        <path strokeLinecap="round" d="m20 20-3.5-3.5" />
      </svg>
    ),
  },
  {
    href: '/book',
    title: 'Book Appointment',
    subtitle: 'Reserve open slots',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} className="h-7 w-7">
        <rect x="3" y="4" width="18" height="18" rx="2.5" />
        <path strokeLinecap="round" d="M16 2v4M8 2v4M3 10h18M9 15l2 2 4-4" />
      </svg>
    ),
  },
  {
    href: '/receptionist',
    title: 'Receptionist Desk',
    subtitle: 'Check-in & queue',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} className="h-7 w-7">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
      </svg>
    ),
  },
  {
    href: '/clinician',
    title: 'Clinician Workspace',
    subtitle: 'Consultations & notes',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} className="h-7 w-7">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16M4 12h16" />
      </svg>
    ),
  },
];

const SPECIALTY_CENTERS = [
  {
    name: 'Family Medicine',
    tag: 'Primary Care',
    summary:
      'Preventive check-in visits, continuity follow-ups, and outpatient scheduling coordination.',
    accent: 'bg-[#ddf6fc] text-[#0e7fa3]',
  },
  {
    name: 'Cardiology',
    tag: 'Heart & Vascular',
    summary:
      'Scheduled cardiovascular outpatient consultations and routine blood-pressure follow-up slots.',
    accent: 'bg-[#fdece9] text-[#c04736]',
  },
  {
    name: 'Pediatrics',
    tag: 'Children & Youth',
    summary:
      'Coordinated pediatric wellness visits, check-in queues, and family appointment reminders.',
    accent: 'bg-[#e6f9f6] text-[#135c51]',
  },
  {
    name: 'Orthopedics',
    tag: 'Mobility Clinic',
    summary:
      'Structured outpatient consultations and follow-up visit scheduling across specialist teams.',
    accent: 'bg-[#eef4f8] text-[#17324d]',
  },
];

const ROLE_PORTALS = [
  {
    id: 'patient',
    title: 'Patient Portal',
    routeGroup: 'src/app/(patient)',
    owner: 'Core 01–03',
    summary:
      'Browse clinicians, inspect open time slots, book visits, and reschedule or cancel appointments.',
    status: 'Active',
    ctaHref: '/doctors',
    ctaLabel: 'Browse Doctors',
  },
  {
    id: 'receptionist',
    title: 'Receptionist Desk',
    routeGroup: 'src/app/(receptionist)',
    owner: 'Core 04–05',
    summary:
      'Check in arriving patients, issue queue tickets, manage live queue order, and trigger sandbox reminders.',
    status: 'Active',
    ctaHref: '/receptionist',
    ctaLabel: 'Open Reception Desk',
  },
  {
    id: 'clinician',
    title: 'Clinician Workspace',
    routeGroup: 'src/app/(clinician)',
    owner: 'Core 04, 06',
    summary:
      'Review assigned daily appointments, advance consultations, and manage role-restricted internal notes.',
    status: 'Active',
    ctaHref: '/clinician',
    ctaLabel: 'Open Clinician Workspace',
  },
];

const TRUST_PILLARS = [
  {
    title: 'Atomic Slot Locking',
    description:
      'MongoDB transactions prevent double-booking and release cancelled or rescheduled slots immediately.',
  },
  {
    title: 'Live Reception Check-In Queue',
    description:
      'Seamless ticket numbering and real-time queue transitions from Waiting to Completed.',
  },
  {
    title: 'Role-Restricted Coordination Notes',
    description:
      'Strict server-side RBAC keeps clinician_only notes isolated from patients and receptionists.',
  },
];

export default function HomePage() {
  return (
    <div className="animate-fade-slide-up space-y-12">
      {/* Reference-inspired Hero Banner + Overlapping Sky-Blue Action Strip */}
      <section aria-labelledby="hero-heading" className="relative pb-10 sm:pb-12">
        <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#0e6b8e] via-[#1289b3] to-[#18a8d2] px-6 pt-10 pb-20 text-white shadow-[0_18px_40px_-20px_rgba(14,127,163,0.55)] sm:px-10 sm:pt-14 sm:pb-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full bg-white/10 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-[#35b9a5]/25 blur-2xl"
          />

          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-white backdrop-blur-xs">
              TEAM-14683 &middot; Hospital Appointment Platform
            </span>
            <h1
              id="hero-heading"
              className="text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.15]"
            >
              Medical care coordination with compassion.
            </h1>
            <p className="max-w-xl text-sm text-white/90 sm:text-base">
              Streamline outpatient appointment booking, live front-desk queue
              check-ins, and clinician consultation workflows in one welcoming
              platform.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/book"
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#0e6b8e] shadow-sm transition-transform hover:scale-[1.02] hover:bg-[#ddf6fc]"
              >
                Book Appointment <span aria-hidden="true">&rsaquo;</span>
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
              >
                Staff &amp; Patient Sign In
              </Link>
            </div>
          </div>
        </div>

        {/* Overlapping 4-Tile Sky-Blue Quick Action Strip */}
        <div className="relative z-20 mx-3 -mt-12 grid grid-cols-1 gap-3 sm:mx-6 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_ACTION_TILES.map((tile) => (
            <Link
              key={tile.href}
              href={tile.href}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-white/30 bg-gradient-to-br from-[#0e7fa3] to-[#18a8d2] p-4 text-white shadow-[0_12px_26px_-12px_rgba(14,127,163,0.55)] transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white transition-transform duration-200 group-hover:scale-105">
                  {tile.icon}
                </div>
                <div>
                  <p className="text-sm font-bold leading-snug text-white">
                    {tile.title}
                  </p>
                  <p className="text-xs text-white/85">{tile.subtitle}</p>
                </div>
              </div>
              <span
                aria-hidden="true"
                className="text-lg font-bold text-white/90 transition-transform duration-200 group-hover:translate-x-0.5"
              >
                &rsaquo;
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Centre of Excellence-inspired Outpatient Clinics Grid */}
      <section aria-labelledby="centers-heading" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="centers-heading"
              className="text-2xl font-bold text-[#17324d]"
            >
              Outpatient Care Units
            </h2>
            <p className="mt-1 text-sm text-[#526476]">
              Explore active clinician specialties available for instant slot
              scheduling.
            </p>
          </div>
          <Link
            href="/doctors"
            className="text-sm font-semibold text-[#0e7fa3] hover:underline"
          >
            View All Doctors &rsaquo;
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SPECIALTY_CENTERS.map((center) => (
            <Link
              key={center.name}
              href={`/doctors?specialty=${encodeURIComponent(center.name)}`}
              className="card-interactive flex flex-col justify-between rounded-[18px] border border-[#dce8f0] bg-white p-5 shadow-[0_8px_24px_-14px_rgba(23,50,77,0.12)]"
            >
              <div className="space-y-3">
                <span
                  className={`inline-flex rounded-xl px-3 py-1 text-xs font-bold ${center.accent}`}
                >
                  {center.tag}
                </span>
                <h3 className="text-base font-bold text-[#17324d]">
                  {center.name}
                </h3>
                <p className="text-xs leading-relaxed text-[#526476]">
                  {center.summary}
                </p>
              </div>
              <p className="mt-4 text-xs font-semibold text-[#0e7fa3]">
                Check open slots &rsaquo;
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Role Portals */}
      <section id="role-portals" aria-labelledby="role-portals-heading">
        <div className="mb-4">
          <h2
            id="role-portals-heading"
            className="text-2xl font-bold text-[#17324d]"
          >
            Role Portals
          </h2>
          <p className="mt-1 text-sm text-[#526476]">
            Dedicated role-protected workspaces connected to{' '}
            <code className="rounded bg-[#ddf6fc] px-1.5 py-0.5 text-xs text-[#17324d]">
              /api/v1
            </code>
            .
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {ROLE_PORTALS.map((portal) => (
            <article
              key={portal.id}
              aria-labelledby={`portal-${portal.id}`}
              className="card-interactive flex flex-col justify-between rounded-[18px] border border-[#dce8f0] bg-white p-6 shadow-[0_8px_24px_-14px_rgba(23,50,77,0.12)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3
                    id={`portal-${portal.id}`}
                    className="text-base font-bold text-[#17324d]"
                  >
                    {portal.title}
                  </h3>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                    {portal.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#526476]">{portal.summary}</p>
              </div>

              <div className="mt-4 border-t border-[#e8f1f6] pt-3 text-xs text-[#718497]">
                <p>
                  <span className="font-semibold text-[#17324d]">Scope:</span>{' '}
                  {portal.owner}
                </p>
                <p className="mt-1">
                  <span className="font-semibold text-[#17324d]">Folder:</span>{' '}
                  <code className="rounded bg-[#f8fcfd] px-1 py-0.5 text-[#17324d]">
                    {portal.routeGroup}
                  </code>
                </p>
                <div className="mt-3">
                  <Link
                    href={portal.ctaHref}
                    className="inline-flex items-center text-sm font-semibold text-[#0e7fa3] hover:underline"
                  >
                    {portal.ctaLabel} &rarr;
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Reference-inspired Trust & Workflow Split Section */}
      <section
        aria-labelledby="trust-heading"
        className="grid grid-cols-1 items-center gap-6 rounded-[22px] border border-[#dce8f0] bg-white p-6 shadow-[0_8px_24px_-14px_rgba(23,50,77,0.12)] lg:grid-cols-12 lg:p-8"
      >
        <div className="rounded-2xl bg-gradient-to-br from-[#ddf6fc] via-[#eefaff] to-[#e6f9f6] p-6 lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0e7fa3]">
            Reliable Care Operations
          </p>
          <h2
            id="trust-heading"
            className="mt-2 text-2xl font-bold text-[#17324d]"
          >
            Built for smooth hospital coordination.
          </h2>
          <p className="mt-2 text-sm text-[#526476]">
            Designed around fictional test workflows to coordinate scheduling,
            front-desk queues, and sandbox reminders cleanly across every screen
            size.
          </p>
        </div>

        <ul className="space-y-4 lg:col-span-7">
          {TRUST_PILLARS.map((pillar) => (
            <li
              key={pillar.title}
              className="flex items-start gap-3.5 rounded-2xl border border-[#eef4f8] bg-[#f8fcfd] p-4"
            >
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ddf6fc] text-sm font-bold text-[#0e7fa3]"
              >
                ✓
              </span>
              <div>
                <h3 className="text-sm font-bold text-[#17324d]">
                  {pillar.title}
                </h3>
                <p className="mt-0.5 text-xs text-[#526476]">
                  {pillar.description}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <ApiStatusCard />
    </div>
  );
}
