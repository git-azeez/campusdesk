'use client';

/**
 * Settings → Departments tab.
 *
 * Academic and administrative departments own tickets and people. Inline CRUD
 * with an optimistic active toggle, soft delete and `toastUndo` (inside
 * `useDeleteDepartment`).
 */
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Building2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  Switch,
  Textarea,
  type Column,
} from '@/components/ui';
import { ErrorBlock } from '@/components/portal/State';
import { qk } from '@/lib/api/keys';
import { isApiError, type FieldErrors } from '@/lib/api/errors';
import { useCreateDepartment, useDeleteDepartment, useDepartments, useUpdateDepartment } from '@/lib/api/hooks';
import { useDebouncedValue } from '@/lib/portal/hooks';
import { useOptimisticArray } from './optimistic';
import type { Department } from '@/lib/api/types';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter the department name'),
  code: z
    .string()
    .trim()
    .min(2, 'Enter a short code, e.g. REG or CS')
    .max(12, 'Keep the code to 12 characters or fewer')
    .refine((value) => /^[A-Za-z0-9-]+$/.test(value), 'Letters, numbers and hyphens only'),
  description: z.string(),
  isActive: z.boolean(),
});

function issuesToErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'form';
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

interface DepartmentFormState {
  name: string;
  code: string;
  description: string;
  isActive: boolean;
}

const EMPTY_FORM: DepartmentFormState = { name: '', code: '', description: '', isActive: true };

