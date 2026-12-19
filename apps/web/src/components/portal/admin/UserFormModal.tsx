'use client';

/**
 * Create / edit person modal.
 *
 * Uses `useCreateUser` / `useUpdateUser` from the shared hook layer. API 422s
 * carry per-field `details`; `ApiError.fieldErrors` is mapped straight onto the
 * matching `Field`, so "email already exists" appears under the email input
 * rather than in a generic banner.
 */
import * as React from 'react';
import { z } from 'zod';
import { Button, Field, Input, Modal, Select } from '@/components/ui';
import { PasswordField } from '@/components/portal/PasswordField';
import { isApiError, type FieldErrors } from '@/lib/api/errors';
import { useCreateUser, useUpdateUser } from '@/lib/api/hooks';
import { ROLE_LABEL, isEmail } from '@/lib/format';
import type { Department, Role, User } from '@/lib/api/types';

const ASSIGNABLE_ROLES: Role[] = ['STUDENT', 'STAFF', 'ADMIN'];

const schema = z.object({
  firstName: z.string().trim().min(1, 'Enter a first name'),
  lastName: z.string().trim().min(1, 'Enter a last name'),
  email: z
    .string()
    .trim()
    .min(1, 'Enter an email address')
    .refine((value) => isEmail(value), 'That does not look like a valid email address'),
  role: z.enum(['STUDENT', 'STAFF', 'ADMIN']),
  departmentId: z.string(),
  externalRef: z.string().trim(),
  program: z.string().trim(),
  yearOfStudy: z.string().trim(),
  password: z.string(),
});

function issuesToErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export interface UserFormModalProps {
  open: boolean;
  /** `null` → create mode; a user → edit mode. */
  user: User | null;
  departments: Department[];
  onClose: () => void;
}

