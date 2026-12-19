'use client';

/**
 * Edit own details via `PATCH /auth/me` (useUpdateMe). The returned user is
 * adopted into the session so the sidebar and top bar update immediately.
 * Programme and year of study are student-facing fields; the desk sees only
 * name, phone and avatar.
 */
import * as React from 'react';
import { Card, CardBody, CardFooter, CardHeader, Field, Input, Button, Avatar } from '@/components/ui';
import { UserRound } from 'lucide-react';
import { useSession } from '@/lib/auth/session';
import { useUpdateMe } from '@/lib/api/hooks';
import type { User } from '@/lib/api/types';
import { validateProfile, type ProfileValues } from './logic';

function toValues(user: User): ProfileValues {
  return {
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    phone: user.phone ?? '',
    program: user.program ?? '',
    avatarUrl: user.avatarUrl ?? '',
    yearOfStudy: user.yearOfStudy != null ? String(user.yearOfStudy) : '',
  };
}

export function ProfileForm({ user }: { user: User }) {
  const { setUser } = useSession();
  const updateMe = useUpdateMe();

  const [values, setValues] = React.useState<ProfileValues>(() => toValues(user));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [liveMessage, setLiveMessage] = React.useState('');

  // Re-seed when the session user changes (e.g. after a successful save).
  React.useEffect(() => {
    setValues(toValues(user));
  }, [user]);

  const dirty = React.useMemo(() => {
    const baseline = toValues(user);
    return (Object.keys(baseline) as (keyof ProfileValues)[]).some((key) => baseline[key] !== values[key]);
  }, [user, values]);

  const set = (key: keyof ProfileValues) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setValues((prev) => ({ ...prev, [key]: event.target.value }));
  };

  const isStudent = user.role === 'STUDENT';

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors = validateProfile(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    updateMe.mutate(
      {
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        phone: values.phone.trim() || undefined,
        avatarUrl: values.avatarUrl.trim() || undefined,
        program: isStudent ? values.program.trim() || undefined : undefined,
        yearOfStudy: isStudent && values.yearOfStudy.trim() ? Number(values.yearOfStudy) : undefined,
      },
      {
        onSuccess: (updated) => {
          setUser(updated);
          setLiveMessage('Profile saved.');
        },
        onError: () => setLiveMessage('Could not save your profile.'),
      },
    );
  };

  return (
    <Card>
      <CardHeader
        icon={<UserRound />}
        title="Your details"
        description="Shown to the desk alongside your tickets so staff can find your record without writing back to you."
      />
      <form onSubmit={submit} noValidate>
        <CardBody className="space-y-4">
          <p className="sr-only" role="status" aria-live="polite">
            {liveMessage}
          </p>

          <div className="flex items-center gap-4">
            <Avatar
              firstName={values.firstName || user.firstName}
              lastName={values.lastName || user.lastName}
              src={values.avatarUrl || user.avatarUrl}
              size="lg"
            />
            <p className="text-xs leading-relaxed text-muted">
              Add a photo address and it replaces your initials everywhere on the desk. Leave it empty to keep the
              initials badge.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" htmlFor="profile-first-name" required error={errors.firstName}>
              <Input
                id="profile-first-name"
                value={values.firstName}
                invalid={Boolean(errors.firstName)}
                autoComplete="given-name"
                onChange={set('firstName')}
              />
            </Field>
            <Field label="Last name" htmlFor="profile-last-name" required error={errors.lastName}>
              <Input
                id="profile-last-name"
                value={values.lastName}
                invalid={Boolean(errors.lastName)}
                autoComplete="family-name"
                onChange={set('lastName')}
              />
            </Field>
            <Field label="Phone" htmlFor="profile-phone" error={errors.phone} hint="So the desk can reach you about a deadline instead of waiting on email.">
              <Input
                id="profile-phone"
                type="tel"
                value={values.phone}
                invalid={Boolean(errors.phone)}
                autoComplete="tel"
                placeholder="+44 7700 900123"
                onChange={set('phone')}
              />
            </Field>
            <Field label="Photo address" htmlFor="profile-avatar" error={errors.avatarUrl} hint="A full https:// address for your avatar image.">
              <Input
                id="profile-avatar"
                type="url"
                value={values.avatarUrl}
                invalid={Boolean(errors.avatarUrl)}
                placeholder="https://…/photo.jpg"
                onChange={set('avatarUrl')}
              />
            </Field>
            {isStudent && (
              <>
                <Field label="Programme" htmlFor="profile-program" hint="For example B.Tech Computer Science.">
                  <Input
                    id="profile-program"
                    value={values.program}
                    autoComplete="off"
                    placeholder="B.Tech Computer Science"
                    onChange={set('program')}
                  />
                </Field>
                <Field label="Year of study" htmlFor="profile-year" error={errors.yearOfStudy}>
                  <Input
                    id="profile-year"
                    type="number"
                    min={1}
                    max={9}
                    value={values.yearOfStudy}
                    invalid={Boolean(errors.yearOfStudy)}
                    placeholder="3"
                    onChange={set('yearOfStudy')}
                  />
                </Field>
              </>
            )}
          </div>
        </CardBody>
        <CardFooter>
          <p className="text-xs text-muted">{dirty ? 'You have unsaved changes.' : 'Everything is saved.'}</p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" disabled={!dirty || updateMe.isPending} onClick={() => setValues(toValues(user))}>
              Reset
            </Button>
            <Button type="submit" size="sm" disabled={!dirty} loading={updateMe.isPending}>
              Save changes
            </Button>
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
