'use client';

import * as React from 'react';
import { Activity, CheckCircle2, XCircle, RefreshCw, Timer } from 'lucide-react';
import { Badge, Button } from '@/components/ui';
import { cn } from '@/lib/cn';

interface CheckResult {
  at: Date;
  ok: boolean;
  latencyMs: number | null;
  detail?: { status?: string; db?: string; version?: string; uptime?: number };
}

const HISTORY_LIMIT = 12;
const REFRESH_MS = 60_000;

/** {NEXT_PUBLIC_API_URL%/api/v1}/health — per the deployment contract. */
export function healthUrl(): string {
  const api = process.env.NEXT_PUBLIC_API_URL ?? '';
  return `${api.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '')}/health`;
}

export function StatusChecker() {
  const [history, setHistory] = React.useState<CheckResult[]>([]);
  const [checking, setChecking] = React.useState(true);
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  const runCheck = React.useCallback(async () => {
    setChecking(true);
    const started = performance.now();
    let result: CheckResult;
    try {
      const res = await fetch(healthUrl(), { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      const latencyMs = Math.round(performance.now() - started);
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as CheckResult['detail'];
        result = { at: new Date(), ok: data?.db !== 'down', latencyMs, detail: data };
      } else {
        result = { at: new Date(), ok: false, latencyMs, detail: { status: `HTTP ${res.status}` } };
      }
    } catch {
      result = { at: new Date(), ok: false, latencyMs: null };
    }
    setHistory((prev) => [result, ...prev].slice(0, HISTORY_LIMIT));
    setChecking(false);
  }, []);

  React.useEffect(() => {
    void runCheck();
    const id = setInterval(() => void runCheck(), REFRESH_MS);
    return () => clearInterval(id);
  }, [runCheck]);

  const latest = history[0];
  const upChecks = history.filter((h) => h.ok).length;
  const latencies = history.filter((h) => h.ok && h.latencyMs !== null).map((h) => h.latencyMs as number);
  const avgLatency = latencies.length
    ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
    : null;

  return (
    <div className="mx-auto max-w-2xl">
      {/* Current state */}
      <div
        className={cn(
          'cd-card flex flex-col items-center gap-3 p-8 text-center sm:flex-row sm:items-center sm:text-left',
          latest && !latest.ok && 'border-danger/30',
        )}
        role="status"
        aria-live="polite"
      >
        <span
          className={cn(
            'flex size-14 shrink-0 items-center justify-center rounded-card',
            !latest
              ? 'bg-canvas text-muted'
              : latest.ok
                ? 'animate-pulse-ring bg-success-soft text-accent-700'
                : 'bg-danger-soft text-danger',
          )}
        >
          {!latest ? (
            <Activity className="size-6 animate-pulse" aria-hidden />
          ) : latest.ok ? (
            <CheckCircle2 className="size-7" aria-hidden />
          ) : (
            <XCircle className="size-7" aria-hidden />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-2xl font-semibold text-brand-950">
            {!latest ? 'Checking…' : latest.ok ? 'All systems operational' : 'We cannot reach the API'}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {latest?.ok
              ? `Health endpoint responded in ${latest.latencyMs} ms${latest.detail?.db ? ` · database ${latest.detail.db}` : ''}${latest.detail?.version ? ` · version ${latest.detail.version}` : ''}`
              : latest
                ? 'The platform may be undergoing maintenance or experiencing an incident. If it persists, email contact@campusdesk.eu and we will confirm.'
                : 'Pinging the health endpoint…'}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void runCheck()} loading={checking} className="shrink-0">
          {!checking && <RefreshCw aria-hidden />}
          Check now
        </Button>
      </div>

      {/* Latency + recent checks */}
      <div className="mt-5 grid gap-5 sm:grid-cols-[1fr_1.4fr]">
        <div className="cd-card p-5">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-muted">
            <Timer className="size-3.5 text-brand-500" aria-hidden />
            Latency (this session)
          </h3>
          <p className="mt-3 font-display text-3xl font-semibold tabular-nums text-brand-950">
            {avgLatency !== null ? `${avgLatency} ms` : '—'}
          </p>
          <p className="mt-1 text-xs text-muted">
            Average of {latencies.length} successful check{latencies.length === 1 ? '' : 's'} from
            your browser. Re-checks every 60 seconds; nothing is stored server-side.
          </p>
          <div className="mt-4 flex h-10 items-end gap-1" aria-hidden>
            {history
              .slice(0, HISTORY_LIMIT)
              .reverse()
              .map((h, i) => (
                <span
                  key={i}
                  className={cn(
                    'flex-1 rounded-t-sm',
                    h.ok ? 'bg-accent-500/70' : 'bg-danger/70',
                  )}
                  style={{
                    height: h.latencyMs !== null ? `${Math.min(100, Math.max(8, (h.latencyMs / 800) * 100))}%` : '12%',
                  }}
                  title={h.ok ? `${h.latencyMs} ms` : 'unreachable'}
                />
              ))}
          </div>
        </div>

        <div className="cd-card p-5">
          <h3 className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.1em] text-muted">
            Recent checks
            <Badge tone={upChecks === history.length && history.length > 0 ? 'accent' : 'warn'} size="sm">
              {upChecks}/{history.length} up
            </Badge>
          </h3>
          <ul className="mt-3 divide-y divide-line">
            {history.length === 0 && (
              <li className="py-3 text-xs text-muted">Waiting for the first check…</li>
            )}
            {history.map((h, i) => (
              <li key={i} className="flex items-center gap-3 py-2.5 text-xs">
                <span
                  className={cn('size-2 shrink-0 rounded-pill', h.ok ? 'bg-accent-500' : 'bg-danger')}
                  aria-hidden
                />
                <span className="font-medium text-ink-soft">{h.ok ? 'Operational' : 'Unreachable'}</span>
                {mounted && (
                  <time className="text-muted tabular-nums" dateTime={h.at.toISOString()}>
                    {h.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </time>
                )}
                <span className="ml-auto tabular-nums text-muted">
                  {h.latencyMs !== null ? `${h.latencyMs} ms` : '—'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
