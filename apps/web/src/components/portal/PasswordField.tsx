'use client';

/**
 * Password input with a show/hide toggle. Used on login, signup, profile and the
 * user-creation modal so the behaviour (and the accessible name of the toggle)
 * is identical everywhere.
 */
import * as React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Field, Input } from '@/components/ui';

export interface PasswordFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  onBlur?: () => void;
  error?: string | null;
  hint?: React.ReactNode;
  required?: boolean;
  autoComplete?: string;
  placeholder?: string;
  name?: string;
  disabled?: boolean;
  /** Render the strength/length meter used on signup and password change. */
  strength?: boolean;
}

function strengthOf(value: string): { score: 0 | 1 | 2 | 3; label: string; tone: string } {
  if (!value) return { score: 0, label: '', tone: 'bg-line-strong' };
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value) || /[^A-Za-z0-9]/.test(value)) score += 1;

  if (score <= 1) return { score: 1, label: 'Weak — add length, a capital and a number', tone: 'bg-danger' };
  if (score === 2) return { score: 2, label: 'Fair — one more character class helps', tone: 'bg-warn' };
  return { score: 3, label: 'Strong', tone: 'bg-accent-500' };
}

export function PasswordField({
  id,
  label,
  value,
  onChange,
  onBlur,
  error,
  hint,
  required,
  autoComplete = 'current-password',
  placeholder,
  name,
  disabled,
  strength,
}: PasswordFieldProps) {
  const [visible, setVisible] = React.useState(false);
  const meter = strengthOf(value);
  const describedBy = strength && meter.label ? `${id}-strength` : undefined;

  return (
    <Field label={label} htmlFor={id} error={error} hint={hint} required={required}>
      <Input
        id={id}
        name={name ?? id}
        type={visible ? 'text' : 'password'}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        autoComplete={autoComplete}
        invalid={Boolean(error)}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        aria-describedby={describedBy}
        className="pr-11"
        trailing={
          <button
            type="button"
            onClick={() => setVisible((prev) => !prev)}
            aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            aria-pressed={visible}
            className="-mr-1 rounded-pill p-1 text-muted-soft transition-colors hover:bg-canvas hover:text-ink"
          >
            {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          </button>
        }
      />
      {strength && meter.label && (
        <p id={`${id}-strength`} className="mt-2 flex items-center gap-2 text-2xs text-muted">
          <span className="flex h-1 w-16 overflow-hidden rounded-pill bg-line" aria-hidden>
            <span className={`h-full ${meter.tone}`} style={{ width: `${(meter.score / 3) * 100}%` }} />
          </span>
          {meter.label}
        </p>
      )}
    </Field>
  );
}
