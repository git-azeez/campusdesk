'use client';

/**
 * The raise-a-ticket form.
 *
 * - category picker as cards (radiogroup semantics + arrow-key nav)
 * - live character counters and the quality checklist from `validation.ts`
 *   (the model-vs-weak-ticket lesson, as live feedback)
 * - staged attachment upload via `useStagedUpload`, ids attached on create
 * - zod validation client-side, API 422 `fieldErrors` merged per field
 * - draft autosave to localStorage with a restore offer (pure serialisation
 *   lives in `draft.ts`)
 */
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Check, CircleAlert, Plus, Tag as TagIcon, X } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Field,
  Input,
  Select,
  Tag,
  Textarea,
} from '@/components/ui';
import { FileDropzone, FileRow } from '@/components/portal/FileDropzone';
import { ErrorBlock, LoadingBlock } from '@/components/portal/State';
import { cn } from '@/lib/cn';
import { useDebouncedValue, readLocalStorage, removeLocalStorage, writeLocalStorage } from '@/lib/portal/hooks';
import { isApiError } from '@/lib/api/errors';
import { useCategories, useCreateTicket, useDepartments, useStagedUpload } from '@/lib/api/hooks';
import { PRIORITY_LABEL, PRIORITY_ORDER } from '@/lib/format';
import {
  DRAFT_STORAGE_KEY,
  DESCRIPTION_MAX,
  TITLE_MAX,
  parseDraft,
  serialiseDraft,
  type TicketDraft,
} from './draft';
import {
  issuesToFieldErrors,
  newTicketSchema,
  parseTagInput,
  qualityChecks,
} from './validation';
import type { Attachment, TicketPriority } from '@/lib/api/types';
import type { FieldErrors } from '@/lib/api/errors';

interface StagedFile {
  key: string;
  filename: string;
  sizeBytes: number;
  status: 'uploading' | 'done' | 'error';
  attachment?: Attachment;
  error?: string;
}

const PRIORITY_HINTS: Record<TicketPriority, string> = {
  URGENT: 'Blocks an exam, a result release or a payment deadline today.',
  HIGH: 'Blocks you this week — a missing grade, a fee dispute with a deadline.',
  MEDIUM: 'Needs an answer, but nothing is blocked right now.',
  LOW: 'Informational, or you already have an alternative route.',
};

