import type { UserRole } from '@/types/api';

export interface NavItem {
  id: string;
  href: string;
  label: string;
  badge?: string;
}

export function getNavItemsForRole(role?: UserRole | null): NavItem[] {
  switch (role) {
    case 'receptionist':
      return [
        { id: 'overview', href: '/receptionist', label: 'Reception Desk' },
        {
          id: 'appointments',
          href: '/receptionist?view=appointments',
          label: 'Appointments',
        },
        {
          id: 'patients',
          href: '/receptionist?view=patients',
          label: 'Patients',
        },
        {
          id: 'queue',
          href: '/receptionist?view=queue',
          label: 'Queue Management',
        },
        {
          id: 'reminders',
          href: '/receptionist?view=reminders',
          label: 'Reminders',
        },
        {
          id: 'profile',
          href: '/receptionist?view=profile',
          label: 'Profile & Settings',
        },
      ];
    case 'clinician':
      return [
        { id: 'overview', href: '/clinician', label: 'Clinician Workspace' },
        {
          id: 'schedule',
          href: '/clinician?view=schedule',
          label: 'Appointments',
        },
        {
          id: 'queue',
          href: '/clinician?view=queue',
          label: 'My Queue',
        },
        {
          id: 'profile',
          href: '/clinician?view=profile',
          label: 'Profile & Settings',
        },
      ];
    case 'patient':
      return [
        { id: 'home', href: '/', label: 'Home' },
        { id: 'doctors', href: '/doctors', label: 'Find Doctors' },
        { id: 'dashboard', href: '/dashboard', label: 'Dashboard' },
        { id: 'book', href: '/book', label: 'Book Visit' },
        { id: 'appointments', href: '/appointments', label: 'My Appointments' },
      ];
    default:
      return [
        { id: 'home', href: '/', label: 'Home' },
        { id: 'doctors', href: '/doctors', label: 'Find Doctors' },
      ];
  }
}

export function getTopBarNavItems(role?: UserRole | null): NavItem[] {
  if (role === 'receptionist') {
    return [
      { id: 'home', href: '/', label: 'Home' },
      { id: 'receptionist', href: '/receptionist', label: 'Reception Desk' },
      {
        id: 'queue',
        href: '/receptionist?view=queue',
        label: 'Live Queue',
      },
      {
        id: 'patients',
        href: '/receptionist?view=patients',
        label: 'Patients',
      },
    ];
  }
  if (role === 'clinician') {
    return [
      { id: 'home', href: '/', label: 'Home' },
      { id: 'clinician', href: '/clinician', label: 'Clinician Workspace' },
      {
        id: 'queue',
        href: '/clinician?view=queue',
        label: 'My Queue',
      },
    ];
  }
  return getNavItemsForRole(role);
}