export function DepartmentsPanel() {
  const queryClient = useQueryClient();
  const optimistic = useOptimisticArray();
  const departmentsQuery = useDepartments(true);
  const createDepartment = useCreateDepartment();
  const updateDepartment = useUpdateDepartment();
  const deleteDepartment = useDeleteDepartment();

  const [search, setSearch] = React.useState('');
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Department | null>(null);
  const [form, setForm] = React.useState<DepartmentFormState>(EMPTY_FORM);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [pendingDelete, setPendingDelete] = React.useState<Department | null>(null);
  const firstFieldRef = React.useRef<HTMLInputElement>(null);

  const debouncedSearch = useDebouncedValue(search, 250);
  const departments = departmentsQuery.data ?? [];

  const visible = React.useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase();
    return departments
      .filter(
        (department) =>
          !term ||
          department.name.toLowerCase().includes(term) ||
          department.code.toLowerCase().includes(term) ||
          (department.description ?? '').toLowerCase().includes(term),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [departments, debouncedSearch]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setErrors({});
    setFormOpen(true);
    setTimeout(() => firstFieldRef.current?.focus(), 30);
  };

  const openEdit = (department: Department) => {
    setEditing(department);
    setForm({
      name: department.name,
      code: department.code,
      description: department.description ?? '',
      isActive: department.isActive,
    });
    setErrors({});
    setFormOpen(true);
    setTimeout(() => firstFieldRef.current?.focus(), 30);
  };

  const toggleActive = (department: Department, next: boolean) => {
    const rollback = optimistic.patchRow<Department>(qk.departments(), department.id, { isActive: next });
    updateDepartment.mutate(
      { id: department.id, patch: { isActive: next } },
      {
        onError: () => {
          rollback();
          void queryClient.invalidateQueries({ queryKey: qk.departments() });
        },
      },
    );
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const rollback = optimistic.removeRow<Department>(qk.departments(), pendingDelete.id);
    deleteDepartment.mutate(pendingDelete.id, {
      onError: () => {
        rollback();
        void queryClient.invalidateQueries({ queryKey: qk.departments() });
      },
    });
    setPendingDelete(null);
  };

  const submitForm = () => {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      setErrors(issuesToErrors(parsed.error));
      return;
    }
    const input = {
      name: parsed.data.name,
      code: parsed.data.code.toUpperCase(),
      description: parsed.data.description.trim() || null,
      isActive: parsed.data.isActive,
    };
    const onError = (error: Error) => {
      if (isApiError(error)) setErrors(error.fieldErrors);
    };
    if (editing) {
      updateDepartment.mutate({ id: editing.id, patch: input }, { onError, onSuccess: () => setFormOpen(false) });
    } else {
      createDepartment.mutate(input, { onError, onSuccess: () => setFormOpen(false) });
    }
  };

  const pending = createDepartment.isPending || updateDepartment.isPending;

  const columns: Column<Department>[] = [
    {
      key: 'name',
      header: 'Department',
      className: 'min-w-[12rem]',
      render: (department) => (
        <span className="flex items-center gap-2">
          <span className="truncate font-medium text-ink">{department.name}</span>
          {!department.isActive && (
            <Badge tone="neutral" size="sm">
              Inactive
            </Badge>
          )}
        </span>
      ),
    },
    {
      key: 'code',
      header: 'Code',
      render: (department) => <code className="font-mono text-xs font-semibold text-brand-700">{department.code}</code>,
    },
    {
      key: 'description',
      header: 'Description',
      className: 'hidden md:table-cell',
      render: (department) => (
        <span className="block max-w-md truncate text-sm text-muted">{department.description || '—'}</span>
      ),
    },
    {
      key: 'isActive',
      header: 'Active',
      render: (department) => (
        <Switch
          checked={department.isActive}
          onChange={(next) => toggleActive(department, next)}
          label={`${department.isActive ? 'Deactivate' : 'Activate'} department ${department.name}`}
        />
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'text-right',
      render: (department) => (
        <span className="inline-flex items-center gap-1">
          <IconButton label={`Edit department ${department.name}`} size="iconSm" variant="ghost" onClick={() => openEdit(department)}>
            <Pencil />
          </IconButton>
          <IconButton
            label={`Delete department ${department.name}`}
            size="iconSm"
            variant="ghost"
            className="hover:bg-danger-soft hover:text-danger"
            onClick={() => setPendingDelete(department)}
          >
            <Trash2 />
          </IconButton>
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="Departments"
          description="Who owns which queries. Categories route to a default department, staff belong to one, and announcements can be targeted at one."
          icon={<Building2 aria-hidden />}
          action={
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus aria-hidden />
              New department
            </Button>
          }
        />

        <div className="border-b border-line px-4 py-3">
          <Input
            aria-label="Search departments"
            type="search"
            placeholder="Search departments…"
            value={search}
            leading={<Search aria-hidden />}
            onChange={(event) => setSearch(event.target.value)}
            className="sm:max-w-xs"
          />
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {departmentsQuery.isFetching ? 'Loading departments…' : `${visible.length} departments shown.`}
        </p>

        {departmentsQuery.isError ? (
          <CardBody>
            <ErrorBlock error={departmentsQuery.error} onRetry={() => void departmentsQuery.refetch()} />
          </CardBody>
        ) : (
          <DataTable
            caption="Departments at your institution"
            columns={columns}
            rows={visible}
            rowKey={(department) => department.id}
            loading={departmentsQuery.isPending}
            skeletonRows={4}
            empty={
              debouncedSearch ? (
                <EmptyState
                  icon={<Search />}
                  title="No departments match"
                  message="Try a different name or code."
                  action={
                    <Button variant="outline" size="sm" onClick={() => setSearch('')}>
                      Clear search
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={<Building2 />}
                  title="No departments yet"
                  message="Add the teams that answer queries — Registry, Exams Office, Finance, Accommodation — so tickets can be routed to the right people instead of a shared pile."
                  action={
                    <Button variant="primary" size="sm" onClick={openCreate}>
                      New department
                    </Button>
                  }
                />
              )
            }
          />
        )}
      </Card>

      <Modal
        open={formOpen}
        onClose={pending ? () => undefined : () => setFormOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'New department'}
        description="The code appears on routing rules and reports, so keep it short and stable."
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={submitForm} loading={pending}>
              {editing ? 'Save department' : 'Create department'}
            </Button>
          </>
        }
      >
        <form
          noValidate
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            submitForm();
          }}
        >
          <Field label="Name" htmlFor="dept-name" required error={errors.name ?? null}>
            <Input
              id="dept-name"
              ref={firstFieldRef}
              value={form.name}
              invalid={Boolean(errors.name)}
              placeholder="Registry Office"
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
            />
          </Field>

          <Field label="Code" htmlFor="dept-code" required error={errors.code ?? null} hint="2–12 characters, e.g. REG, EXAMS, FIN.">
            <Input
              id="dept-code"
              value={form.code}
              invalid={Boolean(errors.code)}
              className="font-mono uppercase"
              placeholder="REG"
              onChange={(event) => setForm((prev) => ({ ...prev, code: event.target.value }))}
            />
          </Field>

          <Field label="Description" htmlFor="dept-description" error={errors.description ?? null} hint="What this team answers. Shown to staff when they route a ticket.">
            <Textarea
              id="dept-description"
              rows={3}
              value={form.description}
              invalid={Boolean(errors.description)}
              placeholder="Transcripts, enrolment records, graduation ceremonies and formal letters."
              onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
            />
          </Field>

          <Switch
            checked={form.isActive}
            onChange={(next) => setForm((prev) => ({ ...prev, isActive: next }))}
            label="Department accepts new tickets"
            description={form.isActive ? 'Open for routing and announcements.' : 'Hidden from routing until reactivated.'}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        title={`Delete ${pendingDelete?.name ?? 'department'}?`}
        confirmLabel="Delete department"
        loading={deleteDepartment.isPending}
        message={
          <>
            People keep their records but lose this department assignment, and categories routed here will need a new
            default. You can undo from the toast for a few seconds afterwards.
          </>
        }
      />
    </div>
  );
}
