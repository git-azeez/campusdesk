'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronsLeft, GraduationCap, Plus, X } from 'lucide-react';
import { Badge, Button, IconButton, buttonVariants } from '@/components/ui';
import { cn } from '@/lib/cn';
import { ROLE_LABEL } from '@/lib/format';
import { navForRole } from '@/lib/portal/nav';
import type { Institution, User } from '@/lib/api/types';

const LINK_SELECTOR = 'a[data-nav-link]';

function isActive(pathname: string, href: string, end?: boolean): boolean {
  if (end) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export interface SidebarProps {
  user: User | null;
  institution: Institution | null;
  unreadCount: number;
  collapsed: boolean;
  onCollapsedChange: (next: boolean) => void;
  /** Slide-over presentation used below 900px. */
  mobile?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({
  user,
  institution,
  unreadCount,
  collapsed,
  onCollapsedChange,
  mobile = false,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const navRef = React.useRef<HTMLElement>(null);
  const sections = React.useMemo(() => navForRole(user?.role), [user?.role]);

  /** Arrow keys move through the nav without leaving it — a real menu, not a list of tabs. */
  const onNavKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return;
    const links = Array.from(navRef.current?.querySelectorAll<HTMLAnchorElement>(LINK_SELECTOR) ?? []);
    if (!links.length) return;
    const current = links.indexOf(document.activeElement as HTMLAnchorElement);
    event.preventDefault();

    let next: number;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = links.length - 1;
    else if (event.key === 'ArrowDown') next = current < 0 ? 0 : (current + 1) % links.length;
    else next = current <= 0 ? links.length - 1 : current - 1;

    links[next]?.focus();
  };

  const rail = collapsed && !mobile;

  return (
    <div
      className={cn(
        'flex h-full flex-col border-r border-line bg-surface',
        rail ? 'w-[72px]' : 'w-[264px]',
        mobile && 'w-[280px] max-w-[85vw] shadow-lg',
      )}
    >
      {/* ---------------------------------------------------------- brand --- */}
      <div className={cn('flex items-center gap-2.5 border-b border-line px-3 py-3.5', rail && 'justify-center px-2')}>
        <span
          className="flex size-9 shrink-0 items-center justify-center rounded-control text-white shadow-sm"
          style={{ backgroundColor: 'var(--cd-tenant-primary, #0E4C92)' }}
          aria-hidden
        >
          {institution?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={institution.logoUrl} alt="" className="size-9 rounded-control object-cover" />
          ) : (
            <GraduationCap className="size-5" />
          )}
        </span>

        {!rail && (
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink" title={institution?.name ?? 'CampusDesk'}>
              {institution?.name ?? 'CampusDesk'}
            </p>
            <p className="truncate text-2xs text-muted">
              {user?.role ? ROLE_LABEL[user.role] : 'Service desk'}
            </p>
          </div>
        )}

        {mobile && (
          <IconButton label="Close navigation" size="iconSm" variant="ghost" onClick={onCloseMobile}>
            <X />
          </IconButton>
        )}
      </div>

      {/* ------------------------------------------------------------ nav --- */}
      <nav
        ref={navRef}
        aria-label="Main"
        onKeyDown={onNavKeyDown}
        className={cn('cd-scroll-dark flex-1 overflow-y-auto px-2 py-3', rail && 'px-1.5')}
      >
        {sections.map((section, sectionIndex) => (
          <div key={section.title ?? `section-${sectionIndex}`} className={cn(sectionIndex > 0 && 'mt-5')}>
            {section.title && !rail && (
              <p className="px-2.5 pb-1.5 text-2xs font-semibold uppercase tracking-[0.14em] text-muted-soft">
                {section.title}
              </p>
            )}
            {rail && section.title && sectionIndex > 0 && <div className="mx-2 mb-2 h-px bg-line" aria-hidden />}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const active = isActive(pathname, item.href, item.end);
                const Icon = item.icon;
                const badgeValue = item.unreadBadge ? unreadCount : 0;

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      data-nav-link
                      aria-current={active ? 'page' : undefined}
                      title={rail ? item.label : undefined}
                      onClick={mobile ? onCloseMobile : undefined}
                      className={cn(
                        'group relative flex items-center gap-2.5 rounded-control px-2.5 py-2 text-sm font-medium transition-colors duration-150',
                        active
                          ? 'bg-brand-50 text-brand-700'
                          : 'text-muted hover:bg-canvas hover:text-ink-soft',
                        rail && 'justify-center px-0',
                      )}
                    >
                      {active && (
                        <span
                          className="absolute inset-y-1.5 left-0 w-[3px] rounded-pill"
                          style={{ backgroundColor: 'var(--cd-tenant-primary, #0E4C92)' }}
                          aria-hidden
                        />
                      )}
                      <Icon className={cn('size-4 shrink-0', active ? 'text-brand-600' : 'text-muted-soft group-hover:text-brand-500')} aria-hidden />
                      {!rail && <span className="min-w-0 flex-1 truncate">{item.label}</span>}
                      {badgeValue > 0 &&
                        (rail ? (
                          <span className="absolute right-1.5 top-1.5 size-2 rounded-pill bg-danger" aria-hidden />
                        ) : (
                          <Badge tone="danger" size="sm" className="shrink-0 tabular-nums">
                            {badgeValue > 99 ? '99+' : badgeValue}
                            <span className="sr-only"> unread notifications</span>
                          </Badge>
                        ))}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* --------------------------------------------------------- footer --- */}
      <div className={cn('space-y-2 border-t border-line p-3', rail && 'px-2')}>
        <Link
          href="/app/tickets/new"
          onClick={mobile ? onCloseMobile : undefined}
          className={cn(buttonVariants({ variant: 'primary', size: rail ? 'icon' : 'sm' }), 'w-full')}
          aria-label={rail ? 'Raise a new ticket' : undefined}
        >
          <Plus aria-hidden />
          {!rail && 'Raise a ticket'}
        </Link>

        {!rail && (
          <p className="px-1 text-2xs leading-relaxed text-muted-soft">
            Press <kbd className="rounded border border-line-strong bg-canvas px-1 font-mono text-2xs">n</kbd> anywhere,{' '}
            <kbd className="rounded border border-line-strong bg-canvas px-1 font-mono text-2xs">/</kbd> to search,{' '}
            <kbd className="rounded border border-line-strong bg-canvas px-1 font-mono text-2xs">?</kbd> for shortcuts.
          </p>
        )}

        {!mobile && (
          <Button
            variant="ghost"
            size="sm"
            className={cn('w-full justify-start text-muted', rail && 'justify-center px-0')}
            onClick={() => onCollapsedChange(!collapsed)}
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            aria-expanded={!collapsed}
          >
            <ChevronsLeft className={cn('size-4 transition-transform', collapsed && 'rotate-180')} aria-hidden />
            {!rail && <span>Collapse</span>}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Slide-over wrapper with backdrop, used below 900px. */
export function MobileSidebar({ open, onClose, ...props }: Omit<SidebarProps, 'mobile' | 'onCloseMobile'> & { open: boolean; onClose: () => void }) {
  const panelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const first = panelRef.current?.querySelector<HTMLElement>('a, button');
    first?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Navigation">
      <div className="absolute inset-0 animate-fade-in bg-brand-950/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div ref={panelRef} className="absolute inset-y-0 left-0 animate-slide-in-left">
        <Sidebar {...props} mobile onCloseMobile={onClose} />
      </div>
    </div>
  );
}
