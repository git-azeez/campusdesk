'use client';

/**
 * Compose-and-edit form for announcements (STAFF+).
 *
 * One modal for both create and edit: title, body (plain text with `##`
 * headings and `-` lists, previewed live through `PlainBody`), audience
 * ALL vs DEPARTMENT with department targeting, pin toggle and expiry date.
 * Creating offers "Save draft" and "Publish now"; editing saves changes.
 */
import * as React from 'react';
import { Eye, PenLine, Send } from 'lucide-react';
import { Button, Field, Input, Modal, SegmentedControl, Select, Switch, Textarea } from '@/components/ui';
import { PlainBody } from '@/components/portal/PlainBody';
import { useCreateAnnouncement, useDepartments, useUpdateAnnouncement } from '@/lib/api/hooks';
import type { Announcement, Audience } from '@/lib/api/types';

export interface AnnouncementComposerProps {
  open: boolean;
  onClose: () => void;
  /** When set the composer edits this announcement instead of creating one. */
  initial?: Announcement | null;
  /** Announced to assistive tech when a save succeeds. */
  onSaved?: (message: string) => void;
}

interface FormState {
  title: string;
  body: string;
  audience: Audience;
  departmentId: string;
  isPinned: boolean;
  /** `yyyy-mm-dd` for the date input. */
  expiresOn: string;
}

function toFormState(announcement?: Announcement | null): FormState {
  return {
    title: announcement?.title ?? '',
    body: announcement?.body ?? '',
    audience: announcement?.audience ?? 'ALL',
    departmentId: announcement?.departmentId ?? '',
    isPinned: announcement?.isPinned ?? false,
    expiresOn: announcement?.expiresAt ? announcement.expiresAt.slice(0, 10) : '',
  };
}

