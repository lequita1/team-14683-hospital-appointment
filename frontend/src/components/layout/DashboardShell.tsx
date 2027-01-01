'use client';

import { useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/hooks/useAuth';
import type { UserRole } from '@/types/api';

export interface SidebarItem {
  id: string;
  label: string;
  badge?: string | number;
  icon: ReactNode;
}

export interface DashboardShellProps {
  role: Extract<UserRole, 'receptionist' | 'clinician'>;
  portalTitle: string;
  portalSubtitle: string;
  items: SidebarItem[];
  activeId: string;
  onSelectItem: (id: string) => void;
  notificationCount?: number;
  headerAction?: ReactNode;
  children: ReactNode;
}

export function DashboardShell({
  role,
  portalTitle,
  portalSubtitle,
  items,
  activeId,
  onSelectItem,
  notificationCount = 0,
  headerAction,
  children,
}: DashboardShellProps) {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const initials = (user?.fullName ?? role)
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const renderSidebarNav = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="space-y-4">
        <div className="rounded-2xl bg-[#ddf6fc]/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <Badge tone="teal">
              {role === 'receptionist' ? 'Receptionist' : 'Clinician'}
            </Badge>
            {notificationCount > 0 && (
              <span
                aria-label={`${notificationCount} active notifications`}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0e7fa3] shadow-2xs"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#18a8d2]" />
                {notificationCount}
              </span>
            )}
          </div>
          <p className="mt-2 text-sm font-bold text-[#17324d]">{portalTitle}</p>
          <p className="text-xs text-[#526476]">{portalSubtitle}</p>
        </div>

        <nav aria-label={`${portalTitle} navigation`}>
          <ul className="space-y-1">
            {items.map((item) => {
              const isActive = item.id === activeId;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      onSelectItem(item.id);
                      if (isMobile) setSidebarOpen(false);
                    }}
                    className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition-all duration-150 ${
                      isActive
                        ? 'border-l-4 border-[#18a8d2] bg-[#ddf6fc] font-semibold text-[#17324d] shadow-2xs'
                        : 'text-[#526476] hover:bg-[#f2fafd] hover:text-[#17324d]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className={`transition-transform duration-150 group-hover:scale-105 ${
                          isActive ? 'text-[#0e7fa3]' : 'text-[#718497]'
                        }`}
                      >
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          isActive
                            ? 'bg-white text-[#0e7fa3]'
                            : 'bg-[#eef6fa] text-[#526476]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      <div className="space-y-3 border-t border-[#e8f1f6] pt-4">
        <div className="flex items-center gap-3 rounded-2xl border border-[#e3eef5] bg-[#f8fcfd] p-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ddf6fc] text-sm font-bold text-[#0e7fa3]"
          >
            {initials}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#17324d]">
              {user?.fullName ?? 'Staff Member'}
            </p>
            <p className="truncate text-xs text-[#718497]">
              {user?.email ?? ''}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => void logout()}
        >
          Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      {/* Mobile / Tablet sidebar bar */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#dce8f0] bg-white px-4 py-3 shadow-xs lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-[#17324d]">{portalTitle}</p>
          <p className="truncate text-xs text-[#718497]">
            {items.find((i) => i.id === activeId)?.label ?? portalSubtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {headerAction}
          <Button
            variant="secondary"
            size="sm"
            aria-expanded={sidebarOpen}
            aria-controls="staff-mobile-drawer"
            onClick={() => setSidebarOpen((prev) => !prev)}
          >
            {sidebarOpen ? 'Hide Menu' : 'Workspace Menu'}
          </Button>
        </div>
      </div>

      {sidebarOpen && (
        <aside
          id="staff-mobile-drawer"
          className="animate-fade-slide-up rounded-[18px] border border-[#dce8f0] bg-white p-4 shadow-md lg:hidden"
        >
          {renderSidebarNav(true)}
        </aside>
      )}

      {/* Desktop sticky sidebar */}
      <aside className="hidden w-64 shrink-0 rounded-[20px] border border-[#dce8f0] bg-white p-5 shadow-[0_8px_24px_-14px_rgba(23,50,77,0.12)] lg:sticky lg:top-22 lg:block">
        {renderSidebarNav(false)}
      </aside>

      {/* Main content area */}
      <div className="min-w-0 flex-1 space-y-6">
        <div
          key={activeId}
          className="animate-fade-slide-up space-y-6"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
