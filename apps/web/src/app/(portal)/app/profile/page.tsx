'use client';

/**
 * /app/profile — edit own details and change password, with the account facts
 * the user cannot change (role, institution, sign-in address, last login) as
 * read-only context.
 */
import * as React from 'react';
import { Building2, CalendarDays, Clock, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { Avatar, Badge, Card, CardBody, CardHeader, Spinner } from '@/components/ui';
import { PageHeader } from '@/components/portal/PageHeader';
import { ProfileForm } from '@/components/portal/content/ProfileForm';
import { ChangePasswordForm } from '@/components/portal/content/ChangePasswordForm';
import { formatDateTime, fullName, ROLE_LABEL } from '@/lib/format';
import { useSession } from '@/lib/auth/session';

export default function ProfilePage() {
  const { user } = useSession();

  if (!user) {
    return (
      <div className="flex justify-center py-16" role="status" aria-live="polite">
        <Spinner label="Loading your profile" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5">
      <PageHeader
        title={<span className="font-display">My profile</span>}
        description="Your details appear on every ticket you raise or handle, so the desk can find the right record without writing back to you."
        actions={
          <span className="flex size-9 items-center justify-center rounded-control bg-brand-50 text-brand-600" aria-hidden>
            <UserRound className="size-4.5" />
          </span>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          <ProfileForm user={user} />
          <ChangePasswordForm />
        </div>

        <Card className="lg:sticky lg:top-20">
          <CardHeader icon={<ShieldCheck />} title="Your account" description="Set by your institution’s administrators." />
          <CardBody className="space-y-4">
            <div className="flex items-center gap-3">
              <Avatar firstName={user.firstName} lastName={user.lastName} src={user.avatarUrl} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{fullName(user)}</p>
                <Badge tone="brand" size="sm" className="mt-1">
                  {ROLE_LABEL[user.role]}
                </Badge>
              </div>
            </div>

            <dl className="space-y-3 border-t border-line pt-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Building2 className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-[0.06em] text-muted">Institution</dt>
                  <dd className="mt-0.5 break-words text-ink-soft">{user.institution?.name ?? 'CampusDesk platform'}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-[0.06em] text-muted">Sign-in address</dt>
                  <dd className="mt-0.5 break-all text-ink-soft">{user.email}</dd>
                  <dd className="mt-0.5 text-xs text-muted">Ask an administrator to change it.</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-[0.06em] text-muted">Last sign-in</dt>
                  <dd className="mt-0.5 text-ink-soft">{formatDateTime(user.lastLoginAt)}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <CalendarDays className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                <div className="min-w-0">
                  <dt className="text-xs font-medium uppercase tracking-[0.06em] text-muted">Member since</dt>
                  <dd className="mt-0.5 text-ink-soft">{formatDateTime(user.createdAt)}</dd>
                </div>
              </div>
              {(user.program || user.yearOfStudy != null) && (
                <div className="flex items-start gap-2.5">
                  <UserRound className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                  <div className="min-w-0">
                    <dt className="text-xs font-medium uppercase tracking-[0.06em] text-muted">Programme</dt>
                    <dd className="mt-0.5 text-ink-soft">
                      {[user.program, user.yearOfStudy != null ? `Year ${user.yearOfStudy}` : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </dd>
                  </div>
                </div>
              )}
            </dl>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
