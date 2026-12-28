import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Header } from '@/components/layout/Header';
import { AuthProvider } from '@/hooks/useAuth';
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

        <AuthProvider>
          <Header />

          <main
            id="main-content"
            className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10"
          >
            {children}
          </main>
        </AuthProvider>

        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto w-full max-w-6xl px-4 py-5 text-xs text-slate-600 sm:px-6">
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
