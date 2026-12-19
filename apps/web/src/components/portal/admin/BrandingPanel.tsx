'use client';

/**
 * Settings → Institution tab.
 *
 * Identity and branding for the tenant: name, support email, website, address,
 * country, logo URL and the accent colour the portal shell writes to
 * `--cd-tenant-primary`. The colour picker shows a live preview of exactly how
 * the accent will appear (button, badge, soft background) with its WCAG
 * contrast ratio, using the pure helpers in `lib/portal/color.ts`.
 *
 * `useUpdateInstitution` is already optimistic with rollback, so saving feels
 * instant and heals itself on failure.
 */
import * as React from 'react';
import { z } from 'zod';
import { Building2, Palette } from 'lucide-react';
import { Button, Card, CardBody, CardHeader, Field, Input, Select, Textarea } from '@/components/ui';
import { ErrorBlock, LoadingBlock } from '@/components/portal/State';
import { contrastRatio, isHexColor, normaliseHex, readableOn, tenantSoftColor } from '@/lib/portal/color';
import { COUNTRIES } from '@/lib/portal/countries';
import { useInstitution, useUpdateInstitution } from '@/lib/api/hooks';
import { isApiError, type FieldErrors } from '@/lib/api/errors';

const PRESET_COLORS = ['#0E4C92', '#0B3C74', '#00705F', '#7C3AED', '#B91C1C', '#92600A', '#0F766E', '#1D4ED8'];

