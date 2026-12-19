'use client';

/**
 * Create-institution modal for the platform owner (/app/admin).
 *
 * Mirrors the public signup contract (`{ institutionName, adminEmail, password,
 * ... }`) but posts to the SUPER_ADMIN `/institutions` route via
 * `useCreateInstitution`. Per-field API 422 details are surfaced under the
 * matching input.
 */
import * as React from 'react';
import { z } from 'zod';
import { Button, Field, Input, Modal, Select } from '@/components/ui';
import { PasswordField } from '@/components/portal/PasswordField';
import { isApiError, type FieldErrors } from '@/lib/api/errors';
import { useCreateInstitution } from '@/lib/api/hooks';
import { COUNTRIES } from '@/lib/portal/countries';
import { normaliseHex, isHexColor } from '@/lib/portal/color';
import { isEmail, slugify } from '@/lib/format';

const schema = z.object({
  name: z.string().trim().min(3, 'Enter the full institution name (at least 3 characters)'),
  slug: z
    .string()
    .trim()
    .refine((value) => !value || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), 'Lowercase letters, numbers and hyphens only'),
  adminEmail: z
    .string()
    .trim()
    .min(1, 'Enter the first administrator\'s email')
    .refine((value) => isEmail(value), 'That does not look like a valid email address'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), 'Include at least one letter and one number'),
  country: z.string(),
  website: z
    .string()
    .trim()
    .refine((value) => !value || /^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(value), 'Enter a full address, e.g. https://northfield.ac.uk'),
  primaryColor: z.string().refine((value) => isHexColor(value), 'Enter a hex colour, e.g. #0E4C92'),
});

function issuesToErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export function InstitutionForm({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createInstitution = useCreateInstitution();

  const [name, setName] = React.useState('');
  const [slug, setSlug] = React.useState('');
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [adminEmail, setAdminEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [country, setCountry] = React.useState('');
  const [website, setWebsite] = React.useState('');
  const [primaryColor, setPrimaryColor] = React.useState('#0E4C92');
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const firstFieldRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    setName('');
    setSlug('');
    setSlugTouched(false);
    setAdminEmail('');
    setPassword('');
    setCountry('');
    setWebsite('');
    setPrimaryColor('#0E4C92');
    setErrors({});
    const timer = setTimeout(() => firstFieldRef.current?.focus(), 30);
    return () => clearTimeout(timer);
  }, [open]);

  const submit = () => {
    const parsed = schema.safeParse({ name, slug, adminEmail, password, country, website, primaryColor });
    if (!parsed.success) {
      setErrors(issuesToErrors(parsed.error));
      return;
    }
    setErrors({});
    createInstitution.mutate(
      {
        name: parsed.data.name,
        slug: parsed.data.slug || slugify(parsed.data.name) || undefined,
        adminEmail: parsed.data.adminEmail,
        password: parsed.data.password,
        country: parsed.data.country || undefined,
        website: parsed.data.website || undefined,
        primaryColor: normaliseHex(parsed.data.primaryColor) ?? undefined,
      },
      {
        onError: (error) => {
          if (isApiError(error)) setErrors(error.fieldErrors);
        },
        onSuccess: () => onClose(),
      },
    );
  };

  return (
    <Modal
      open={open}
      onClose={createInstitution.isPending ? () => undefined : onClose}
      title="Create an institution"
      description="This provisions a tenant and its first administrator account. Share the password over a channel you trust — they should change it on first sign-in."
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={createInstitution.isPending}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" onClick={submit} loading={createInstitution.isPending}>
            Create institution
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
          <Field label="Institution name" htmlFor="inst-form-name" required error={errors.name ?? null}>
            <Input
              id="inst-form-name"
              ref={firstFieldRef}
              value={name}
              invalid={Boolean(errors.name)}
              placeholder="Northfield University"
              autoComplete="off"
              onChange={(event) => {
                setName(event.target.value);
                if (!slugTouched) setSlug(slugify(event.target.value));
              }}
            />
          </Field>
          <Field label="Slug" htmlFor="inst-form-slug" error={errors.slug ?? null} hint="Desk address; derived from the name until edited.">
            <Input
              id="inst-form-slug"
              value={slug}
              invalid={Boolean(errors.slug)}
              className="font-mono text-xs"
              placeholder="northfield"
              autoComplete="off"
              onChange={(event) => {
                setSlug(event.target.value);
                setSlugTouched(true);
              }}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Administrator email" htmlFor="inst-form-email" required error={errors.adminEmail ?? null}>
            <Input
              id="inst-form-email"
              type="email"
              inputMode="email"
              value={adminEmail}
              invalid={Boolean(errors.adminEmail)}
              placeholder="registrar@northfield.ac.uk"
              autoComplete="off"
              onChange={(event) => setAdminEmail(event.target.value)}
            />
          </Field>
          <Field label="Country" htmlFor="inst-form-country" error={errors.country ?? null}>
            <Select
              id="inst-form-country"
              value={country}
              placeholder="Not specified"
              onChange={(event) => setCountry(event.target.value)}
            >
              {COUNTRIES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Website" htmlFor="inst-form-website" error={errors.website ?? null}>
            <Input
              id="inst-form-website"
              type="url"
              inputMode="url"
              value={website}
              invalid={Boolean(errors.website)}
              placeholder="https://northfield.ac.uk"
              autoComplete="off"
              onChange={(event) => setWebsite(event.target.value)}
            />
          </Field>
          <Field label="Accent colour" htmlFor="inst-form-color" error={errors.primaryColor ?? null} hint="Hex value; can be changed later by the institution.">
            <Input
              id="inst-form-color"
              value={primaryColor}
              invalid={Boolean(errors.primaryColor)}
              className="font-mono"
              maxLength={7}
              autoComplete="off"
              onChange={(event) => setPrimaryColor(event.target.value)}
            />
          </Field>
        </div>

        <PasswordField
          id="inst-form-password"
          label="Temporary admin password"
          value={password}
          onChange={setPassword}
          error={errors.password ?? null}
          required
          strength
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number."
        />
      </form>
    </Modal>
  );
}
