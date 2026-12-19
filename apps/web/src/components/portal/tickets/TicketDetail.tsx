'use client';

/**
 * The ticket conversation + controls, shared verbatim by the queue drawer and
 * the deep-linkable `/app/tickets/:id` page.
 *
 * Role rules (CONTRACT §1, gated on `isDeskRole`):
 *  - students never see internal notes, the assignee/priority/category controls
 *    or the delete action on live tickets
 *  - staff get status (state-machine-legal transitions only, via
 *    `lib/portal/ticketFlow`), priority, assignee, category and delete
 *  - the ticket author gets the rating widget once RESOLVED/CLOSED
 */
import * as React from 'react';
import { Lock, MessageSquare, Pin, Trash2 } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  IconButton,
  PriorityBadge,
  Select,
  StatusBadge,
  Tag,
} from '@/components/ui';
import { ActivityTimeline } from '@/components/portal/ActivityTimeline';
import { AttachmentList } from '@/components/portal/AttachmentList';
import { PlainBody } from '@/components/portal/PlainBody';
import { RatingWidget, StarRating } from '@/components/portal/RatingWidget';
import { ReplyComposer } from '@/components/portal/ReplyComposer';
import { LoadingBlock } from '@/components/portal/State';
import { cn } from '@/lib/cn';
import { useSession } from '@/lib/auth/session';
import { isDeskRole } from '@/lib/portal/nav';
import { acknowledgeStatus, blockedReason, nextStatuses } from '@/lib/portal/ticketFlow';
import {
  useAddComment,
  useAssignableUsers,
  useCategories,
  useDeleteComment,
  useDeleteTicket,
  useRateTicket,
  useUpdateTicket,
  useUploadAttachment,
} from '@/lib/api/hooks';
import {
  PRIORITY_LABEL,
  PRIORITY_ORDER,
  STATUS_LABEL,
  dueLabel,
  formatDate,
  fullName,
  timeAgo,
} from '@/lib/format';
import type { Ticket, TicketComment, TicketPriority, TicketStatus } from '@/lib/api/types';

export interface TicketDetailProps {
  ticket: Ticket;
  /** Offer the rating widget (full-page view only). */
  showRating?: boolean;
  /** Called after a successful delete so the host can close/redirect. */
  onDeleted?: () => void;
  className?: string;
}

