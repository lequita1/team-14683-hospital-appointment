import Link from 'next/link';
import { ApiStatusCard } from '@/components/ui/ApiStatusCard';

const PATIENT_ACTION_TILES = [
  {
    href: '/doctors',
    title: 'Find a Doctor',
    subtitle: 'Search by specialty',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} className="h-6 w-6">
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
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} className="h-6 w-6">
        <rect x="3" y="4" width="18" height="18" rx="2.5" />
        <path strokeLinecap="round" d="M16 2v4M8 2v4M3 10h18M9 15l2 2 4-4" />
      </svg>
    ),
  },
  {
    href: '/appointments',
    title: 'My Appointments',
    subtitle: 'Reschedule or cancel',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} className="h-6 w-6">
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
      </svg>
    ),
  },
  {
    href: '/dashboard',
    title: 'Patient Dashboard',
    subtitle: 'Upcoming & history',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} className="h-6 w-6">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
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

const JOURNEY_STEPS = [
  {
    step: '1',
    title: 'Search Clinicians',
    detail: 'Filter active doctors by specialty, department, or name.',
  },
  {
    step: '2',
    title: 'Pick an Open Slot',
    detail: 'View real-time availability and reserve your preferred time.',
  },
  {
    step: '3',
    title: 'Manage Anytime',
    detail: 'Reschedule to a new slot or cancel cleanly in one click.',
  },
];

const TRUST_PILLARS = [
  {
    title: 'Atomic Slot Locking',
    description:
      'Prevents double-booking and releases cancelled or rescheduled slots immediately.',
  },
  {
    title: 'Clear Visit History',
    description:
      'Track upcoming bookings, past consultations, and appointment status updates in one place.',
  },
  {
    title: 'Accessible by Design',
    description:
      'Built for keyboard navigation, screen readers, and comfortable readability on any device.',
  },
];

