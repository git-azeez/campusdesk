'use client';

/**
 * Settings → Categories tab.
 *
 * Ticket categories drive routing and SLAs: each one carries a
 * `defaultSlaHours` (the due date the server stamps on new tickets) and an
 * optional default department. Inline CRUD with optimistic toggles, soft
 * deletes and `toastUndo` (inside `useDeleteCategory`).
 */
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { Clock3, FolderTree, Pencil, Plus, Search, Trash2 } from 'lucide-react';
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
  SegmentedControl,
  Select,
  Switch,
  Textarea,
  type Column,
} from '@/components/ui';
import { ExamplePanel } from '@/components/portal/ExamplePanel';
import { ErrorBlock } from '@/components/portal/State';
import { qk } from '@/lib/api/keys';
import { isApiError, type FieldErrors } from '@/lib/api/errors';
import { useCategories, useCreateCategory, useDeleteCategory, useDepartments, useUpdateCategory } from '@/lib/api/hooks';
import { pluralise, slugify } from '@/lib/format';
import { useDebouncedValue } from '@/lib/portal/hooks';
import { useOptimisticArray } from './optimistic';
import type { Category, Department } from '@/lib/api/types';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter a category name students will recognise'),
  slug: z
    .string()
    .trim()
    .refine((value) => !value || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value), 'Lowercase letters, numbers and hyphens only'),
  description: z.string(),
  icon: z.string().trim().max(24, 'Keep the icon marker short'),
  defaultSlaHours: z.string(),
  defaultDepartmentId: z.string(),
  sortOrder: z.string(),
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

interface CategoryFormState {
  name: string;
  slug: string;
  slugTouched: boolean;
  description: string;
  icon: string;
  defaultSlaHours: string;
  defaultDepartmentId: string;
  sortOrder: string;
  isActive: boolean;
}

const EMPTY_FORM: CategoryFormState = {
  name: '',
  slug: '',
  slugTouched: false,
  description: '',
  icon: '',
  defaultSlaHours: '48',
  defaultDepartmentId: '',
  sortOrder: '0',
  isActive: true,
};

function formFromCategory(category: Category): CategoryFormState {
  return {
    name: category.name,
    slug: category.slug,
    slugTouched: true,
    description: category.description ?? '',
    icon: category.icon ?? '',
    defaultSlaHours: String(category.defaultSlaHours),
    defaultDepartmentId: category.defaultDepartmentId ?? '',
    sortOrder: String(category.sortOrder),
    isActive: category.isActive,
  };
}

