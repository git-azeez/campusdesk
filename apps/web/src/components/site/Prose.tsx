import { cn } from '@/lib/cn';

/**
 * Typography wrapper for long-form pages (legal documents, security detail).
 * Children are plain semantic JSX (h2/h3/p/ul/table) and get consistent,
 * high-contrast academic styling — no runtime cost, no markdown parser.
 */
export function Prose({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'max-w-3xl text-[15px] leading-relaxed text-ink-soft',
        '[&_h2]:mt-12 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-brand-950',
        '[&_h3]:mt-8 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-ink',
        '[&_h4]:mt-6 [&_h4]:text-sm [&_h4]:font-semibold [&_h4]:uppercase [&_h4]:tracking-wide [&_h4]:text-muted',
        '[&_p]:mt-4 [&_p]:leading-relaxed',
        '[&_ul]:mt-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5',
        '[&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5',
        '[&_li]:pl-1 [&_li]:leading-relaxed',
        '[&_strong]:font-semibold [&_strong]:text-ink',
        '[&_a]:font-medium [&_a]:text-brand-600 [&_a]:underline-offset-4 hover:[&_a]:underline',
        '[&_table]:mt-6 [&_table]:w-full [&_table]:border-collapse [&_table]:text-sm',
        '[&_th]:border-b [&_th]:border-line-strong [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-ink',
        '[&_td]:border-b [&_td]:border-line [&_td]:px-3 [&_td]:py-2 [&_td]:align-top',
        '[&_blockquote]:mt-6 [&_blockquote]:border-l-2 [&_blockquote]:border-brand-300 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-muted',
        '[&_hr]:my-10 [&_hr]:border-line',
        className,
      )}
    >
      {children}
    </div>
  );
}
