import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'TEAM-14683 Hospital Appointment',
  description:
    'Coordinate clinic appointment availability for patients, receptionists, and clinicians. No medical diagnosis features.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <Link
                href="/"
                className="text-lg font-bold tracking-tight text-[#0f4c81] hover:underline"
              >
                TEAM-14683 Hospital Appointment
              </Link>
              <p className="text-xs text-slate-600">
                CM-PROJ-013 &middot; Appointment availability coordination
              </p>
            </div>

            <nav aria-label="Primary navigation">
              <ul className="flex flex-wrap items-center gap-4 text-sm font-medium text-slate-700">
                <li>
                  <Link href="/" className="hover:text-[#0f4c81] hover:underline">
                    Home
                  </Link>
                </li>
                <li>
                  <a
                    href="#role-portals"
                    className="hover:text-[#0f4c81] hover:underline"
                  >
                    Role Portals
                  </a>
                </li>
                <li>
                  <a
                    href="#api-status-heading"
                    className="hover:text-[#0f4c81] hover:underline"
                  >
                    Service Status
                  </a>
                </li>
              </ul>
            </nav>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10"
        >
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto w-full max-w-5xl px-4 py-5 text-xs text-slate-600 sm:px-6">
            <p>
              TEAM-14683 — Hospital Appointment (CM-PROJ-013). Fictional test
              data only. This application coordinates appointment scheduling and
              does not provide medical diagnosis or clinical triage.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