export function UserFormModal({ open, user, departments, onClose }: UserFormModalProps) {
  const editing = Boolean(user);
  const createUser = useCreateUser();
  const updateUser = useUpdateUser();
  const pending = createUser.isPending || updateUser.isPending;

  const [firstName, setFirstName] = React.useState('');
  const [lastName, setLastName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [role, setRole] = React.useState<Role>('STUDENT');
  const [departmentId, setDepartmentId] = React.useState('');
  const [externalRef, setExternalRef] = React.useState('');
  const [program, setProgram] = React.useState('');
  const [yearOfStudy, setYearOfStudy] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const firstFieldRef = React.useRef<HTMLInputElement>(null);

  // (Re)seed the form every time the modal opens — never carry values across.
  React.useEffect(() => {
    if (!open) return;
    setFirstName(user?.firstName ?? '');
    setLastName(user?.lastName ?? '');
    setEmail(user?.email ?? '');
    setRole(user && user.role !== 'SUPER_ADMIN' ? user.role : 'STUDENT');
    setDepartmentId(user?.departmentId ?? '');
    setExternalRef(user?.externalRef ?? '');
    setProgram(user?.program ?? '');
    setYearOfStudy(user?.yearOfStudy != null ? String(user.yearOfStudy) : '');
    setPassword('');
    setErrors({});
    // Move focus into the dialog (the kit restores it on close).
    const timer = setTimeout(() => firstFieldRef.current?.focus(), 30);
    return () => clearTimeout(timer);
  }, [open, user]);

  const isStudent = role === 'STUDENT';

  const submit = () => {
    const parsed = schema.safeParse({
      firstName,
      lastName,
      email,
      role,
      departmentId,
      externalRef,
      program,
      yearOfStudy,
      password,
    });
    const nextErrors: FieldErrors = parsed.success ? {} : issuesToErrors(parsed.error);

    if (!editing && !password) {
      nextErrors.password = nextErrors.password ?? 'Set a temporary password — they can change it after signing in';
    }
    if (editing && password && password.length < 8) {
      nextErrors.password = 'A new password needs at least 8 characters';
    }
    if (!editing && password && password.length < 8) {
      nextErrors.password = 'Use at least 8 characters';
    }
    const yearNumber = yearOfStudy.trim() ? Number(yearOfStudy) : null;
    if (yearOfStudy.trim() && (Number.isNaN(yearNumber) || (yearNumber as number) < 1)) {
      nextErrors.yearOfStudy = 'Enter the year as a number, e.g. 2';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const shared = {
      email: email.trim(),
      role,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      departmentId: departmentId || null,
      externalRef: externalRef.trim() || null,
      program: isStudent && program.trim() ? program.trim() : null,
      yearOfStudy: isStudent && yearNumber != null ? yearNumber : null,
    };

    const onError = (error: Error) => {
      if (isApiError(error)) setErrors(error.fieldErrors);
    };
    const onSuccess = () => onClose();

    if (editing && user) {
      updateUser.mutate(
        { id: user.id, patch: { ...shared, ...(password ? { password } : {}) } },
        { onError, onSuccess },
      );
    } else {
      createUser.mutate({ ...shared, password }, { onError, onSuccess });
    }
  };

  return (
    <Modal
      open={open}
      onClose={pending ? () => undefined : onClose}
      title={editing ? `Edit ${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() : 'Add a person'}
      description={
        editing
          ? 'Changes take effect immediately. Their tickets and history are untouched.'
          : 'They can sign in as soon as you save. Share the temporary password over a channel you trust.'
      }
      size="md"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={submit} loading={pending}>
            {editing ? 'Save changes' : 'Add person'}
          </Button>
        </>
      }
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" htmlFor="user-first-name" required error={errors.firstName ?? null}>
            <Input
              id="user-first-name"
              ref={firstFieldRef}
              value={firstName}
              invalid={Boolean(errors.firstName)}
              autoComplete="off"
              placeholder="Amara"
              onChange={(event) => setFirstName(event.target.value)}
            />
          </Field>
          <Field label="Last name" htmlFor="user-last-name" required error={errors.lastName ?? null}>
            <Input
              id="user-last-name"
              value={lastName}
              invalid={Boolean(errors.lastName)}
              autoComplete="off"
              placeholder="Okafor"
              onChange={(event) => setLastName(event.target.value)}
            />
          </Field>
        </div>

        <Field
          label="Email address"
          htmlFor="user-email"
          required
          error={errors.email ?? null}
          hint="Their sign-in identity. Institutional addresses keep the audit trail clean."
        >
          <Input
            id="user-email"
            type="email"
            inputMode="email"
            value={email}
            invalid={Boolean(errors.email)}
            autoComplete="off"
            placeholder="a.okafor@northfield.test"
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Role"
            htmlFor="user-role"
            required
            error={errors.role ?? null}
            hint="Students see only their own tickets."
          >
            <Select
              id="user-role"
              value={role}
              invalid={Boolean(errors.role)}
              onChange={(event) => setRole(event.target.value as Role)}
            >
              {ASSIGNABLE_ROLES.map((value) => (
                <option key={value} value={value}>
                  {ROLE_LABEL[value]}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Department"
            htmlFor="user-department"
            error={errors.departmentId ?? null}
            hint="Optional. Used for routing and announcements."
          >
            <Select
              id="user-department"
              value={departmentId}
              placeholder="No department"
              invalid={Boolean(errors.departmentId)}
              onChange={(event) => setDepartmentId(event.target.value)}
            >
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {isStudent && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Student ID" htmlFor="user-external-ref" error={errors.externalRef ?? null}>
              <Input
                id="user-external-ref"
                value={externalRef}
                invalid={Boolean(errors.externalRef)}
                autoComplete="off"
                placeholder="NF2024117"
                onChange={(event) => setExternalRef(event.target.value)}
              />
            </Field>
            <Field label="Programme" htmlFor="user-program" error={errors.program ?? null}>
              <Input
                id="user-program"
                value={program}
                invalid={Boolean(errors.program)}
                autoComplete="off"
                placeholder="BSc Computer Science"
                onChange={(event) => setProgram(event.target.value)}
              />
            </Field>
            <Field label="Year of study" htmlFor="user-year" error={errors.yearOfStudy ?? null}>
              <Input
                id="user-year"
                inputMode="numeric"
                value={yearOfStudy}
                invalid={Boolean(errors.yearOfStudy)}
                autoComplete="off"
                placeholder="2"
                onChange={(event) => setYearOfStudy(event.target.value)}
              />
            </Field>
          </div>
        )}

        {!isStudent && (
          <Field label="Staff reference" htmlFor="user-external-ref" error={errors.externalRef ?? null} hint="Optional payroll or staff number.">
            <Input
              id="user-external-ref"
              value={externalRef}
              invalid={Boolean(errors.externalRef)}
              autoComplete="off"
              placeholder="STF-0442"
              onChange={(event) => setExternalRef(event.target.value)}
            />
          </Field>
        )}

        <PasswordField
          id="user-password"
          label={editing ? 'New password' : 'Temporary password'}
          value={password}
          onChange={setPassword}
          error={errors.password ?? null}
          required={!editing}
          strength
          autoComplete="new-password"
          hint={
            editing
              ? 'Leave blank to keep their current password.'
              : 'At least 8 characters. They should change it after their first sign-in.'
          }
        />
      </form>
    </Modal>
  );
}