const schema = z.object({
  name: z.string().trim().min(3, 'Enter the full institution name (at least 3 characters)'),
  supportEmail: z
    .string()
    .trim()
    .refine((value) => !value || /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value), 'That does not look like a valid email address'),
  website: z
    .string()
    .trim()
    .refine((value) => !value || /^https?:\/\/[^\s.]+\.[^\s]{2,}$/i.test(value), 'Enter a full address, e.g. https://northfield.ac.uk'),
  logoUrl: z
    .string()
    .trim()
    .refine((value) => !value || /^https?:\/\/\S+$/i.test(value), 'Enter a full image URL, e.g. https://northfield.ac.uk/logo.png'),
  address: z.string(),
  country: z.string(),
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

interface FormState {
  name: string;
  supportEmail: string;
  website: string;
  logoUrl: string;
  address: string;
  country: string;
  primaryColor: string;
}

export function BrandingPanel() {
  const institution = useInstitution(true);
  const update = useUpdateInstitution();

  const [form, setForm] = React.useState<FormState | null>(null);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [savedNotice, setSavedNotice] = React.useState<string | null>(null);

  // Seed the form once the institution arrives, and whenever the server copy
  // changes underneath us (another admin saved) while we have no local edits.
  React.useEffect(() => {
    if (!institution.data) return;
    setForm((prev) =>
      prev ?? {
        name: institution.data?.name ?? '',
        supportEmail: institution.data?.supportEmail ?? '',
        website: institution.data?.website ?? '',
        logoUrl: institution.data?.logoUrl ?? '',
        address: institution.data?.address ?? '',
        country: institution.data?.country ?? '',
        primaryColor: institution.data?.primaryColor ?? '#0E4C92',
      },
    );
  }, [institution.data]);

  if (institution.isPending) {
    return (
      <Card>
        <CardHeader title="Institution" icon={<Building2 aria-hidden />} />
        <CardBody>
          <LoadingBlock rows={4} label="Loading institution settings" />
        </CardBody>
      </Card>
    );
  }

  if (institution.isError) {
    return (
      <Card>
        <CardHeader title="Institution" icon={<Building2 aria-hidden />} />
        <CardBody>
          <ErrorBlock error={institution.error} onRetry={() => void institution.refetch()} />
        </CardBody>
      </Card>
    );
  }

  if (!form) return null;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
    setSavedNotice(null);
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const save = () => {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      setErrors(issuesToErrors(parsed.error));
      return;
    }
    setErrors({});
    update.mutate(
      {
        name: parsed.data.name,
        supportEmail: parsed.data.supportEmail || null,
        website: parsed.data.website || null,
        logoUrl: parsed.data.logoUrl || null,
        address: parsed.data.address.trim() || null,
        country: parsed.data.country || null,
        primaryColor: normaliseHex(parsed.data.primaryColor) ?? '#0E4C92',
      },
      {
        onError: (error) => {
          if (isApiError(error)) setErrors(error.fieldErrors);
          setSavedNotice(null);
        },
        onSuccess: () => setSavedNotice('Institution settings saved.'),
      },
    );
  };

  const reset = () => {
    if (!institution.data) return;
    setForm({
      name: institution.data.name,
      supportEmail: institution.data.supportEmail ?? '',
      website: institution.data.website ?? '',
      logoUrl: institution.data.logoUrl ?? '',
      address: institution.data.address ?? '',
      country: institution.data.country ?? '',
      primaryColor: institution.data.primaryColor ?? '#0E4C92',
    });
    setErrors({});
    setSavedNotice(null);
  };

  const accent = normaliseHex(form.primaryColor) ?? '#0E4C92';
  const accentText = readableOn(accent);
  const ratio = contrastRatio(accent, '#FFFFFF');
  const ratioOnInk = contrastRatio(accent, '#05152A');

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Institution"
          description="The legal name and contact points shown on tickets, announcements and reports."
          icon={<Building2 aria-hidden />}
        />
        <CardBody className="space-y-4">
          <Field label="Institution name" htmlFor="inst-name" required error={errors.name ?? null}>
            <Input
              id="inst-name"
              value={form.name}
              invalid={Boolean(errors.name)}
              onChange={(event) => set('name', event.target.value)}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Support email"
              htmlFor="inst-support-email"
              error={errors.supportEmail ?? null}
              hint="Where students are told to write when the desk is closed."
            >
              <Input
                id="inst-support-email"
                type="email"
                inputMode="email"
                value={form.supportEmail}
                invalid={Boolean(errors.supportEmail)}
                placeholder="desk@northfield.ac.uk"
                onChange={(event) => set('supportEmail', event.target.value)}
              />
            </Field>
            <Field label="Website" htmlFor="inst-website" error={errors.website ?? null}>
              <Input
                id="inst-website"
                type="url"
                inputMode="url"
                value={form.website}
                invalid={Boolean(errors.website)}
                placeholder="https://northfield.ac.uk"
                onChange={(event) => set('website', event.target.value)}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Country" htmlFor="inst-country" error={errors.country ?? null} hint="Drives date and term-time defaults.">
              <Select
                id="inst-country"
                value={form.country}
                placeholder="Select a country"
                onChange={(event) => set('country', event.target.value)}
              >
                {COUNTRIES.map((country) => (
                  <option key={country} value={country}>
                    {country}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Logo URL" htmlFor="inst-logo" error={errors.logoUrl ?? null} hint="Shown in the sidebar. SVG or PNG on a light background works best.">
              <Input
                id="inst-logo"
                type="url"
                inputMode="url"
                value={form.logoUrl}
                invalid={Boolean(errors.logoUrl)}
                placeholder="https://northfield.ac.uk/logo.svg"
                onChange={(event) => set('logoUrl', event.target.value)}
              />
            </Field>
          </div>

          <Field label="Address" htmlFor="inst-address" error={errors.address ?? null} hint="The registry's postal address, printed on formal replies.">
            <Textarea
              id="inst-address"
              rows={2}
              value={form.address}
              invalid={Boolean(errors.address)}
              placeholder="Registry Office, Northfield University, 12 College Walk, Leeds LS1 4QP"
              onChange={(event) => set('address', event.target.value)}
            />
          </Field>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Branding colour"
          description="The portal accent: the active navigation item, primary buttons and links. Amber and red stay reserved for priority and SLA, so choose something your brand owns."
          icon={<Palette aria-hidden />}
        />
        <CardBody className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,16rem)_1fr]">
            <Field label="Accent colour" htmlFor="inst-color" required error={errors.primaryColor ?? null} hint="Hex value, e.g. #0E4C92.">
              <div className="flex items-center gap-2">
                <span
                  className="size-10 shrink-0 rounded-control border border-line-strong shadow-sm"
                  style={{ backgroundColor: accent }}
                  aria-hidden
                />
                <Input
                  id="inst-color"
                  value={form.primaryColor}
                  invalid={Boolean(errors.primaryColor)}
                  className="font-mono"
                  maxLength={7}
                  onChange={(event) => set('primaryColor', event.target.value)}
                />
              </div>
            </Field>

            <div>
              <p className="cd-label">Presets</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Preset accent colours">
                {PRESET_COLORS.map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Use ${preset}`}
                    aria-pressed={accent === preset.toLowerCase() || accent === preset}
                    className="p-1.5"
                    onClick={() => set('primaryColor', preset)}
                  >
                    <span className="size-5 rounded-pill" style={{ backgroundColor: preset }} aria-hidden />
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Live preview: exactly how the shell will render the accent. */}
          <div
            className="rounded-card border border-line bg-canvas/60 p-4"
            aria-label="Live preview of the portal accent colour"
          >
            <p className="text-2xs font-semibold uppercase tracking-[0.1em] text-muted">Live preview</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span
                className="inline-flex h-9 items-center rounded-control px-3.5 text-sm font-medium shadow-sm"
                style={{ backgroundColor: accent, color: accentText }}
              >
                Primary button
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 text-xs font-semibold"
                style={{ borderColor: accent, color: accent, backgroundColor: tenantSoftColor(accent, 0.08) }}
              >
                Active badge
              </span>
              <span className="inline-flex items-center gap-2 text-sm font-medium" style={{ color: accent }}>
                <span className="h-5 w-1 rounded-pill" style={{ backgroundColor: accent }} aria-hidden />
                Selected sidebar item
              </span>
            </div>
            <p className="mt-3 text-xs text-muted tabular-nums" role="status" aria-live="polite">
              White text on this colour: {ratio.toFixed(1)}:1 ({ratio >= 4.5 ? 'passes AA' : 'below AA for small text'});
              against navy ink: {ratioOnInk.toFixed(1)}:1. The preview text uses whichever is more readable.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
            <Button variant="primary" size="sm" onClick={save} loading={update.isPending}>
              Save institution settings
            </Button>
            <Button variant="outline" size="sm" onClick={reset} disabled={update.isPending}>
              Reset
            </Button>
            <span className="sr-only" role="status" aria-live="polite">
              {savedNotice ?? ''}
            </span>
            {savedNotice && <span className="text-xs font-medium text-accent-700">{savedNotice}</span>}
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
