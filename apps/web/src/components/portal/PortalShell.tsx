'use client';

/**
 * The authenticated application shell.
 *
 * Owns: the redirect-to-/login guard, tenant branding (`--cd-tenant-primary`),
 * the collapsible sidebar (slide-over below 900px), the top bar with global
 * search + notifications + user menu, and the global keyboard shortcuts.
 *
 * Rendered by `(portal)/layout.tsx` inside `<SessionProvider>`.
 */
import * as React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { Button, EmptyState, Spinner } from '@/components/ui';
import { cn } from '@/lib/cn';
import { ROLE_LABEL } from '@/lib/format';
import { useSession } from '@/lib/auth/session';
import { useInstitution, useMarkNotificationRead, useUnreadCount } from '@/lib/api/hooks';
import { useIsDesktop, usePersistentState } from '@/lib/portal/hooks';
import { canAccess } from '@/lib/portal/nav';
import { sanitizeBrandColor, tenantSoftColor } from '@/lib/portal/color';
import { useHotkeys } from '@/lib/portal/shortcuts';
import { MobileSidebar, Sidebar } from './Sidebar';
import { ShortcutsOverlay } from './ShortcutsOverlay';
import { TopBar } from './TopBar';
import type { Notification } from '@/lib/api/types';

export function PortalShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, status, initialised } = useSession();

  const isDesktop = useIsDesktop(900);
  const [collapsed, setCollapsed] = usePersistentState<boolean>('campusdesk.sidebar.collapsed', false);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);
  const searchRef = React.useRef<HTMLInputElement>(null);

  const authenticated = status === 'authenticated';
  const { data: institution } = useInstitution(authenticated);
  const { data: unreadCount = 0 } = useUnreadCount(authenticated);
  const markRead = useMarkNotificationRead();

  // ------------------------------------------------------------- guard -----
  React.useEffect(() => {
    if (!initialised) return;
    if (status === 'unauthenticated') {
      const next = pathname && pathname !== '/app' ? `?next=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${next}`);
    }
  }, [initialised, status, pathname, router]);

  // Close the slide-over whenever the viewport grows past the breakpoint.
  React.useEffect(() => {
    if (isDesktop) setMobileNavOpen(false);
  }, [isDesktop]);

  React.useEffect(() => {
    if (!mobileNavOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileNavOpen]);

  // ------------------------------------------------------ tenant branding --
  const primaryColor = sanitizeBrandColor(institution?.primaryColor);
  React.useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--cd-tenant-primary', primaryColor);
    root.style.setProperty('--cd-tenant-primary-soft', tenantSoftColor(primaryColor, 0.08));
    return () => {
      root.style.removeProperty('--cd-tenant-primary');
      root.style.removeProperty('--cd-tenant-primary-soft');
    };
  }, [primaryColor]);

  // --------------------------------------------------------- shortcuts -----
  useHotkeys(
    {
      '/': () => searchRef.current?.focus(),
      n: () => router.push('/app/tickets/new'),
      '?': () => setShortcutsOpen(true),
    },
    {
      enabled: authenticated,
      sequences: {
        g: {
          d: () => router.push('/app'),
          t: () => router.push('/app/tickets'),
          a: () => router.push('/app/announcements'),
          k: () => router.push('/app/kb'),
        },
      },
    },
  );

  const onReadNotification = React.useCallback(
    (notification: Notification) => {
      if (!notification.readAt) markRead.mutate(notification.id);
    },
    [markRead],
  );

  // ---------------------------------------------------------- rendering ----
  if (!initialised || status === 'loading') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-canvas" role="status" aria-live="polite">
        <Spinner label="Restoring your session" />
        <p className="text-sm text-muted">Restoring your session…</p>
      </div>
    );
  }

  if (status === 'unauthenticated' || !user) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas p-6" role="status" aria-live="polite">
        <div className="text-center">
          <Spinner label="Redirecting" />
          <p className="mt-3 text-sm text-muted">Taking you to sign in…</p>
        </div>
      </div>
    );
  }

  const allowed = canAccess(user.role, pathname);

  return (
    <div className="flex min-h-dvh bg-canvas">
      <a
        href="#cd-main"
        className={cn(
          'sr-only z-[60] rounded-control bg-brand-600 px-4 py-2 text-sm font-semibold text-white',
          'focus:not-sr-only focus:fixed focus:left-4 focus:top-4',
        )}
      >
        Skip to main content
      </a>

      {isDesktop ? (
        <aside className="sticky top-0 hidden h-dvh shrink-0 [@media(min-width:900px)]:block" aria-label="Sidebar">
          <Sidebar
            user={user}
            institution={institution ?? null}
            unreadCount={unreadCount}
            collapsed={collapsed}
            onCollapsedChange={setCollapsed}
          />
        </aside>
      ) : (
        <MobileSidebar
          open={mobileNavOpen}
          onClose={() => setMobileNavOpen(false)}
          user={user}
          institution={institution ?? null}
          unreadCount={unreadCount}
          collapsed={false}
          onCollapsedChange={setCollapsed}
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          unreadCount={unreadCount}
          onReadNotification={onReadNotification}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onShowShortcuts={() => setShortcutsOpen(true)}
          searchRef={searchRef}
        />

        <main id="cd-main" tabIndex={-1} className="min-w-0 flex-1 px-4 py-5 focus:outline-none sm:px-6 sm:py-6 lg:px-8">
          {allowed ? (
            children
          ) : (
            <EmptyState
              icon={<ShieldAlert />}
              title="You do not have access to this page"
              message={`Your role (${ROLE_LABEL[user.role]}) cannot open ${pathname}. Ask an administrator at your institution if you believe this is wrong.`}
              action={
                <Button variant="outline" size="sm" onClick={() => router.push('/app')}>
                  Back to dashboard
                </Button>
              }
            />
          )}
        </main>
      </div>

      <ShortcutsOverlay open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      {/* Announces route changes to assistive tech without a visible flash. */}
      <p className="sr-only" role="status" aria-live="polite">
        {pathname}
      </p>
    </div>
  );
}
