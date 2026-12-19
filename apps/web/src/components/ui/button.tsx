// Not a client module: it uses no browser-only API, so server components can
// render it directly. Marking it 'use client' would turn every export into a
// client reference that cannot be called during prerender.
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium transition-all duration-150 ease-spring disabled:pointer-events-none disabled:opacity-50 active:translate-y-px [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-brand-600 text-white shadow-sm hover:bg-brand-700 hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand-500/40',
        accent: 'bg-accent-500 text-white shadow-sm hover:bg-accent-600 hover:shadow-md',
        secondary: 'bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100',
        outline: 'border border-line-strong bg-surface text-ink-soft shadow-sm hover:border-brand-300 hover:bg-brand-50/60 hover:text-brand-700',
        ghost: 'text-muted hover:bg-brand-50 hover:text-brand-700',
        danger: 'bg-danger text-white shadow-sm hover:bg-[#B91C1C]',
        dangerOutline: 'border border-danger/30 bg-danger-soft text-danger hover:bg-danger hover:text-white',
        dark: 'bg-brand-950 text-white hover:bg-brand-900 shadow-md',
        link: 'text-brand-600 underline-offset-4 hover:underline px-0',
      },
      size: {
        xs: 'h-7 px-2.5 text-xs [&_svg]:size-3.5',
        sm: 'h-9 px-3.5 text-sm [&_svg]:size-4',
        md: 'h-10 px-4 text-sm [&_svg]:size-4',
        lg: 'h-12 px-6 text-base [&_svg]:size-5',
        icon: 'size-9 [&_svg]:size-4',
        iconSm: 'size-7 [&_svg]:size-3.5',
        iconLg: 'size-12 [&_svg]:size-5',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading = false, disabled, children, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';

export interface IconButtonProps extends ButtonProps {
  label: string;
}

/** Square icon-only button. `label` is required and becomes the aria-label. */
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, label, size = 'icon', variant = 'ghost', ...props }, ref) => (
    <Button
      ref={ref}
      aria-label={label}
      title={label}
      size={size}
      variant={variant}
      className={cn('shrink-0', className)}
      {...props}
    />
  ),
);
IconButton.displayName = 'IconButton';