function toExpiryIso(expiresOn: string): string | null {
  if (!expiresOn) return null;
  const time = new Date(`${expiresOn}T23:59:59`).getTime();
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

export function AnnouncementComposer({ open, onClose, initial, onSaved }: AnnouncementComposerProps) {
  const [form, setForm] = React.useState<FormState>(() => toFormState(initial));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [tab, setTab] = React.useState<'write' | 'preview'>('write');

  const editing = Boolean(initial);
  const { data: departments = [] } = useDepartments(open);
  const create = useCreateAnnouncement();
  const update = useUpdateAnnouncement();
  const busy = create.isPending || update.isPending;

  // Re-seed whenever the modal opens with a different target.
  React.useEffect(() => {
    if (!open) return;
    setForm(toFormState(initial));
    setErrors({});
    setTab('write');
  }, [open, initial]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (form.title.trim().length < 4) next.title = 'Give the announcement a title of at least 4 characters.';
    if (form.body.trim().length < 10) next.body = 'Write the announcement body — at least a sentence.';
    if (form.audience === 'DEPARTMENT' && !form.departmentId) {
      next.departmentId = 'Choose which department this announcement is for.';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = (status: 'DRAFT' | 'PUBLISHED') => {
    if (!validate()) return;
    const payload = {
      title: form.title.trim(),
      body: form.body,
      audience: form.audience,
      departmentId: form.audience === 'DEPARTMENT' ? form.departmentId : null,
      isPinned: form.isPinned,
      expiresAt: toExpiryIso(form.expiresOn),
    };

    if (editing && initial) {
      update.mutate(
        { id: initial.id, patch: payload },
        {
          onSuccess: () => {
            onSaved?.('Announcement updated');
            onClose();
          },
        },
      );
      return;
    }

    create.mutate(
      { ...payload, status },
      {
        onSuccess: (created) => {
          onSaved?.(created.status === 'PUBLISHED' ? 'Announcement published' : 'Draft saved');
          onClose();
        },
      },
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editing ? 'Edit announcement' : 'New announcement'}
      description={
        editing
          ? 'Changes are saved immediately; students see them once the announcement is published.'
          : 'Write it the way you would want it quoted back to a student in three weeks: date, who is affected, what to do, where to get help.'
      }
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          {editing ? (
            <Button size="sm" onClick={() => submit(initial?.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT')} loading={busy}>
              Save changes
            </Button>
          ) : (
            <>
              <Button variant="outline" size="sm" onClick={() => submit('DRAFT')} loading={create.isPending} disabled={busy}>
                <PenLine aria-hidden />
                Save draft
              </Button>
              <Button variant="accent" size="sm" onClick={() => submit('PUBLISHED')} loading={create.isPending} disabled={busy}>
                <Send aria-hidden />
                Publish now
              </Button>
            </>
          )}
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit(editing ? (initial?.status === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT') : 'DRAFT');
        }}
      >
        <Field label="Title" htmlFor="announcement-title" required error={errors.title} hint="Put the date and the action in the title — students skim.">
          <Input
            id="announcement-title"
            value={form.title}
            invalid={Boolean(errors.title)}
            placeholder="Autumn results release: 12 September, 10:00"
            maxLength={160}
            onChange={(event) => set('title', event.target.value)}
          />
        </Field>

        <div>
          <div className="flex items-center justify-between gap-3">
            <span className="cd-label mb-0" id="announcement-body-label">
              Body <span className="ml-0.5 text-danger" aria-hidden>*</span>
            </span>
            <SegmentedControl
              options={[
                { value: 'write', label: <span className="inline-flex items-center gap-1.5"><PenLine className="size-3.5" aria-hidden />Write</span> },
                { value: 'preview', label: <span className="inline-flex items-center gap-1.5"><Eye className="size-3.5" aria-hidden />Preview</span> },
              ]}
              value={tab}
              onChange={setTab}
              className="mb-1.5"
            />
          </div>
          {tab === 'write' ? (
            <Textarea
              id="announcement-body"
              rows={10}
              value={form.body}
              aria-labelledby="announcement-body-label"
              aria-invalid={Boolean(errors.body) || undefined}
              placeholder={'## What is happening\n…\n\n## What you need to do\n- …\n\n## Where to get help\nRaise a ticket under …'}
              onChange={(event) => set('body', event.target.value)}
            />
          ) : (
            <div
              className="min-h-[14rem] rounded-control border border-line bg-canvas/50 px-4 py-3"
              aria-labelledby="announcement-body-label"
            >
              <p className="mb-2 text-xs font-semibold text-ink">{form.title.trim() || 'Untitled announcement'}</p>
              <PlainBody body={form.body} size="sm" />
            </div>
          )}
          {errors.body ? (
            <p className="mt-1.5 text-xs font-medium text-danger" role="alert">
              {errors.body}
            </p>
          ) : (
            <p className="cd-hint">
              Plain text only. Start sections with <code className="font-mono text-2xs">##</code> and list steps with{' '}
              <code className="font-mono text-2xs">-</code>. HTML is never rendered, so nothing can be injected.
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Audience" htmlFor="announcement-audience">
            <Select
              id="announcement-audience"
              value={form.audience}
              onChange={(event) => set('audience', event.target.value as Audience)}
            >
              <option value="ALL">Everyone at the institution</option>
              <option value="DEPARTMENT">One department only</option>
            </Select>
          </Field>

          <Field
            label="Department"
            htmlFor="announcement-department"
            error={errors.departmentId}
            hint={form.audience === 'ALL' ? 'Not used while the audience is Everyone.' : undefined}
          >
            <Select
              id="announcement-department"
              value={form.departmentId}
              disabled={form.audience === 'ALL'}
              invalid={Boolean(errors.departmentId)}
              placeholder="Choose a department"
              onChange={(event) => set('departmentId', event.target.value)}
            >
              {departments.map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name} ({department.code})
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Expires on" htmlFor="announcement-expires" hint="The announcement stops showing to students at the end of this day. Leave empty for no expiry.">
            <Input id="announcement-expires" type="date" value={form.expiresOn} onChange={(event) => set('expiresOn', event.target.value)} />
          </Field>

          <div className="flex items-end pb-1">
            <div className="flex items-center gap-3">
              <Switch
                checked={form.isPinned}
                onChange={(next) => set('isPinned', next)}
                label="Pin to the top of the board"
              />
              <p className="text-sm text-ink-soft">
                Pinned
                <span className="mt-0.5 block text-xs text-muted">
                  Pinned announcements appear first for students. Give them an expiry date so the board stays honest.
                </span>
              </p>
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}
