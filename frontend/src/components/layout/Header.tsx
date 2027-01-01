'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import { getTopBarNavItems } from '@/lib/navigation';

function HeaderContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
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
  const [quickSearch, setQuickSearch] = useState('');
  const hasPreservedOfflineSession = Boolean(authError && token && !user);

  const navLinks = getTopBarNavItems(isAuthenticated ? user?.role : null);
  const currentView = searchParams.get('view');

  const isActive = (href: string) => {
    const [basePath, query] = href.split('?');
    if (query) {
      const sp = new URLSearchParams(query);
      return pathname === basePath && currentView === sp.get('view');
    }
    if (basePath === '/') return pathname === '/';
    if (basePath === '/receptionist' || basePath === '/clinician') {
      return pathname === basePath && !currentView;
    }
    return pathname.startsWith(basePath);
  };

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
    <header className="sticky top-0 z-30 border-b border-[#dce8f0] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#ddf6fc] text-[#0e7fa3] shadow-xs transition-transform hover:scale-105"
            aria-label="TEAM-14683 Hospital Appointment Home"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              className="h-5 w-5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 5v14M5 12h14"
              />
            </svg>
          </Link>
          <div className="min-w-0">
            <Link
              href="/"
              className="block truncate text-base font-bold tracking-tight text-[#17324d] hover:text-[#0e7fa3] sm:text-lg"
            >
              CareCoordinate
            </Link>
            <p className="truncate text-[11px] font-medium text-[#718497]">
              TEAM-14683 &middot; Hospital Appointment System
            </p>
          </div>
        </div>

        <form
          role="search"
          aria-label="Quick clinician search"
          onSubmit={(e) => {
            e.preventDefault();
            const q = quickSearch.trim();
            router.push(
              q ? `/doctors?search=${encodeURIComponent(q)}` : '/doctors'
            );
          }}
          className="hidden max-w-xs flex-1 items-center gap-2 rounded-full border border-[#dce8f0] bg-[#f8fcfd] px-3.5 py-1.5 focus-within:border-[#0e7fa3] focus-within:ring-2 focus-within:ring-[#0e7fa3]/40 lg:flex"
        >
          <span aria-hidden="true" className="text-xs text-[#718497]">
            🔍
          </span>
          <input
            type="search"
            aria-label="Search doctors or specialties"
            placeholder="Search doctors or specialties..."
            value={quickSearch}
            onChange={(e) => setQuickSearch(e.target.value)}
            className="w-full bg-transparent text-xs text-[#17324d] placeholder:text-[#718497] focus:outline-none"
          />
        </form>

        <button
          type="button"
          className="inline-flex items-center rounded-xl border border-[#d0e2ec] bg-white px-3 py-1.5 text-sm font-semibold text-[#17324d] hover:bg-[#f2fafd] md:hidden"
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
          } absolute top-full right-0 left-0 z-40 border-b border-[#dce8f0] bg-white px-4 py-4 shadow-lg md:static md:block md:border-none md:bg-transparent md:p-0 md:shadow-none`}
        >
          <ul className="flex flex-col gap-1.5 text-sm font-medium md:flex-row md:items-center md:gap-2">
            {navLinks.map((item) => {
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`block rounded-xl px-3 py-1.5 transition-all duration-150 ${
                      active
                        ? 'bg-[#ddf6fc] font-semibold text-[#17324d] shadow-2xs'
                        : 'text-[#526476] hover:bg-[#f2fafd] hover:text-[#17324d]'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}

            <li className="border-t border-[#e8f1f6] pt-2 md:border-t-0 md:border-l md:pt-0 md:pl-3">
              {isLoading ? (
                <span className="text-xs text-[#718497]">Checking session...</span>
              ) : isAuthenticated && user ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ddf6fc] text-xs font-bold text-[#0e7fa3]"
                    >
                      {user.fullName
                        .split(' ')
                        .map((part) => part[0])
                        .filter(Boolean)
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </span>
                    <span className="text-xs font-semibold text-[#17324d]">
                      {user.fullName}
                    </span>
                  </div>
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
                    className="rounded-xl border border-[#d0e2ec] bg-white px-3.5 py-1.5 text-sm font-semibold text-[#17324d] hover:bg-[#f2fafd]"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-xl bg-[#0e7fa3] px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-[#0b6480]"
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

export function Header() {
  return (
    <Suspense
      fallback={
        <header className="border-b border-[#dce8f0] bg-white">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
            <span className="text-lg font-bold text-[#17324d]">CareCoordinate</span>
          </div>
        </header>
      }
    >
      <HeaderContent />
    </Suspense>
  );
}