export function CategoriesPanel() {
  const queryClient = useQueryClient();
  const optimistic = useOptimisticArray();
  const categoriesQuery = useCategories(true);
  const departmentsQuery = useDepartments(true);
  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();

  const [search, setSearch] = React.useState('');
  const [visibility, setVisibility] = React.useState<'all' | 'active' | 'inactive'>('all');
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Category | null>(null);
  const [form, setForm] = React.useState<CategoryFormState>(EMPTY_FORM);
  const [errors, setErrors] = React.useState<FieldErrors>({});
  const [pendingDelete, setPendingDelete] = React.useState<Category | null>(null);
  const firstFieldRef = React.useRef<HTMLInputElement>(null);

  const debouncedSearch = useDebouncedValue(search, 250);
  const departments = departmentsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];

  const visible = React.useMemo(() => {
    const term = debouncedSearch.trim().toLowerCase();
    return categories
      .filter((category) =>
        visibility === 'all' ? true : visibility === 'active' ? category.isActive : !category.isActive,
      )
      .filter(
        (category) =>
          !term ||
          category.name.toLowerCase().includes(term) ||
          category.slug.toLowerCase().includes(term) ||
          (category.description ?? '').toLowerCase().includes(term),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  }, [categories, debouncedSearch, visibility]);

  const departmentName = (id?: string | null) => departments.find((d) => d.id === id)?.name ?? null;

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, sortOrder: String(categories.length) });
    setErrors({});
    setFormOpen(true);
    setTimeout(() => firstFieldRef.current?.focus(), 30);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setForm(formFromCategory(category));
    setErrors({});
    setFormOpen(true);
    setTimeout(() => firstFieldRef.current?.focus(), 30);
  };

  const toggleActive = (category: Category, next: boolean) => {
    const rollback = optimistic.patchRow<Category>(qk.categories(), category.id, { isActive: next });
    updateCategory.mutate(
      { id: category.id, patch: { isActive: next } },
      {
        onError: () => {
          rollback();
          void queryClient.invalidateQueries({ queryKey: qk.categories() });
        },
      },
    );
  };

  const requestDelete = (category: Category) => setPendingDelete(category);

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const rollback = optimistic.removeRow<Category>(qk.categories(), pendingDelete.id);
    deleteCategory.mutate(pendingDelete.id, {
      onError: () => {
        rollback();
        void queryClient.invalidateQueries({ queryKey: qk.categories() });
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
    const slaHours = Number(parsed.data.defaultSlaHours);
    if (!Number.isFinite(slaHours) || slaHours <= 0 || slaHours > 720) {
      setErrors({ defaultSlaHours: 'Enter a number of hours between 1 and 720 (30 days)' });
      return;
    }
    const order = parsed.data.sortOrder.trim() ? Number(parsed.data.sortOrder) : 0;
    if (!Number.isFinite(order)) {
      setErrors({ sortOrder: 'Order must be a number' });
      return;
    }

    const input = {
      name: parsed.data.name,
      slug: parsed.data.slug || slugify(parsed.data.name) || undefined,
      description: parsed.data.description.trim() || null,
      icon: parsed.data.icon || 'tag',
      defaultSlaHours: slaHours,
      defaultDepartmentId: parsed.data.defaultDepartmentId || null,
      sortOrder: order,
      isActive: parsed.data.isActive,
    };

    const onError = (error: Error) => {
      if (isApiError(error)) setErrors(error.fieldErrors);
    };

    if (editing) {
      updateCategory.mutate({ id: editing.id, patch: input }, { onError, onSuccess: () => setFormOpen(false) });
    } else {
      createCategory.mutate(input, { onError, onSuccess: () => setFormOpen(false) });
    }
  };

  const pending = createCategory.isPending || updateCategory.isPending;

  const columns: Column<Category>[] = [
    {
      key: 'name',
      header: 'Category',
      className: 'min-w-[13rem]',
      render: (category) => (
        <span className="min-w-0">
          <span className="flex items-center gap-2">
            <span className="truncate font-medium text-ink">{category.name}</span>
            {!category.isActive && (
              <Badge tone="neutral" size="sm">
                Hidden
              </Badge>
            )}
          </span>
          <span className="mt-0.5 block truncate font-mono text-2xs text-muted">/{category.slug}</span>
        </span>
      ),
    },
    {
      key: 'defaultSlaHours',
      header: 'SLA target',
      render: (category) => (
        <span className="inline-flex items-center gap-1.5 text-sm tabular-nums text-ink-soft">
          <Clock3 className="size-3.5 text-brand-500" aria-hidden />
          {pluralise(category.defaultSlaHours, 'hour')}
        </span>
      ),
    },
    {
      key: 'defaultDepartmentId',
      header: 'Default department',
      className: 'hidden md:table-cell',
      render: (category) => <span className="text-sm text-ink-soft">{departmentName(category.defaultDepartmentId) ?? '—'}</span>,
    },
    {
      key: 'tickets',
      header: 'Tickets',
      className: 'hidden lg:table-cell',
      render: (category) => <span className="text-sm tabular-nums text-muted">{category._count?.tickets ?? '—'}</span>,
    },
    {
      key: 'sortOrder',
      header: 'Order',
      className: 'hidden lg:table-cell',
      render: (category) => <span className="text-sm tabular-nums text-muted">{category.sortOrder}</span>,
    },
    {
      key: 'isActive',
      header: 'Active',
      render: (category) => (
        <Switch
          checked={category.isActive}
          onChange={(next) => toggleActive(category, next)}
          label={`${category.isActive ? 'Hide' : 'Show'} category ${category.name}`}
        />
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'text-right',
      render: (category) => (
        <span className="inline-flex items-center gap-1">
          <IconButton label={`Edit category ${category.name}`} size="iconSm" variant="ghost" onClick={() => openEdit(category)}>
            <Pencil />
          </IconButton>
          <IconButton
            label={`Delete category ${category.name}`}
            size="iconSm"
            variant="ghost"
            className="hover:bg-danger-soft hover:text-danger"
            onClick={() => requestDelete(category)}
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
          title="Categories"
          description="What students can raise a ticket about. Each category sets the response commitment: Results & Grades earns 24 hours because a missing grade blocks a resit application, while Admissions can promise 72 — an offer decision rarely turns on a single day."
          icon={<FolderTree aria-hidden />}
          action={
            <Button variant="primary" size="sm" onClick={openCreate}>
              <Plus aria-hidden />
              New category
            </Button>
          }
        />

        <div className="flex flex-col gap-2.5 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <Input
            aria-label="Search categories"
            type="search"
            placeholder="Search categories…"
            value={search}
            leading={<Search aria-hidden />}
            onChange={(event) => setSearch(event.target.value)}
            className="sm:max-w-xs"
          />
          <SegmentedControl
            options={[
              { value: 'all', label: 'All' },
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Hidden' },
            ]}
            value={visibility}
            onChange={setVisibility}
          />
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {categoriesQuery.isFetching ? 'Loading categories…' : `${visible.length} categories shown.`}
        </p>

        {categoriesQuery.isError ? (
          <CardBody>
            <ErrorBlock error={categoriesQuery.error} onRetry={() => void categoriesQuery.refetch()} />
          </CardBody>
        ) : (
          <DataTable
            caption="Ticket categories"
            columns={columns}
            rows={visible}
            rowKey={(category) => category.id}
            loading={categoriesQuery.isPending}
            skeletonRows={5}
            empty={
              debouncedSearch || visibility !== 'all' ? (
                <EmptyState
                  icon={<Search />}
                  title="No categories match"
                  message="Adjust the search or the visibility filter to see the rest of your list."
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSearch('');
                        setVisibility('all');
                      }}
                    >
                      Clear filters
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={<FolderTree />}
                  title="No categories yet"
                  message="Students cannot raise a ticket until at least one category exists. Start with the five that generate most traffic: syllabus, exams, results, fees and accommodation."
                  action={
                    <Button variant="primary" size="sm" onClick={openCreate}>
                      New category
                    </Button>
                  }
                />
              )
            }
          />
        )}
      </Card>

      <ExamplePanel example="sla-chart" />

      <Modal
        open={formOpen}
        onClose={pending ? () => undefined : () => setFormOpen(false)}
        title={editing ? `Edit ${editing.name}` : 'New category'}
        description="The SLA target becomes the ticket's due date the moment a student submits."
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setFormOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={submitForm} loading={pending}>
              {editing ? 'Save category' : 'Create category'}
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
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="cat-name" required error={errors.name ?? null}>
              <Input
                id="cat-name"
                ref={firstFieldRef}
                value={form.name}
                invalid={Boolean(errors.name)}
                placeholder="Results & Grades"
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    name: event.target.value,
                    slug: prev.slugTouched ? prev.slug : slugify(event.target.value),
                  }))
                }
              />
            </Field>
            <Field label="Slug" htmlFor="cat-slug" error={errors.slug ?? null} hint="URL-safe identifier. Derived from the name until you edit it.">
              <Input
                id="cat-slug"
                value={form.slug}
                invalid={Boolean(errors.slug)}
                className="font-mono text-xs"
                placeholder="results-grades"
                onChange={(event) => setForm((prev) => ({ ...prev, slug: event.target.value, slugTouched: true }))}
              />
            </Field>
          </div>

          <Field label="Description" htmlFor="cat-description" error={errors.description ?? null} hint="One line shown to students choosing a category.">
            <Textarea
              id="cat-description"
              rows={2}
              value={form.description}
              invalid={Boolean(errors.description)}
              placeholder="Missing grades, transcript errors, resit eligibility and classification queries."
              onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Icon marker" htmlFor="cat-icon" error={errors.icon ?? null} hint="Short key, e.g. graduation-cap.">
              <Input
                id="cat-icon"
                value={form.icon}
                invalid={Boolean(errors.icon)}
                placeholder="graduation-cap"
                onChange={(event) => setForm((prev) => ({ ...prev, icon: event.target.value }))}
              />
            </Field>
            <Field label="SLA target (hours)" htmlFor="cat-sla" required error={errors.defaultSlaHours ?? null}>
              <Input
                id="cat-sla"
                inputMode="numeric"
                value={form.defaultSlaHours}
                invalid={Boolean(errors.defaultSlaHours)}
                className="tabular-nums"
                onChange={(event) => setForm((prev) => ({ ...prev, defaultSlaHours: event.target.value }))}
              />
            </Field>
            <Field label="Display order" htmlFor="cat-order" error={errors.sortOrder ?? null}>
              <Input
                id="cat-order"
                inputMode="numeric"
                value={form.sortOrder}
                invalid={Boolean(errors.sortOrder)}
                className="tabular-nums"
                onChange={(event) => setForm((prev) => ({ ...prev, sortOrder: event.target.value }))}
              />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Default department" htmlFor="cat-department" error={errors.defaultDepartmentId ?? null} hint="New tickets in this category start here.">
              <Select
                id="cat-department"
                value={form.defaultDepartmentId}
                placeholder="None — triage by hand"
                onChange={(event) => setForm((prev) => ({ ...prev, defaultDepartmentId: event.target.value }))}
              >
                {departments.map((department: Department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex items-end pb-1.5">
              <Switch
                checked={form.isActive}
                onChange={(next) => setForm((prev) => ({ ...prev, isActive: next }))}
                label="Category visible to students"
              />
              <span className="ml-3 pb-1 text-sm text-ink-soft">{form.isActive ? 'Visible to students' : 'Hidden from students'}</span>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        title={`Delete ${pendingDelete?.name ?? 'category'}?`}
        confirmLabel="Delete category"
        loading={deleteCategory.isPending}
        message={
          <>
            Existing tickets keep their category. New tickets will not be able to select it, and you can undo from the
            toast for a few seconds afterwards.
          </>
        }
      />
    </div>
  );
}
