import {
  Bell,
  BookOpen,
  Building2,
  LayoutDashboard,
  Megaphone,
  Settings,
  Ticket,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@/lib/api/types';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
  /** When true the item shows the live unread-notification count. */
  unreadBadge?: boolean;
  end?: boolean;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

const EVERYONE: Role[] = ['STUDENT', 'STAFF', 'ADMIN', 'SUPER_ADMIN'];
const DESK: Role[] = ['STAFF', 'ADMIN', 'SUPER_ADMIN'];
const MANAGERS: Role[] = ['ADMIN', 'SUPER_ADMIN'];
const PLATFORM: Role[] = ['SUPER_ADMIN'];

export const NAV_SECTIONS: NavSection[] = [
  {
    items: [
      { href: '/app', label: 'Dashboard', icon: LayoutDashboard, roles: EVERYONE, end: true },
      { href: '/app/tickets', label: 'Tickets', icon: Ticket, roles: EVERYONE },
      { href: '/app/announcements', label: 'Announcements', icon: Megaphone, roles: EVERYONE },
      { href: '/app/kb', label: 'Knowledge base', icon: BookOpen, roles: EVERYONE },
    ],
  },
  {
    title: 'Manage',
    items: [
      { href: '/app/users', label: 'People', icon: Users, roles: MANAGERS },
      { href: '/app/settings', label: 'Settings', icon: Settings, roles: MANAGERS },
      { href: '/app/admin', label: 'Institutions', icon: Building2, roles: PLATFORM },
    ],
  },
  {
    title: 'You',
    items: [
      { href: '/app/notifications', label: 'Notifications', icon: Bell, roles: EVERYONE, unreadBadge: true },
      { href: '/app/profile', label: 'My profile', icon: UserRound, roles: EVERYONE },
    ],
  },
];

export function navForRole(role: Role | undefined): NavSection[] {
  if (!role) return [];
  return NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.roles.includes(role)),
  })).filter((section) => section.items.length > 0);
}

/** Flattened, role-filtered list — used for `/`-search targets and arrow-key nav. */
export function navItemsForRole(role: Role | undefined): NavItem[] {
  return navForRole(role).flatMap((section) => section.items);
}

export function canAccess(role: Role | undefined, pathname: string): boolean {
  if (!role) return false;
  const items = navItemsForRole(role);
  // Ticket detail/new pages hang off /app/tickets.
  if (items.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))) return true;
  return false;
}

export const isDeskRole = (role: Role | undefined): boolean => Boolean(role && DESK.includes(role));
export const isManagerRole = (role: Role | undefined): boolean => Boolean(role && MANAGERS.includes(role));
export const isPlatformRole = (role: Role | undefined): boolean => Boolean(role && PLATFORM.includes(role));
