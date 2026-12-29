'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';

export function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    user,
    token,
    isAuthenticated,
    isDemoSession,
    authError,
    retrySessionCheck,
    logout,
    isLoading,
  } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const hasPreservedOfflineSession = Boolean(authError && token && !user);

  const navLinks = isAuthenticated
    ? [
        { href: '/', label: 'Home' },
        { href: '/doctors', label: 'Find Doctors' },
        { href: '/dashboard', label: 'Dashboard' },
        { href: '/book', label: 'Book Visit' },
        { href: '/appointments', label: 'My Appointments' },
      ]
    : [
        { href: '/', label: 'Home' },
        { href: '/doctors', label: 'Find Doctors' },
      ];

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await logout();
      setMobileMenuOpen(false);
      router.push('/login');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="relative border-b border-slate-200 bg-white">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="min-w-0">
          <Link
            href="/"
            className="block truncate text-lg font-bold tracking-tight text-[#0f4c81] hover:underline"
          >
            TEAM-14683 Hospital Appointment
          </Link>
          <p className="text-xs text-slate-600">
            CM-PROJ-013 &middot; Patient Scheduling Portal
          </p>
        </div>

        <button
          type="button"
          className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 md:hidden"
          aria-expanded={mobileMenuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? 'Close' : 'Menu'}
        </button>

        <nav
          id="primary-navigation"
          aria-label="Primary navigation"
          className={`${
            mobileMenuOpen ? 'block' : 'hidden'
          } absolute top-full right-0 left-0 z-40 border-b border-slate-200 bg-white px-4 py-4 shadow-md md:static md:block md:border-none md:bg-transparent md:p-0 md:shadow-none`}
        >
          <ul className="flex flex-col gap-2 text-sm font-medium md:flex-row md:items-center md:gap-4">
            {navLinks.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  className={`block rounded-md px-2.5 py-1.5 transition-colors ${
                    isActive(item.href)
                      ? 'bg-blue-50 font-semibold text-[#0f4c81]'
                      : 'text-slate-700 hover:text-[#0f4c81]'
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            ))}

            <li className="border-t border-slate-200 pt-2 md:border-t-0 md:border-l md:pt-0 md:pl-4">
              {isLoading ? (
                <span className="text-xs text-slate-500">Checking session...</span>
              ) : isAuthenticated && user ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-xs font-medium text-slate-700">
                    {user.fullName}
                  </span>
                  <Badge tone={isDemoSession ? 'warning' : 'info'}>
                    {isDemoSession ? 'Demo Patient' : user.role}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    isLoading={signingOut}
                    loadingText="Signing out..."
                    onClick={() => void handleLogout()}
                  >
                    Sign Out
                  </Button>
                </div>
              ) : hasPreservedOfflineSession ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="warning">Session Offline</Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void retrySessionCheck()}
                  >
                    Retry
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    isLoading={signingOut}
                    onClick={() => void handleLogout()}
                  >
                    Sign Out
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg bg-[#0f4c81] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#0b3a63]"
                  >
                    Register
                  </Link>
                </div>
              )}
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