export function NewTicketForm() {
  const router = useRouter();
  const categories = useCategories();
  const departments = useDepartments();
  const staged = useStagedUpload();
  const create = useCreateTicket();

  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [categoryId, setCategoryId] = React.useState('');
  const [priority, setPriority] = React.useState<TicketPriority>('MEDIUM');
  const [departmentId, setDepartmentId] = React.useState('');
  const [tags, setTags] = React.useState<string[]>([]);
  const [tagInput, setTagInput] = React.useState('');
  const [files, setFiles] = React.useState<StagedFile[]>([]);
  const [fieldErrors, setFieldErrors] = React.useState<FieldErrors>({});
  const [submitted, setSubmitted] = React.useState(false);
  const [draftOffer, setDraftOffer] = React.useState<TicketDraft | null>(null);
  const [draftDecided, setDraftDecided] = React.useState(false);

  const categoryRefs = React.useRef<Map<string, HTMLButtonElement>>(new Map());
  const titleRef = React.useRef<HTMLInputElement>(null);

  // ------------------------------------------------------- draft restore ----
  React.useEffect(() => {
    const stored = parseDraft(readLocalStorage<string>(DRAFT_STORAGE_KEY));
    if (stored) setDraftOffer(stored);
    else setDraftDecided(true);
  }, []);

  // --------------------------------------------------------- draft save -----
  const formState = React.useMemo(
    () => ({ title, description, categoryId, priority, departmentId, tags }),
    [title, description, categoryId, priority, departmentId, tags],
  );
  const debouncedForm = useDebouncedValue(formState, 600);

  React.useEffect(() => {
    if (!draftDecided) return;
    const serialised = serialiseDraft(debouncedForm);
    if (serialised) writeLocalStorage(DRAFT_STORAGE_KEY, serialised);
    else removeLocalStorage(DRAFT_STORAGE_KEY);
  }, [debouncedForm, draftDecided]);

  const restoreDraft = () => {
    if (!draftOffer) return;
    setTitle(draftOffer.title);
    setDescription(draftOffer.description);
    setCategoryId(draftOffer.categoryId);
    if (PRIORITY_ORDER.includes(draftOffer.priority as TicketPriority)) {
      setPriority(draftOffer.priority as TicketPriority);
    }
    setDepartmentId(draftOffer.departmentId);
    setTags(draftOffer.tags);
    setDraftOffer(null);
    setDraftDecided(true);
  };

  const discardDraft = () => {
    removeLocalStorage(DRAFT_STORAGE_KEY);
    setDraftOffer(null);
    setDraftDecided(true);
  };

  // ------------------------------------------- API 422 → per-field errors ---
  const createError = create.error;
  React.useEffect(() => {
    if (createError && isApiError(createError) && createError.status === 422) {
      const apiFieldErrors = createError.fieldErrors;
      setFieldErrors((prev) => ({ ...prev, ...apiFieldErrors }));
    }
  }, [createError]);

  // -------------------------------------------------------------- upload ----
  const handleFiles = async (incoming: File[]) => {
    for (const file of incoming) {
      const key = `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      setFiles((prev) => [...prev, { key, filename: file.name, sizeBytes: file.size, status: 'uploading' }]);
      try {
        const attachment = await staged.mutateAsync(file);
        setFiles((prev) => prev.map((entry) => (entry.key === key ? { ...entry, status: 'done', attachment } : entry)));
      } catch (error) {
        setFiles((prev) =>
          prev.map((entry) =>
            entry.key === key
              ? { ...entry, status: 'error', error: error instanceof Error ? error.message : 'Upload failed' }
              : entry,
          ),
        );
      }
    }
  };

  const removeFile = (key: string) => setFiles((prev) => prev.filter((entry) => entry.key !== key));

  // -------------------------------------------------------------- submit ----
  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);

    const commitTags = tagInput.trim() ? parseTagInput(tagInput, tags) : tags;
    const result = newTicketSchema.safeParse({
      title,
      description,
      categoryId,
      priority,
      departmentId: departmentId || undefined,
      tags: commitTags,
    });

    if (!result.success) {
      setFieldErrors(issuesToFieldErrors(result.error));
      titleRef.current?.focus();
      return;
    }

    setFieldErrors({});
    const attachmentIds = files.filter((entry) => entry.status === 'done' && entry.attachment).map((entry) => entry.attachment?.id ?? '');
    create.mutate(
      { ...result.data, departmentId: departmentId || undefined, tags: commitTags, attachmentIds },
      {
        onSuccess: (ticket) => {
          removeLocalStorage(DRAFT_STORAGE_KEY);
          router.push(`/app/tickets/${ticket.id}`);
        },
      },
    );
  };

  // ---------------------------------------------------- category keyboard ---
  const activeCategories = React.useMemo(
    () => (categories.data ?? []).filter((category) => category.isActive !== false),
    [categories.data],
  );

  const onCategoryKeyDown = (event: React.KeyboardEvent) => {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    if (!keys.includes(event.key) || activeCategories.length === 0) return;
    event.preventDefault();
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown';
    const currentIndex = activeCategories.findIndex((category) => category.id === categoryId);
    const base = currentIndex === -1 ? (forward ? -1 : 0) : currentIndex;
    const nextIndex = (base + (forward ? 1 : activeCategories.length - 1)) % activeCategories.length;
    const next = activeCategories[nextIndex];
    if (next) {
      setCategoryId(next.id);
      if (!departmentId && next.defaultDepartmentId) setDepartmentId(next.defaultDepartmentId);
      categoryRefs.current.get(next.id)?.focus();
    }
  };

  const commitTagInput = () => {
    if (!tagInput.trim()) return;
    setTags(parseTagInput(tagInput, tags));
    setTagInput('');
  };

  const checks = qualityChecks(title, description, files.some((entry) => entry.status !== 'error'));
  const passed = checks.filter((check) => check.passed).length;

  if (categories.isLoading) return <LoadingBlock rows={5} label="Loading the ticket form" />;
  if (categories.error) return <ErrorBlock error={categories.error} onRetry={() => void categories.refetch()} />;

  return (
    <div className="space-y-5">
      {draftOffer && (
        <Alert
          tone="info"
          title="We kept your unfinished ticket"
          action={
            <span className="flex gap-2">
              <Button variant="outline" size="xs" onClick={discardDraft}>
                <X aria-hidden />
                Discard
              </Button>
              <Button variant="primary" size="xs" onClick={restoreDraft}>
                Restore draft
              </Button>
            </span>
          }
        >
          You started a draft{draftOffer.title ? ` (“${draftOffer.title}”)` : ''} and did not submit it. Restore it to
          pick up where you left off.
        </Alert>
      )}

      <form onSubmit={onSubmit} noValidate className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-5">
          {/* -------------------------------------------------- category ---- */}
          <Card>
            <CardHeader
              title="What is this about?"
              description="Pick the closest category — it routes your ticket to the right team and sets the response target."
            />
            <CardBody>
              <fieldset aria-describedby="category-error" className="border-0 p-0 m-0">
                <legend className="cd-label">Category</legend>
                <div role="radiogroup" aria-label="Ticket category" onKeyDown={onCategoryKeyDown} className="mt-2 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {activeCategories.map((category) => {
                    const selected = category.id === categoryId;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        tabIndex={selected || (categoryId === '' && category === activeCategories[0]) ? 0 : -1}
                        ref={(node) => {
                          if (node) categoryRefs.current.set(category.id, node);
                          else categoryRefs.current.delete(category.id);
                        }}
                        onClick={() => {
                          setCategoryId(category.id);
                          if (!departmentId && category.defaultDepartmentId) setDepartmentId(category.defaultDepartmentId);
                          setFieldErrors((prev) => ({ ...prev, categoryId: '' }));
                        }}
                        className={cn(
                          'flex items-start gap-3 rounded-card border p-3.5 text-left transition-all',
                          selected
                            ? 'border-brand-500 bg-brand-50 shadow-sm ring-2 ring-brand-500/25'
                            : 'border-line bg-surface hover:border-brand-300 hover:bg-brand-50/40',
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            'flex size-9 shrink-0 items-center justify-center rounded-control text-base',
                            selected ? 'bg-brand-600 text-white' : 'bg-canvas text-brand-600 ring-1 ring-inset ring-line',
                          )}
                        >
                          {category.icon ? category.icon.slice(0, 2) : <TagIcon className="size-4" />}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-ink">{category.name}</span>
                          {category.description && (
                            <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-muted">{category.description}</span>
                          )}
                          <span className="mt-1 block text-2xs text-muted">
                            Target: {category.defaultSlaHours}h
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
              {(fieldErrors.categoryId || (submitted && !categoryId)) && (
                <p id="category-error" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-danger" role="alert">
                  <CircleAlert className="size-3.5" aria-hidden />
                  {fieldErrors.categoryId || 'Choose the category that fits best.'}
                </p>
              )}
            </CardBody>
          </Card>

          {/* ----------------------------------------------------- fields --- */}
          <Card>
            <CardHeader title="Describe the problem" description="Specific beats polite. The checklist on the right is what the desk needs to act today." />
            <CardBody className="space-y-4">
              <Field
                label="Title"
                required
                htmlFor="ticket-title"
                error={submitted ? fieldErrors.title || null : null}
                hint={
                  <span className="flex items-center justify-between gap-2">
                    <span>One line: module code, what happened, when.</span>
                    <span className="tabular-nums">{title.length}/{TITLE_MAX}</span>
                  </span>
                }
              >
                <Input
                  id="ticket-title"
                  ref={titleRef}
                  value={title}
                  maxLength={TITLE_MAX}
                  invalid={submitted && Boolean(fieldErrors.title)}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: '' }));
                  }}
                  placeholder="e.g. CS3204 final exam, May sitting: Question 3 references a removed syllabus topic"
                />
              </Field>

              <Field
                label="Description"
                required
                htmlFor="ticket-description"
                error={submitted ? fieldErrors.description || null : null}
                hint={
                  <span className="flex items-center justify-between gap-2">
                    <span>What you expected, what actually happened, who else is affected.</span>
                    <span className="tabular-nums">{description.length}/{DESCRIPTION_MAX}</span>
                  </span>
                }
              >
                <Textarea
                  id="ticket-description"
                  rows={9}
                  value={description}
                  maxLength={DESCRIPTION_MAX}
                  invalid={submitted && Boolean(fieldErrors.description)}
                  onChange={(event) => {
                    setDescription(event.target.value);
                    if (fieldErrors.description) setFieldErrors((prev) => ({ ...prev, description: '' }));
                  }}
                  placeholder={'Module: CS3204 Distributed Systems, Year 3 Semester 6.\nSitting: final exam, 14 May, morning paper.\nWhat happened: …\nWhat I expected: …\nWho is affected: …'}
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Priority"
                  required
                  htmlFor="ticket-priority"
                  error={submitted ? fieldErrors.priority || null : null}
                  hint={PRIORITY_HINTS[priority]}
                >
                  <Select
                    id="ticket-priority"
                    value={priority}
                    onChange={(event) => setPriority(event.target.value as TicketPriority)}
                  >
                    {PRIORITY_ORDER.map((value) => (
                      <option key={value} value={value}>
                        {PRIORITY_LABEL[value]}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field
                  label="Department"
                  htmlFor="ticket-department"
                  hint="Optional — the category usually routes it for you."
                  error={submitted ? fieldErrors.departmentId || null : null}
                >
                  <Select
                    id="ticket-department"
                    value={departmentId}
                    placeholder="Not sure"
                    onChange={(event) => setDepartmentId(event.target.value)}
                  >
                    {(departments.data ?? []).map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <Field
                label="Tags"
                htmlFor="ticket-tags"
                hint="Press Enter or comma to add. Lowercase, hyphenated, at most 8."
                error={submitted ? fieldErrors.tags || null : null}
              >
                <div className="space-y-2">
                  <Input
                    id="ticket-tags"
                    value={tagInput}
                    onChange={(event) => {
                      if (event.target.value.includes(',') || event.target.value.includes(';')) {
                        setTags(parseTagInput(event.target.value, tags));
                        setTagInput('');
                        return;
                      }
                      setTagInput(event.target.value);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        commitTagInput();
                      }
                      if (event.key === 'Backspace' && !tagInput && tags.length > 0) {
                        setTags((prev) => prev.slice(0, -1));
                      }
                    }}
                    onBlur={commitTagInput}
                    placeholder="e.g. may-exam, syllabus"
                    trailing={<Plus aria-hidden />}
                  />
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {tags.map((tag) => (
                        <Tag key={tag} onRemove={() => setTags((prev) => prev.filter((value) => value !== tag))}>
                          {tag}
                        </Tag>
                      ))}
                    </div>
                  )}
                </div>
              </Field>
            </CardBody>
          </Card>

          {/* ------------------------------------------------- attachments -- */}
          <Card>
            <CardHeader title="Evidence" description="A photograph or screenshot turns “please look into this” into something we can verify in minutes." />
            <CardBody className="space-y-3">
              <FileDropzone
                onFiles={(incoming) => void handleFiles(incoming)}
                label="Attach files"
                hint="Up to 10 MB each — screenshots, PDFs, photos of paperwork."
                uploading={staged.isPending}
                disabled={create.isPending}
              />
              {files.length > 0 && (
                <ul className="space-y-2" aria-label="Files to attach">
                  {files.map((entry) => (
                    <FileRow
                      key={entry.key}
                      filename={entry.filename}
                      sizeBytes={entry.sizeBytes}
                      uploading={entry.status === 'uploading'}
                      error={entry.status === 'error' ? entry.error : null}
                      onRemove={() => removeFile(entry.key)}
                    />
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted">
              Submitting raises the ticket with the service desk. You will be notified the moment someone replies.
            </p>
            <span className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => router.push('/app/tickets')} disabled={create.isPending}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={create.isPending}>
                Raise ticket
              </Button>
            </span>
          </div>
        </div>

        {/* ---------------------------------------------------- checklist --- */}
        <aside className="space-y-4 xl:sticky xl:top-20">
          <Card>
            <CardHeader
              title="Will this get answered today?"
              description={`${passed} of ${checks.length} signals the desk needs.`}
              icon={<Check />}
            />
            <CardBody>
              <ul className="space-y-2.5">
                {checks.map((check) => (
                  <li key={check.id} className="flex items-start gap-2.5 text-sm leading-snug">
                    <span
                      aria-hidden
                      className={cn(
                        'mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded-pill',
                        check.passed ? 'bg-success-soft text-accent-700' : 'bg-canvas text-muted-soft ring-1 ring-inset ring-line',
                      )}
                    >
                      {check.passed ? <Check className="size-3" /> : <X className="size-3" />}
                    </span>
                    <span className={cn(check.passed ? 'text-ink-soft' : 'text-muted')}>{check.label}</span>
                    <span className="sr-only">{check.passed ? ' — done' : ' — not yet'}</span>
                  </li>
                ))}
              </ul>
              {passed === checks.length && (
                <Badge tone="accent" size="sm" className="mt-4">
                  This ticket is ready to be resolved fast
                </Badge>
              )}
            </CardBody>
          </Card>
        </aside>
      </form>
    </div>
  );
}
