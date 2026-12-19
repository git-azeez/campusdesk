'use client';

/**
 * Create/edit form for knowledge-base articles (STAFF+).
 *
 * The slug preview is derived with the same `slugify` the server uses, and the
 * body has a live `PlainBody` preview so staff see exactly what a student will
 * see — headings, lists and all, with nothing injectable.
 */
import * as React from 'react';
import { Eye, PenLine } from 'lucide-react';
import { Button, Field, Input, Modal, SegmentedControl, Select, Switch, Textarea } from '@/components/ui';
import { PlainBody } from '@/components/portal/PlainBody';
import { useCategories, useCreateKbArticle, useUpdateKbArticle } from '@/lib/api/hooks';
import type { KnowledgeArticle } from '@/lib/api/types';
import { kbSlugPreview } from './logic';

export interface KbArticleFormProps {
  open: boolean;
  onClose: () => void;
  /** When set the form edits this article instead of creating one. */
  initial?: KnowledgeArticle | null;
  onSaved?: (message: string) => void;
}

interface FormState {
  title: string;
  excerpt: string;
  body: string;
  categoryId: string;
  isPublished: boolean;
}

function toFormState(article?: KnowledgeArticle | null): FormState {
  return {
    title: article?.title ?? '',
    excerpt: article?.excerpt ?? '',
    body: article?.body ?? '',
    categoryId: article?.category?.id ?? '',
    isPublished: article?.isPublished ?? true,
  };
}

export function KbArticleForm({ open, onClose, initial, onSaved }: KbArticleFormProps) {
  const [form, setForm] = React.useState<FormState>(() => toFormState(initial));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [tab, setTab] = React.useState<'write' | 'preview'>('write');

  const editing = Boolean(initial);
  const { data: categories = [] } = useCategories(open);
  const create = useCreateKbArticle();
  const update = useUpdateKbArticle();
  const busy = create.isPending || update.isPending;

  React.useEffect(() => {
    if (!open) return;
    setForm(toFormState(initial));
    setErrors({});
    setTab('write');
  }, [open, initial]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const slug = kbSlugPreview(form.title);

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (form.title.trim().length < 4) next.title = 'Give the article a title of at least 4 characters.';
    else if (!slug) next.title = 'The title needs at least one letter or number to build a web address from.';
    if (form.body.trim().length < 20) next.body = 'Write the answer — at least a couple of sentences.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = () => {
    if (!validate()) return;
    const payload = {
      title: form.title.trim(),
      body: form.body,
      excerpt: form.excerpt.trim() || null,
      categoryId: form.categoryId || null,
      isPublished: form.isPublished,
    };

    if (editing && initial) {
      update.mutate(
        { id: initial.id, patch: payload },
        {
          onSuccess: () => {
            onSaved?.('Article updated');
            onClose();
          },
        },
      );
      return;
    }

    create.mutate(
      payload,
      {
        onSuccess: () => {
          onSaved?.('Article saved');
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
      title={editing ? 'Edit article' : 'New article'}
      description={
        editing
          ? 'Students see changes as soon as you save — the web address stays the same.'
          : 'The test of an article is whether a student can act on it without contacting anyone. Put the short answer first.'
      }
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button size="sm" onClick={submit} loading={busy}>
            {editing ? 'Save changes' : form.isPublished ? 'Save and publish' : 'Save draft'}
          </Button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field
          label="Title"
          htmlFor="kb-title"
          required
          error={errors.title}
          hint={
            editing ? (
              <>Web address: <code className="font-mono text-2xs">/app/kb/{initial?.slug}</code> — fixed once created.</>
            ) : slug ? (
              <>Web address preview: <code className="font-mono text-2xs">/app/kb/{slug}</code></>
            ) : (
              'The web address is derived from the title.'
            )
          }
        >
          <Input
            id="kb-title"
            value={form.title}
            invalid={Boolean(errors.title)}
            placeholder="Requesting a remark or a reassessment"
            maxLength={160}
            onChange={(event) => set('title', event.target.value)}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" htmlFor="kb-category" hint="Categories group related articles and power the filter on the board.">
            <Select
              id="kb-category"
              value={form.categoryId}
              placeholder="No category"
              onChange={(event) => set('categoryId', event.target.value)}
            >
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </Field>

          <div className="flex items-end pb-1">
            <div className="flex items-center gap-3">
              <Switch
                checked={form.isPublished}
                onChange={(next) => set('isPublished', next)}
                label="Published — visible to students"
              />
              <p className="text-sm text-ink-soft">
                Published
                <span className="mt-0.5 block text-xs text-muted">
                  Off keeps the article as a draft only the desk can see.
                </span>
              </p>
            </div>
          </div>
        </div>

        <Field label="Excerpt" htmlFor="kb-excerpt" hint="One or two sentences shown on the card. Leave empty to derive it from the body.">
          <Textarea
            id="kb-excerpt"
            rows={2}
            value={form.excerpt}
            maxLength={280}
            placeholder="How to ask for a remark, what it costs and how long the Board takes."
            onChange={(event) => set('excerpt', event.target.value)}
          />
        </Field>

        <div>
          <div className="flex items-center justify-between gap-3">
            <span className="cd-label mb-0" id="kb-body-label">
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
              id="kb-body"
              rows={14}
              value={form.body}
              aria-labelledby="kb-body-label"
              aria-invalid={Boolean(errors.body) || undefined}
              placeholder={'## Short answer\n…\n\n## How to apply\n1. …\n2. …\n\n## Still stuck\nRaise a ticket under …'}
              onChange={(event) => set('body', event.target.value)}
            />
          ) : (
            <div className="min-h-[18rem] rounded-control border border-line bg-canvas/50 px-4 py-3" aria-labelledby="kb-body-label">
              <p className="mb-2 text-sm font-semibold text-ink">{form.title.trim() || 'Untitled article'}</p>
              <PlainBody body={form.body} size="sm" />
            </div>
          )}
          {errors.body ? (
            <p className="mt-1.5 text-xs font-medium text-danger" role="alert">
              {errors.body}
            </p>
          ) : (
            <p className="cd-hint">
              Plain text with <code className="font-mono text-2xs">##</code> headings and{' '}
              <code className="font-mono text-2xs">-</code> or <code className="font-mono text-2xs">1.</code> lists. HTML
              is never rendered — a pasted <code className="font-mono text-2xs">&lt;script&gt;</code> shows as text.
            </p>
          )}
        </div>
      </form>
    </Modal>
  );
}