export default function HomePage() {
  return (
    <div className="animate-fade-slide-up space-y-12">
      {/* Hero Banner with Balanced Right-Side Card + Solid White Quick-Action Tiles */}
      <section aria-labelledby="hero-heading" className="relative pb-10 sm:pb-12">
        <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-r from-[#0e6b8e] via-[#1289b3] to-[#18a8d2] px-6 pt-10 pb-20 text-white shadow-[0_18px_40px_-20px_rgba(14,127,163,0.55)] sm:px-10 sm:pt-12 sm:pb-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full bg-white/10 blur-2xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-[#35b9a5]/25 blur-2xl"
          />

          <div className="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold tracking-wide text-white backdrop-blur-xs">
                TEAM-14683 &middot; Outpatient Appointment Portal
              </span>
              <h1
                id="hero-heading"
                className="text-3xl font-bold tracking-tight text-white sm:text-5xl sm:leading-[1.15]"
              >
                Medical care coordination with compassion.
              </h1>
              <p className="max-w-xl text-sm text-white/90 sm:text-base">
                Browse outpatient specialists, inspect real-time slot
                availability, and manage your upcoming hospital visits in one
                welcoming portal.
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  href="/doctors"
                  className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#0e6b8e] shadow-sm transition-transform hover:scale-[1.02] hover:bg-[#ddf6fc]"
                >
                  Explore Doctors <span aria-hidden="true">&rsaquo;</span>
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
                >
                  Sign In
                </Link>
              </div>
            </div>

            {/* Right-side Hero Visual Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/25 bg-white/95 p-5 text-[#17324d] shadow-xl backdrop-blur-xs">
                <div className="flex items-center justify-between gap-2 border-b border-[#e8f1f6] pb-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ddf6fc] text-[#0e7fa3]"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        className="h-5 w-5"
                      >
                        <rect x="3" y="4" width="18" height="18" rx="2.5" />
                        <path strokeLinecap="round" d="M16 2v4M8 2v4M3 10h18" />
                      </svg>
                    </span>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#0e7fa3]">
                        Outpatient Scheduling
                      </p>
                      <p className="text-sm font-bold text-[#17324d]">
                        Quick Visit Overview
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#e6f9f6] px-2.5 py-0.5 text-[11px] font-semibold text-[#135c51]">
                    Live Slots
                  </span>
                </div>

                <ul className="mt-4 space-y-2.5 text-xs">
                  <li className="flex items-center justify-between rounded-xl bg-[#f8fcfd] px-3.5 py-2.5">
                    <span className="font-medium text-[#526476]">
                      Active Outpatient Specialties
                    </span>
                    <span className="font-bold text-[#17324d]">6 Clinics</span>
                  </li>
                  <li className="flex items-center justify-between rounded-xl bg-[#f8fcfd] px-3.5 py-2.5">
                    <span className="font-medium text-[#526476]">
                      Slot Duration
                    </span>
                    <span className="font-bold text-[#17324d]">30 mins</span>
                  </li>
                  <li className="flex items-center justify-between rounded-xl bg-[#f8fcfd] px-3.5 py-2.5">
                    <span className="font-medium text-[#526476]">
                      Booking Confirmation
                    </span>
                    <span className="font-bold text-[#0e7fa3]">Instant</span>
                  </li>
                </ul>

                <p className="mt-3 text-[11px] text-[#718497]">
                  Coordinates appointment availability only — no medical
                  diagnosis features.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Overlapping 4-Tile Solid White Quick-Action Strip */}
        <div className="relative z-20 mx-3 -mt-12 grid grid-cols-1 gap-3 sm:mx-6 sm:grid-cols-2 lg:grid-cols-4">
          {PATIENT_ACTION_TILES.map((tile) => (
            <Link
              key={tile.href}
              href={tile.href}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-[#dce8f0] bg-white p-4 text-[#17324d] shadow-[0_12px_28px_-14px_rgba(23,50,77,0.18)] transition-all duration-200 hover:-translate-y-1 hover:border-[#18a8d2] hover:shadow-lg"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ddf6fc] text-[#0e7fa3] transition-transform duration-200 group-hover:scale-105">
                  {tile.icon}
                </div>
                <div>
                  <p className="text-sm font-bold leading-snug text-[#17324d]">
                    {tile.title}
                  </p>
                  <p className="text-xs text-[#526476]">{tile.subtitle}</p>
                </div>
              </div>
              <span
                aria-hidden="true"
                className="text-lg font-bold text-[#0e7fa3] transition-transform duration-200 group-hover:translate-x-0.5"
              >
                &rsaquo;
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Outpatient Specialties Grid */}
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

      {/* Patient Appointment Journey */}
      <section aria-labelledby="journey-heading" className="space-y-5">
        <div>
          <h2
            id="journey-heading"
            className="text-2xl font-bold text-[#17324d]"
          >
            How Appointment Booking Works
          </h2>
          <p className="mt-1 text-sm text-[#526476]">
            Three simple steps to schedule or update your outpatient visit.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {JOURNEY_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-[18px] border border-[#dce8f0] bg-white p-6 shadow-[0_8px_24px_-14px_rgba(23,50,77,0.12)]"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#ddf6fc] text-sm font-bold text-[#0e7fa3]">
                {item.step}
              </span>
              <h3 className="mt-3 text-base font-bold text-[#17324d]">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm text-[#526476]">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Trust & Workflow Split Section */}
      <section
        aria-labelledby="trust-heading"
        className="grid grid-cols-1 items-center gap-6 rounded-[22px] border border-[#dce8f0] bg-white p-6 shadow-[0_8px_24px_-14px_rgba(23,50,77,0.12)] lg:grid-cols-12 lg:p-8"
      >
        <div className="rounded-2xl bg-gradient-to-br from-[#ddf6fc] via-[#eefaff] to-[#e6f9f6] p-6 lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0e7fa3]">
            Patient-First Scheduling
          </p>
          <h2
            id="trust-heading"
            className="mt-2 text-2xl font-bold text-[#17324d]"
          >
            Built for smooth appointment coordination.
          </h2>
          <p className="mt-2 text-sm text-[#526476]">
            Designed around fictional test workflows so patients can find
            clinicians, book open slots, and manage visits effortlessly.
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
