'use client';

/**
 * Change password via `POST /auth/change-password` (useChangePassword).
 * Current-password confirmation, strength meter (from `PasswordField`) and a
 * mismatch check before anything reaches the server.
 */
import * as React from 'react';
import { KeyRound } from 'lucide-react';
import { Button, Card, CardBody, CardFooter, CardHeader } from '@/components/ui';
import { PasswordField } from '@/components/portal/PasswordField';
import { useChangePassword } from '@/lib/api/hooks';
import { validatePasswordChange, type PasswordChangeValues } from './logic';

export function ChangePasswordForm() {
  const changePassword = useChangePassword();
  const [values, setValues] = React.useState<PasswordChangeValues>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [liveMessage, setLiveMessage] = React.useState('');

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors = validatePasswordChange(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    changePassword.mutate(
      { currentPassword: values.currentPassword, newPassword: values.newPassword },
      {
        onSuccess: () => {
          setValues({ currentPassword: '', newPassword: '', confirmPassword: '' });
          setErrors({});
          setLiveMessage('Password changed. Use your new password next time you sign in.');
        },
        onError: () => setLiveMessage('Could not change your password.'),
      },
    );
  };

  const filled = values.currentPassword.length > 0 && values.newPassword.length > 0 && values.confirmPassword.length > 0;

  return (
    <Card>
      <CardHeader
        icon={<KeyRound />}
        title="Password"
        description="Changing your password keeps every existing ticket, rating and note exactly as it is — only the way you sign in changes."
      />
      <form onSubmit={submit} noValidate>
        <CardBody className="space-y-4">
          <p className="sr-only" role="status" aria-live="polite">
            {liveMessage}
          </p>

          <PasswordField
            id="current-password"
            label="Current password"
            value={values.currentPassword}
            autoComplete="current-password"
            required
            error={errors.currentPassword}
            onChange={(next) => setValues((prev) => ({ ...prev, currentPassword: next }))}
          />
          <PasswordField
            id="new-password"
            label="New password"
            value={values.newPassword}
            autoComplete="new-password"
            required
            strength
            error={errors.newPassword}
            hint="At least 8 characters. Length beats cleverness — a phrase you can remember is stronger than a token you will reset."
            onChange={(next) => setValues((prev) => ({ ...prev, newPassword: next }))}
          />
          <PasswordField
            id="confirm-password"
            label="Repeat new password"
            value={values.confirmPassword}
            autoComplete="new-password"
            required
            error={errors.confirmPassword}
            onChange={(next) => setValues((prev) => ({ ...prev, confirmPassword: next }))}
          />
        </CardBody>
        <CardFooter>
          <p className="text-xs text-muted">You will use the new password the next time you sign in.</p>
          <Button type="submit" size="sm" disabled={!filled} loading={changePassword.isPending}>
            Change password
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
