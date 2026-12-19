'use client';

/**
 * Demo credentials panel on /login.
 *
 * The seeded tenant (SEED_DEMO=true) is Northfield University. A reviewer should
 * be able to get straight in without reading `apps/api/prisma/seed.ts`, so each
 * account can be filled into the form with one click.
 */
import * as React from 'react';
import { Building2, KeyRound } from 'lucide-react';
import { Badge, Button, Card, CardBody, CardHeader, toastError } from '@/components/ui';
import { DEMO_ACCOUNTS, DEMO_INSTITUTION, type DemoAccount } from '@/lib/portal/demoAccounts';

export function DemoAccountsPanel({ onUse }: { onUse: (account: DemoAccount) => void }) {
  const [copied, setCopied] = React.useState<string | null>(null);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      setTimeout(() => setCopied((prev) => (prev === value ? null : prev)), 1500);
    } catch {
      toastError('Could not copy', 'Select the text and copy it manually.');
    }
  };

  return (
    <Card>
      <CardHeader
        icon={<KeyRound />}
        title="Demo accounts"
        description={`Seeded into ${DEMO_INSTITUTION.name} when SEED_DEMO=true. Click “Use” to fill the form.`}
      />
      <CardBody className="space-y-2.5">
        {DEMO_ACCOUNTS.map((account) => {
          const isPlatform = !account.institutionCode;
          return (
            <div
              key={account.email}
              className="rounded-control border border-line bg-canvas/60 p-3 transition-colors hover:border-brand-200 hover:bg-brand-50/40"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={isPlatform ? 'violet' : account.role === 'Student' ? 'info' : 'brand'} size="sm">
                  {account.role}
                </Badge>
                {!isPlatform && (
                  <span className="inline-flex items-center gap-1 text-2xs text-muted">
                    <Building2 className="size-3" aria-hidden />
                    code: <code className="font-mono text-ink-soft">{account.institutionCode}</code>
                  </span>
                )}
                <Button
                  variant="outline"
                  size="xs"
                  className="ml-auto"
                  onClick={() => onUse(account)}
                  disabled={isPlatform}
                  title={isPlatform ? 'Set by SUPER_ADMIN_PASSWORD in .env' : `Sign in as ${account.role}`}
                >
                  Use
                </Button>
              </div>

              <dl className="mt-2 space-y-1 text-xs">
                <div className="flex items-center gap-2">
                  <dt className="sr-only">Email</dt>
                  <dd>
                    <button
                      type="button"
                      onClick={() => void copy(account.email)}
                      className="font-mono text-brand-700 underline-offset-2 hover:underline"
                      title="Copy email"
                    >
                      {account.email}
                    </button>
                  </dd>
                  <dd className="text-2xs text-muted-soft">{copied === account.email ? 'copied' : ''}</dd>
                </div>
                <div className="flex items-center gap-2">
                  <dt className="sr-only">Password</dt>
                  <dd>
                    <button
                      type="button"
                      onClick={() => void copy(account.password)}
                      className="font-mono text-ink-soft underline-offset-2 hover:underline"
                      title="Copy password"
                    >
                      {account.password}
                    </button>
                  </dd>
                </div>
              </dl>

              <p className="mt-2 text-2xs leading-relaxed text-muted">{account.blurb}</p>
            </div>
          );
        })}

        <p className="pt-1 text-2xs leading-relaxed text-muted-soft">
          Keep the platform-owner password out of the UI: it is the value of <code className="font-mono">SUPER_ADMIN_PASSWORD</code> in
          your <code className="font-mono">.env</code>.
        </p>
      </CardBody>
    </Card>
  );
}