export function TicketDetail({ ticket, showRating = false, onDeleted, className }: TicketDetailProps) {
  const { user } = useSession();
  const desk = isDeskRole(user?.role);

  const update = useUpdateTicket();
  const addComment = useAddComment(ticket.id, user ?? undefined);
  const deleteComment = useDeleteComment(ticket.id);
  const upload = useUploadAttachment(ticket.id);
  const rate = useRateTicket(ticket.id);
  const remove = useDeleteTicket();

  const categories = useCategories(desk);
  const assignable = useAssignableUsers(desk);

  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const focusRef = React.useRef<HTMLDivElement>(null);

  // Move focus into the panel when it appears (drawer open / page load).
  React.useEffect(() => {
    focusRef.current?.focus();
  }, [ticket.id]);

  const isAuthor = Boolean(user && ticket.createdBy && user.id === ticket.createdBy.id);
  const canRate = showRating && isAuthor && (ticket.status === 'RESOLVED' || ticket.status === 'CLOSED');
  const canDelete = desk || (isAuthor && ticket.status === 'OPEN');
  const canReply = ticket.status !== 'CLOSED';
  const transitions = nextStatuses(ticket, user);
  const blockReason = transitions.length === 0 ? blockedReason(ticket, user) : null;

  const visibleComments = React.useMemo(() => {
    const comments = [...(ticket.comments ?? [])].filter((comment) => !comment.deletedAt);
    // Defence in depth: the API filters internal notes for students, but a
    // student must never render one even if a payload leaks it.
    if (!desk) return comments.filter((comment) => !comment.isInternal);
    return comments.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [ticket.comments, desk]);

  const patchTicket = (patch: Parameters<typeof update.mutate>[0]['patch'], message: string) => {
    update.mutate({ id: ticket.id, patch, successMessage: message });
  };

  const onStatusChange = (status: TicketStatus) => {
    if (status === ticket.status) return;
    patchTicket({ status }, `Status set to ${STATUS_LABEL[status]}`);
  };

  const onAssignChange = (assignedToId: string) => {
    const next = assignedToId || null;
    if (next === (ticket.assignedTo?.id ?? null)) return;
    // Assigning an OPEN ticket is how the desk acknowledges it (CONTRACT §4).
    const ack = next ? acknowledgeStatus(ticket) : null;
    patchTicket(
      { assignedToId: next, ...(ack ? { status: ack } : {}) },
      next ? 'Ticket assigned' : 'Ticket returned to the unassigned queue',
    );
  };

  const due = dueLabel(ticket.dueAt);

  return (
    <div ref={focusRef} tabIndex={-1} className={cn('space-y-6 focus:outline-none', className)}>
      {/* Live region: optimistic status/priority changes are otherwise silent to AT. */}
      <p className="sr-only" role="status" aria-live="polite">
        {`Status ${STATUS_LABEL[ticket.status]}, priority ${PRIORITY_LABEL[ticket.priority]}`}
      </p>

      {/* ------------------------------------------------------------ meta --- */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-card border border-line bg-surface p-4 text-sm shadow-sm sm:grid-cols-3">
        <MetaItem term="Status">
          <StatusBadge status={ticket.status} />
        </MetaItem>
        <MetaItem term="Priority">
          <PriorityBadge priority={ticket.priority} />
        </MetaItem>
        <MetaItem term="SLA">
          <span className={cn('text-xs font-medium tabular-nums', ticket.slaBreached || due.overdue ? 'text-danger' : 'text-muted')}>
            {due.text}
            {ticket.dueAt ? ` · ${formatDate(ticket.dueAt)}` : ''}
          </span>
        </MetaItem>
        <MetaItem term="Category">{ticket.category?.name ?? '—'}</MetaItem>
        <MetaItem term="Department">{ticket.department?.name ?? '—'}</MetaItem>
        <MetaItem term="Raised">
          <span className="flex items-center gap-2">
            <Avatar firstName={ticket.createdBy?.firstName} lastName={ticket.createdBy?.lastName} src={ticket.createdBy?.avatarUrl} size="xs" />
            <span className="min-w-0">
              <span className="block truncate text-xs font-medium text-ink">{fullName(ticket.createdBy)}</span>
              <time className="block text-2xs text-muted" dateTime={ticket.createdAt}>
                {timeAgo(ticket.createdAt)}
              </time>
            </span>
          </span>
        </MetaItem>
        <MetaItem term="Assignee">
          {ticket.assignedTo ? (
            <span className="flex items-center gap-2">
              <Avatar firstName={ticket.assignedTo.firstName} lastName={ticket.assignedTo.lastName} src={ticket.assignedTo.avatarUrl} size="xs" />
              <span className="truncate text-xs font-medium text-ink">{fullName(ticket.assignedTo)}</span>
            </span>
          ) : (
            <span className="text-xs text-muted">Unassigned</span>
          )}
        </MetaItem>
        {ticket.rating ? (
          <MetaItem term="Rating">
            <StarRating value={ticket.rating} size="xs" />
          </MetaItem>
        ) : null}
        {ticket.tags?.length ? (
          <MetaItem term="Tags" className="col-span-2 sm:col-span-3">
            <span className="flex flex-wrap gap-1.5">
              {ticket.tags.map((tag) => (
                <Tag key={tag}>{tag}</Tag>
              ))}
            </span>
          </MetaItem>
        ) : null}
      </dl>

      {/* ----------------------------------------------------- description --- */}
      <section aria-labelledby="ticket-description-heading" className="rounded-card border border-line bg-surface p-4 shadow-sm sm:p-5">
        <h3 id="ticket-description-heading" className="text-sm font-semibold text-ink">
          What was reported
        </h3>
        <div className="mt-3 border-t border-line pt-3">
          <PlainBody body={ticket.description} />
        </div>
      </section>

      {/* -------------------------------------------------------- controls --- */}
      {desk ? (
        <section aria-labelledby="ticket-triage-heading" className="rounded-card border border-brand-100 bg-brand-50/40 p-4">
          <h3 id="ticket-triage-heading" className="flex items-center gap-2 text-sm font-semibold text-brand-900">
            <Pin className="size-4 text-brand-500" aria-hidden />
            Triage
          </h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block">
              <span className="cd-label">Status</span>
              <Select
                value={ticket.status}
                disabled={update.isPending}
                onChange={(event) => onStatusChange(event.target.value as TicketStatus)}
              >
                <option value={ticket.status}>{STATUS_LABEL[ticket.status]}</option>
                {transitions
                  .filter((status) => status !== ticket.status)
                  .map((status) => (
                    <option key={status} value={status}>
                      {STATUS_LABEL[status]}
                    </option>
                  ))}
              </Select>
            </label>
            <label className="block">
              <span className="cd-label">Priority</span>
              <Select
                value={ticket.priority}
                disabled={update.isPending}
                onChange={(event) => patchTicket({ priority: event.target.value as TicketPriority }, 'Priority updated')}
              >
                {PRIORITY_ORDER.map((priority) => (
                  <option key={priority} value={priority}>
                    {PRIORITY_LABEL[priority]}
                  </option>
                ))}
              </Select>
            </label>
            <label className="block">
              <span className="cd-label">Assignee</span>
              {assignable.isLoading ? (
                <LoadingBlock rows={1} label="Loading assignees" className="pt-2" />
              ) : (
                <Select
                  value={ticket.assignedTo?.id ?? ''}
                  disabled={update.isPending}
                  onChange={(event) => onAssignChange(event.target.value)}
                  placeholder="Unassigned"
                >
                  {(assignable.data?.data ?? []).map((member) => (
                    <option key={member.id} value={member.id}>
                      {fullName(member)}
                    </option>
                  ))}
                </Select>
              )}
            </label>
            <label className="block">
              <span className="cd-label">Category</span>
              <Select
                value={ticket.category?.id ?? ''}
                disabled={update.isPending || categories.isLoading}
                onChange={(event) => patchTicket({ categoryId: event.target.value }, 'Category updated')}
              >
                {(categories.data ?? []).map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          {blockReason && <p className="mt-3 text-xs text-muted">{blockReason}</p>}
        </section>
      ) : (
        transitions.length > 0 && (
          <section aria-label="Your actions" className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface p-4 shadow-sm">
            <p className="mr-auto text-sm text-muted">Not happy with the outcome? You can act on this ticket:</p>
            {transitions.map((status) => (
              <Button
                key={status}
                variant={status === 'OPEN' ? 'primary' : 'outline'}
                size="sm"
                disabled={update.isPending}
                onClick={() => onStatusChange(status)}
              >
                {status === 'OPEN' ? 'Reopen ticket' : `Mark as ${STATUS_LABEL[status].toLowerCase()}`}
              </Button>
            ))}
          </section>
        )
      )}

      {/* ---------------------------------------------------------- thread --- */}
      <section aria-labelledby="ticket-thread-heading">
        <h3 id="ticket-thread-heading" className="flex items-center gap-2 text-sm font-semibold text-ink">
          <MessageSquare className="size-4 text-brand-500" aria-hidden />
          Conversation
          <span className="rounded-pill bg-canvas px-2 py-px text-2xs font-semibold text-muted tabular-nums">
            {visibleComments.length}
          </span>
        </h3>

        <div className="mt-3 space-y-3">
          {visibleComments.length === 0 ? (
            <p className="rounded-card border border-dashed border-line bg-surface/60 px-4 py-6 text-center text-sm text-muted">
              No replies yet. {desk ? 'Be the first to answer — a date is better than silence.' : 'The desk will reply here, and you will be notified.'}
            </p>
          ) : (
            visibleComments.map((comment) => (
              <CommentCard
                key={comment.id}
                comment={comment}
                isDeskViewer={desk}
                canDelete={Boolean(user) && (desk || comment.author.id === user?.id) && !comment.id.startsWith('pending-')}
                deleting={deleteComment.isPending}
                onDelete={() => deleteComment.mutate(comment.id)}
              />
            ))
          )}
        </div>

        <div className="mt-4">
          <ReplyComposer
            onSubmit={(body, isInternal) => addComment.mutate({ body, isInternal })}
            submitting={addComment.isPending}
            canAddInternalNote={desk}
            disabled={!canReply}
            label={canReply ? 'Your reply' : 'This ticket is closed'}
            placeholder={
              desk
                ? 'Answer with the next step and a date — or add an internal note for your team.'
                : 'Add more detail, answer a question from the desk, or chase politely.'
            }
          />
          {!canReply && <p className="mt-2 text-xs text-muted">Closed tickets are terminal — raise a new ticket and reference {ticket.ref}.</p>}
        </div>
      </section>

      {/* ----------------------------------------------------- attachments --- */}
      <section aria-labelledby="ticket-attachments-heading">
        <h3 id="ticket-attachments-heading" className="text-sm font-semibold text-ink">
          Attachments
        </h3>
        <div className="mt-3">
          <AttachmentList
            attachments={ticket.attachments}
            canUpload={canReply}
            uploading={upload.isPending}
            onUpload={(file) => upload.mutate(file)}
          />
        </div>
      </section>

      {/* --------------------------------------------------------- rating ---- */}
      {canRate && (
        <section aria-labelledby="ticket-rating-heading">
          <h3 id="ticket-rating-heading" className="text-sm font-semibold text-ink">
            How did we do?
          </h3>
          <p className="mt-1 text-xs text-muted">Your rating feeds the satisfaction score on the desk dashboard.</p>
          <div className="mt-3">
            <RatingWidget
              existingRating={ticket.rating}
              existingComment={ticket.ratingComment}
              submitting={rate.isPending}
              onSubmit={(rating, comment) => rate.mutate({ rating, comment })}
            />
          </div>
        </section>
      )}

      {/* ------------------------------------------------------- timeline ---- */}
      <section aria-labelledby="ticket-activity-heading">
        <h3 id="ticket-activity-heading" className="text-sm font-semibold text-ink">
          Activity
        </h3>
        <div className="mt-3 rounded-card border border-line bg-surface p-4 shadow-sm">
          <ActivityTimeline events={ticket.events} />
        </div>
      </section>

      {/* --------------------------------------------------------- delete ---- */}
      {canDelete && (
        <div className="flex justify-end border-t border-line pt-4">
          <Button variant="dangerOutline" size="sm" onClick={() => setConfirmDelete(true)}>
            <Trash2 aria-hidden />
            Delete ticket
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => {
          remove.mutate(ticket.id, {
            onSuccess: () => {
              setConfirmDelete(false);
              onDeleted?.();
            },
          });
        }}
        loading={remove.isPending}
        title={`Delete ${ticket.ref}?`}
        confirmLabel="Delete ticket"
        message={
          <>
            The ticket is soft-deleted, so nothing is lost — an <strong>Undo</strong> toast restores it exactly as it was
            for eight seconds after deletion.
          </>
        }
      />
    </div>
  );
}

function MetaItem({ term, children, className }: { term: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-2xs font-semibold uppercase tracking-[0.1em] text-muted">{term}</dt>
      <dd className="mt-1 min-w-0 text-ink-soft">{children}</dd>
    </div>
  );
}

function CommentCard({
  comment,
  isDeskViewer,
  canDelete,
  deleting,
  onDelete,
}: {
  comment: TicketComment;
  isDeskViewer: boolean;
  canDelete: boolean;
  deleting?: boolean;
  onDelete: () => void;
}) {
  const internal = comment.isInternal && isDeskViewer;
  const staff = !internal && comment.author.role !== 'STUDENT';
  const pending = comment.id.startsWith('pending-');

  return (
    <article
      className={cn(
        'rounded-card border p-3.5 shadow-sm sm:p-4',
        internal
          ? 'border-warn/40 bg-warn-soft/50'
          : staff
            ? 'border-brand-200 bg-brand-50/60'
            : 'border-line bg-surface',
      )}
      aria-label={internal ? 'Internal note' : staff ? 'Staff reply' : 'Student message'}
    >
      <header className="flex items-start gap-2.5">
        <Avatar firstName={comment.author.firstName} lastName={comment.author.lastName} src={comment.author.avatarUrl} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <span className="font-semibold text-ink">{fullName(comment.author)}</span>
            {internal ? (
              <Badge tone="warn" size="sm">
                <Lock aria-hidden />
                Internal note
              </Badge>
            ) : staff ? (
              <Badge tone="brand" size="sm">
                Service desk
              </Badge>
            ) : (
              <Badge tone="neutral" size="sm">
                Student
              </Badge>
            )}
            <time className="text-2xs text-muted" dateTime={comment.createdAt}>
              {pending ? 'sending…' : timeAgo(comment.createdAt)}
            </time>
          </p>
          <div className="mt-2">
            <PlainBody body={comment.body} size="sm" />
          </div>
        </div>
        {canDelete && (
          <IconButton label="Delete this comment (undo offered)" size="iconSm" variant="ghost" disabled={deleting} onClick={onDelete}>
            <Trash2 />
          </IconButton>
        )}
      </header>
    </article>
  );
}
