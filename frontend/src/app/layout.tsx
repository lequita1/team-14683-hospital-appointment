import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Header } from '@/components/layout/Header';
import { ToastProvider } from '@/components/ui/Toast';
import { AuthProvider } from '@/hooks/useAuth';
import './globals.css';

export const metadata: Metadata = {
  title: 'CareCoordinate | TEAM-14683 Hospital Appointment',
  description:
    'Coordinate clinic appointment availability, live reception queues, and visit workflows for patients, receptionists, and clinicians.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col bg-[#f8fcfd] text-[#17324d] antialiased">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

        <AuthProvider>
          <ToastProvider>
            <Header />

            <main
              id="main-content"
              className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8"
            >
              {children}
            </main>
          </ToastProvider>
        </AuthProvider>

        <footer className="border-t border-[#dce8f0] bg-white">
          <div className="mx-auto w-full max-w-7xl px-4 py-5 text-xs text-[#526476] sm:px-6">
            <p>
              TEAM-14683 — Hospital Appointment (CM-PROJ-013). Fictional test
              data only. Coordinates appointment scheduling and queue flow without
              medical diagnosis or clinical triage.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
