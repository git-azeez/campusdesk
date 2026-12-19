'use client';

/**
 * Bulk invite.
 *
 * Paste one person per line — `email, firstName, lastName, role` — preview what
 * parsed, see exactly which lines did not and why, then create the valid rows
 * sequentially with a progress bar and a per-row success/failure summary.
 *
 * CONTRACT §3 has no batch endpoint (`POST /users` is one person at a time), so
 * the rows are created in order through the shared resource layer. Each row gets
 * a generated temporary password that is shown once in the summary so the admin
 * can distribute it; nothing is emailed until SMTP is configured.
 */
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check } from 'lucide-react';
import { Alert, Badge, Button, DataTable, Field, Modal, Select, Spinner, Textarea, type Column } from '@/components/ui';
import { createUser } from '@/lib/api/resources';
import { qk } from '@/lib/api/keys';
import { isApiError } from '@/lib/api/errors';
import { ROLE_LABEL, isEmail } from '@/lib/format';
import type { Department, Role } from '@/lib/api/types';

type InviteRole = Exclude<Role, 'SUPER_ADMIN'>;
const INVITE_ROLES: InviteRole[] = ['STUDENT', 'STAFF', 'ADMIN'];

const ROLE_ALIASES: Record<string, InviteRole> = {
  student: 'STUDENT',
  staff: 'STAFF',
  admin: 'ADMIN',
  administrator: 'ADMIN',
  super_admin: 'ADMIN',
  superadmin: 'ADMIN',
};

export interface ParsedInvite {
  line: number;
  raw: string;
  email: string;
  firstName: string;
  lastName: string;
  role: InviteRole;
  ok: true;
}

export interface RejectedInvite {
  line: number;
  raw: string;
  reason: string;
  ok: false;
}

export type InviteRow = ParsedInvite | RejectedInvite;

/** Pure parser — exported for reuse and easy to reason about. */
export function parseInviteLines(text: string): InviteRow[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line, index) => {
      const raw = { line: index + 1, raw: line } as const;
      const parts = line.split(/[,;\t]/).map((part) => part.trim());
      if (parts.length < 4) {
        return { ...raw, ok: false, reason: 'Expected four comma-separated values: email, first name, last name, role' };
      }
      const [email, firstName, lastName, roleText] = parts;
      if (!isEmail(email)) return { ...raw, ok: false, reason: `"${email}" is not a valid email address` };
      if (!firstName) return { ...raw, ok: false, reason: 'First name is missing' };
      if (!lastName) return { ...raw, ok: false, reason: 'Last name is missing' };
      const role = ROLE_ALIASES[roleText.toLowerCase()];
      if (!role) {
        return { ...raw, ok: false, reason: `"${roleText}" is not a role — use Student, Staff or Admin` };
      }
      return { ...raw, ok: true, email, firstName, lastName, role };
    });
}

function generateTemporaryPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += alphabet[bytes[i] % alphabet.length];
  return `${out}!`;
}

interface RowResult {
  email: string;
  name: string;
  status: 'pending' | 'created' | 'failed';
  message?: string;
  tempPassword?: string;
}

const previewColumns: Column<ParsedInvite>[] = [
  {
    key: 'name',
    header: 'Name',
    render: (row) => (
      <span className="text-ink-soft">
        {row.firstName} {row.lastName}
      </span>
    ),
  },
  { key: 'email', header: 'Email', render: (row) => <span className="font-mono text-xs text-muted">{row.email}</span> },
  { key: 'role', header: 'Role', render: (row) => <span className="text-ink-soft">{ROLE_LABEL[row.role]}</span> },
];

