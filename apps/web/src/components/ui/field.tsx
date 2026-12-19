// Not a client module: it uses no browser-only API, so server components can
// render it directly. Marking it 'use client' would turn every export into a
// client reference that cannot be called during prerender.
import * as React from 'react';
import { AlertCircle, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

const controlBase =
  'w-full rounded-control border bg-surface px-3 text-sm text-ink shadow-sm transition-all duration-150 placeholder:text-muted-soft disabled:cursor-not-allowed disabled:bg-canvas disabled:text-muted focus:outline-none focus:ring-4 focus:ring-brand-500/12';

function borderColor(error?: boolean) {
  return error ? 'border-danger/50 focus:border-danger' : 'border-line-strong focus:border-brand-500';
}

// ------------------------------------------------------------------ Field ---

export interface FieldProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  label: string;
  hint?: React.ReactNode;
  error?: string | null;
  required?: boolean;
  htmlFor?: string;
}

export function Field({ label, hint, error, required, htmlFor, children, className }: React.PropsWithChildren<FieldProps>) {
  return (
    <div className={cn('w-full', className)}>
      <label htmlFor={htmlFor} className="cd-label">
        {label}
        {required && <span className="ml-0.5 text-danger" aria-hidden>*</span>}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-danger" role="alert">
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : hint ? (
        <p className="cd-hint">{hint}</p>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ Input ---

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid, leading, trailing, ...props }, ref) => {
    if (!leading && !trailing) {
      return (
        <input
          ref={ref}
          aria-invalid={invalid || undefined}
          className={cn(controlBase, 'h-10', borderColor(invalid), className)}
          {...props}
        />
      );
    }
    return (
      <div className="relative flex items-center">
        {leading && <span className="pointer-events-none absolute left-3 text-muted [&_svg]:size-4">{leading}</span>}
        <input
          ref={ref}
          aria-invalid={invalid || undefined}
          className={cn(
            controlBase,
            'h-10',
            borderColor(invalid),
            leading && 'pl-9',
            trailing && 'pr-9',
            className,
          )}
          {...props}
        />
        {trailing && <span className="absolute right-3 flex items-center text-muted [&_svg]:size-4">{trailing}</span>}
      </div>
    );
  },
);
Input.displayName = 'Input';

// --------------------------------------------------------------- Textarea ---

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, invalid, rows = 4, ...props }, ref) => (
    <textarea
      ref={ref}
      rows={rows}
      aria-invalid={invalid || undefined}
      className={cn(controlBase, 'resize-y py-2.5 leading-relaxed', borderColor(invalid), className)}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';

// ----------------------------------------------------------------- Select ---

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
  placeholder?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, invalid, placeholder, children, ...props }, ref) => (
    <div className="relative">
      <select
        ref={ref}
        aria-invalid={invalid || undefined}
        className={cn(controlBase, 'h-10 cursor-pointer appearance-none pr-9', borderColor(invalid), className)}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </div>
  ),
);
Select.displayName = 'Select';

// --------------------------------------------------------------- Checkbox ---

export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: React.ReactNode;
  description?: React.ReactNode;
}

export function Checkbox({ className, label, description, id, ...props }: CheckboxProps) {
  const reactId = React.useId();
  const inputId = id ?? reactId;
  return (
    <div className={cn('flex items-start gap-2.5', className)}>
      <input
        id={inputId}
        type="checkbox"
        className="mt-0.5 size-4 shrink-0 cursor-pointer rounded border-line-strong text-brand-600 accent-brand-600 focus:ring-4 focus:ring-brand-500/15"
        {...props}
      />
      <label htmlFor={inputId} className="cursor-pointer select-none text-sm leading-snug text-ink-soft">
        {label}
        {description && <span className="mt-0.5 block text-xs text-muted">{description}</span>}
      </label>
    </div>
  );
}

// ----------------------------------------------------------------- Switch ---

export interface SwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, description, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-pill transition-colors duration-200 disabled:opacity-50',
        checked ? 'bg-accent-500' : 'bg-line-strong',
      )}
    >
      <span
        className={cn(
          'inline-block size-5 transform rounded-pill bg-white shadow-sm transition-transform duration-200 ease-spring',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}