export function BulkInvite({
  open,
  departments,
  onClose,
}: {
  open: boolean;
  departments: Department[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [text, setText] = React.useState('');
  const [departmentId, setDepartmentId] = React.useState('');
  const [running, setRunning] = React.useState(false);
  const [progress, setProgress] = React.useState({ done: 0, total: 0 });
  const [results, setResults] = React.useState<RowResult[]>([]);

  const rows = React.useMemo(() => parseInviteLines(text), [text]);
  const valid = rows.filter((row): row is ParsedInvite => row.ok);
  const rejected = rows.filter((row): row is RejectedInvite => !row.ok);

  React.useEffect(() => {
    if (!open) return;
    setText('');
    setRunning(false);
    setResults([]);
    setProgress({ done: 0, total: 0 });
  }, [open]);

  const run = async () => {
    if (running || valid.length === 0) return;
    setRunning(true);
    setProgress({ done: 0, total: valid.length });
    const next: RowResult[] = valid.map((row) => ({
      email: row.email,
      name: `${row.firstName} ${row.lastName}`,
      status: 'pending' as const,
    }));
    setResults(next);

    for (let i = 0; i < valid.length; i++) {
      const row = valid[i];
      const tempPassword = generateTemporaryPassword();
      try {
        await createUser({
          email: row.email,
          password: tempPassword,
          role: row.role,
          firstName: row.firstName,
          lastName: row.lastName,
          departmentId: departmentId || null,
        });
        setResults((prev) =>
          prev.map((result, index) =>
            index === i ? { ...result, status: 'created', tempPassword } : result,
          ),
        );
      } catch (error) {
        const message = isApiError(error) ? error.message : error instanceof Error ? error.message : 'Unknown failure';
        setResults((prev) =>
          prev.map((result, index) => (index === i ? { ...result, status: 'failed', message } : result)),
        );
      }
      setProgress({ done: i + 1, total: valid.length });
    }

    void queryClient.invalidateQueries({ queryKey: qk.usersAll() });
    setRunning(false);
  };

  const created = results.filter((result) => result.status === 'created').length;
  const failed = results.filter((result) => result.status === 'failed').length;
  const finished = !running && results.length > 0 && progress.done === progress.total;
  const percent = progress.total === 0 ? 0 : Math.round((progress.done / progress.total) * 100);

  return (
    <Modal
      open={open}
      onClose={running ? () => undefined : onClose}
      title="Invite people in bulk"
      description="Paste a list from your registry spreadsheet. Nothing is sent until you press Create accounts."
      size="lg"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={running}>
            {finished ? 'Done' : 'Cancel'}
          </Button>
          <Button variant="primary" size="sm" onClick={() => void run()} disabled={running || valid.length === 0} loading={running}>
            {running ? `Creating ${progress.done} of ${progress.total}…` : `Create ${valid.length || ''} account${valid.length === 1 ? '' : 's'}`.trim()}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Field
          label="People to invite"
          htmlFor="bulk-invite-text"
          hint={
            <>
              One per line: <code className="font-mono text-xs">email, first name, last name, role</code>. Role is
              Student, Staff or Admin. Example:{' '}
              <code className="font-mono text-xs">a.okafor@northfield.test, Amara, Okafor, Student</code>
            </>
          }
        >
          <Textarea
            id="bulk-invite-text"
            rows={6}
            value={text}
            disabled={running}
            placeholder={'a.okafor@northfield.test, Amara, Okafor, Student\nj.mercer@northfield.test, Jonas, Mercer, Staff'}
            onChange={(event) => setText(event.target.value)}
            className="font-mono text-xs"
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Department for everyone in this batch"
            htmlFor="bulk-invite-department"
            hint="Optional — you can move people individually afterwards."
          >
            <Select
              id="bulk-invite-department"
              value={departmentId}
              placeholder="No department"
              disabled={running}
              onChange={(event) => setDepartmentId(event.target.value)}
            >
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end gap-2 pb-1">
            <Badge tone="accent">{valid.length} ready</Badge>
            {rejected.length > 0 && <Badge tone="danger">{rejected.length} need fixing</Badge>}
          </div>
        </div>

        {rejected.length > 0 && (
          <Alert tone="danger" title={`${rejected.length} line${rejected.length === 1 ? '' : 's'} cannot be imported`}>
            <ul className="mt-1 space-y-1">
              {rejected.map((row) => (
                <li key={row.line}>
                  Line {row.line}: {row.reason} — <span className="font-mono text-xs">{row.raw}</span>
                </li>
              ))}
            </ul>
          </Alert>
        )}

        {valid.length > 0 && !running && results.length === 0 && (
          <DataTable
            caption="Preview of the accounts that will be created"
            rows={valid}
            rowKey={(row) => String(row.line)}
            className="rounded-control border border-line"
            columns={previewColumns}
          />
        )}

        {(running || results.length > 0) && (
          <div aria-live="polite" role="status" className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-muted">
                <span>{running ? 'Creating accounts…' : `Finished — ${created} created, ${failed} failed`}</span>
                <span className="tabular-nums">
                  {progress.done}/{progress.total}
                </span>
              </div>
              <div
                className="mt-1.5 h-1.5 overflow-hidden rounded-pill bg-line"
                role="progressbar"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Bulk invite progress"
              >
                <span
                  className={`block h-full rounded-pill transition-all duration-300 ${failed > 0 && finished ? 'bg-brand-500' : 'bg-accent-500'}`}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>

            <ul className="max-h-56 space-y-1.5 overflow-y-auto">
              {results.map((result) => (
                <li
                  key={result.email}
                  className="flex items-start gap-2 rounded-control border border-line bg-surface px-3 py-2 text-sm"
                >
                  {result.status === 'pending' && <Spinner className="mt-0.5" label={`Creating ${result.email}`} />}
                  {result.status === 'created' && <Check className="mt-0.5 size-4 shrink-0 text-accent-600" aria-hidden />}
                  {result.status === 'failed' && <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />}
                  {result.status === 'created' ? (
                    <span className="min-w-0">
                      <span className="font-medium text-ink-soft">{result.name}</span>{' '}
                      <span className="text-muted">({result.email}) created.</span>{' '}
                      <span className="text-muted">Temporary password:</span>{' '}
                      <code className="select-all font-mono text-xs font-semibold text-brand-700">{result.tempPassword}</code>
                    </span>
                  ) : result.status === 'failed' ? (
                    <span className="min-w-0">
                      <span className="font-medium text-ink-soft">{result.name}</span>{' '}
                      <span className="text-muted">({result.email}) —</span>{' '}
                      <span className="text-danger">{result.message}</span>
                    </span>
                  ) : (
                    <span className="text-muted">Waiting — {result.email}</span>
                  )}
                </li>
              ))}
            </ul>

            {finished && created > 0 && (
              <p className="text-xs text-muted">
                Copy each temporary password now — it is shown once. Ask people to change it after their first sign-in.
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
