'use client';

/**
 * React Query hooks — one per resource action (CONTRACT §3).
 *
 * Conventions used everywhere:
 *  - lists keep the previous page on screen while the next one loads
 *    (`placeholderData: keepPreviousData`) so pagination never blanks out
 *  - mutations are optimistic, snapshot + rollback on failure, `toastError`
 *  - every destructive mutation is followed by `toastUndo` wired to the
 *    matching `/restore` endpoint
 */
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { toastError, toastSuccess, toastUndo } from '@/components/ui';
import { qk } from './keys';
import * as api from './resources';
import type {
  Announcement,
  Attachment,
  Category,
  Department,
  Institution,
  KnowledgeArticle,
  Notification,
  Paginated,
  Ticket,
  TicketComment,
  TicketMetrics,
  TicketStatus,
  User,
} from './types';

type QueryOptions<T> = Omit<UseQueryOptions<T, Error, T, QueryKey>, 'queryKey' | 'queryFn'>;

function useApiQuery<T>(key: QueryKey, fn: () => Promise<T>, options: QueryOptions<T> = {}) {
  return useQuery<T, Error, T, QueryKey>({ queryKey: key, queryFn: fn, ...options });
}

// --------------------------------------------------------- optimistic utils --

interface CacheEntry {
  key: QueryKey;
  value: unknown;
}

/** Mutation context for anything that snapshots list caches before writing. */
interface EntriesContext {
  entries: CacheEntry[];
}

/** Prunes an id out of every `{data,meta}` list cache under the given scopes. */
function pruneFromLists(queryClient: ReturnType<typeof useQueryClient>, scopes: readonly QueryKey[], id: string) {
  for (const scope of scopes) {
    queryClient.setQueriesData<Paginated<{ id: string }> | undefined>({ queryKey: scope }, (old) => {
      if (!old?.data) return old;
      if (!old.data.some((row) => row.id === id)) return old;
      return {
        ...old,
        data: old.data.filter((row) => row.id !== id),
        meta: { ...old.meta, total: Math.max(0, old.meta.total - 1) },
      };
    });
    // Single-resource caches: drop them so a stale detail view cannot reappear.
    queryClient.removeQueries({ queryKey: [...scope, 'detail', id], exact: false });
  }
}

function snapshot(queryClient: ReturnType<typeof useQueryClient>, scopes: readonly QueryKey[]): CacheEntry[] {
  const entries: CacheEntry[] = [];
  for (const scope of scopes) {
    for (const [key, value] of queryClient.getQueriesData({ queryKey: scope })) {
      entries.push({ key, value });
    }
  }
  return entries;
}

function rollback(queryClient: ReturnType<typeof useQueryClient>, entries: CacheEntry[]) {
  for (const entry of entries) queryClient.setQueryData(entry.key, entry.value);
}

interface SoftDeleteOptions {
  remove: (id: string) => Promise<unknown>;
  restore: (id: string) => Promise<unknown>;
  /** Cache scopes to prune optimistically, e.g. `[qk.ticketsAll()]`. */
  scopes: readonly QueryKey[];
  /** Scopes to invalidate after success/undo (defaults to `scopes`). */
  invalidate?: readonly QueryKey[];
  message?: string;
  description?: string;
}

/**
 * Soft delete + undo. Optimistically removes the row, and on success offers
 * `toastUndo` wired to the restore endpoint so a mistake costs one click.
 */
export function useSoftDelete({ remove, restore, scopes, invalidate, message, description }: SoftDeleteOptions) {
  const queryClient = useQueryClient();
  const targets = invalidate ?? scopes;

  return useMutation<void, Error, string, EntriesContext>({
    mutationFn: (id) => remove(id).then(() => undefined),
    onMutate: async (id) => {
      await Promise.all(targets.map((key) => queryClient.cancelQueries({ queryKey: key })));
      const entries = snapshot(queryClient, scopes);
      pruneFromLists(queryClient, scopes, id);
      return { entries };
    },
    onError: (error, _id, context) => {
      if (context) rollback(queryClient, context.entries);
      toastError('That did not work', error instanceof Error ? error.message : undefined);
    },
    onSuccess: (_data, id) => {
      void Promise.all(targets.map((key) => queryClient.invalidateQueries({ queryKey: key })));
      toastUndo(message ?? 'Deleted', async () => {
        await restore(id);
        await Promise.all(targets.map((key) => queryClient.invalidateQueries({ queryKey: key })));
        toastSuccess('Restored', 'The record is back where it was.');
      }, description ?? 'Changed your mind? Undo within 8 seconds.');
    },
  });
}

export function useRestore() {
  const queryClient = useQueryClient();
  return useMutation<unknown, Error, { restore: (id: string) => Promise<unknown>; scopes: readonly QueryKey[]; id: string }>({
    mutationFn: ({ restore, id }) => restore(id),
    onSuccess: (_d, vars) => {
      void Promise.all(vars.scopes.map((key) => queryClient.invalidateQueries({ queryKey: key })));
      toastSuccess('Restored');
    },
    onError: (error) => toastError('Could not restore that', error instanceof Error ? error.message : undefined),
  });
}

/** Optimistic PATCH against a `{data,meta}` list cache plus the detail cache. */
function patchInCaches<T extends { id: string }>(
  queryClient: ReturnType<typeof useQueryClient>,
  scopes: readonly QueryKey[],
  detailKey: QueryKey | null,
  id: string,
  patch: Partial<T>,
) {
  const apply = (row: T) => ({ ...row, ...patch });
  for (const scope of scopes) {
    queryClient.setQueriesData<Paginated<T> | undefined>({ queryKey: scope }, (old) => {
      if (!old?.data) return old;
      return { ...old, data: old.data.map((row) => (row.id === id ? apply(row) : row)) };
    });
  }
  if (detailKey) queryClient.setQueryData<T | undefined>(detailKey, (old) => (old ? apply(old) : old));
}

// ------------------------------------------------------------------- auth ---

export function useMe(enabled = true) {
  return useApiQuery<User>(qk.me(), () => api.fetchMe(), { enabled, staleTime: 5 * 60_000, retry: false });
}

export function useUpdateMe() {
  const queryClient = useQueryClient();
  return useMutation<User, Error, api.UpdateMeInput>({
    mutationFn: (input) => api.updateMe(input),
    onSuccess: (user) => {
      queryClient.setQueryData(qk.me(), user);
      toastSuccess('Profile updated');
    },
    onError: (error) => toastError('Could not save your profile', error instanceof Error ? error.message : undefined),
  });
}

export function useChangePassword() {
  return useMutation<void, Error, { currentPassword: string; newPassword: string }>({
    mutationFn: ({ currentPassword, newPassword }) => api.changePassword(currentPassword, newPassword),
    onSuccess: () => toastSuccess('Password changed', 'Use your new password next time you sign in.'),
    onError: (error) => toastError('Could not change your password', error instanceof Error ? error.message : undefined),
  });
}

// ---------------------------------------------------------------- tickets ---

export function useTickets(params: api.TicketListParams = {}, options: QueryOptions<Paginated<Ticket>> = {}) {
  return useApiQuery<Paginated<Ticket>>(qk.tickets(params), () => api.listTickets(params), {
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useTicket(id: string | null | undefined, options: QueryOptions<Ticket> = {}) {
  return useApiQuery<Ticket>(qk.ticket(id ?? ''), () => api.getTicket(id as string), {
    enabled: Boolean(id),
    ...options,
  });
}

/**
 * CONTRACT §3 has no `GET /tickets/:id/comments` — the thread ships with the
 * ticket (last 20). This keeps the hook shape the UI wants while staying honest
 * to the contract.
 */
export function useTicketComments(ticketId: string | null | undefined) {
  return useApiQuery<TicketComment[]>(
    qk.ticketComments(ticketId ?? ''),
    async () => {
      const ticket = await api.getTicket(ticketId as string);
      return (ticket.comments ?? []).filter((c) => !c.deletedAt);
    },
    { enabled: Boolean(ticketId) },
  );
}

/** Same reasoning as comments: attachments ship inside the ticket payload. */
export function useAttachments(ticketId: string | null | undefined) {
  return useApiQuery<Attachment[]>(
    qk.ticketAttachments(ticketId ?? ''),
    async () => {
      const ticket = await api.getTicket(ticketId as string);
      return ticket.attachments ?? [];
    },
    { enabled: Boolean(ticketId) },
  );
}

export function useCreateTicket() {
  const queryClient = useQueryClient();
  return useMutation<Ticket, Error, api.CreateTicketInput>({
    mutationFn: (input) => api.createTicket(input),
    onSuccess: (ticket) => {
      void queryClient.invalidateQueries({ queryKey: qk.ticketsAll() });
      void queryClient.invalidateQueries({ queryKey: qk.metrics() });
      toastSuccess(`Ticket ${ticket.ref} raised`, 'You will be notified as soon as someone picks it up.');
    },
    onError: (error) => toastError('Could not raise that ticket', error instanceof Error ? error.message : undefined),
  });
}

export interface UpdateTicketVars {
  id: string;
  patch: api.UpdateTicketInput;
  /** Shown instead of the default toast — pass `null` to stay silent. */
  successMessage?: string | null;
}

export function useUpdateTicket() {
  const queryClient = useQueryClient();

  return useMutation<Ticket, Error, UpdateTicketVars, EntriesContext & { detail: Ticket | undefined; detailKey: QueryKey }>({
    mutationFn: ({ id, patch }) => api.updateTicket(id, patch),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: qk.ticketsAll() });
      const entries = snapshot(queryClient, [qk.ticketsAll()]);
      const detailKey = qk.ticket(id);
      const detail = queryClient.getQueryData<Ticket>(detailKey);
      patchInCaches<Ticket>(queryClient, [qk.ticketsAll()], detailKey, id, patch as Partial<Ticket>);
      return { entries, detail, detailKey };
    },
    onError: (error, _vars, context) => {
      if (context) {
        rollback(queryClient, context.entries);
        if (context.detail) queryClient.setQueryData(context.detailKey, context.detail);
      }
      toastError('Could not update that ticket', error instanceof Error ? error.message : undefined);
    },
    onSuccess: (ticket, vars, context) => {
      queryClient.setQueryData(qk.ticket(ticket.id), ticket);
      patchInCaches<Ticket>(queryClient, [qk.ticketsAll()], null, ticket.id, ticket as Partial<Ticket>);
      if (context?.entries) rollback(queryClient, context.entries);
      void queryClient.invalidateQueries({ queryKey: qk.ticketsAll() });
      void queryClient.invalidateQueries({ queryKey: qk.metrics() });
      if (vars.successMessage !== null) {
        toastSuccess(vars.successMessage ?? 'Ticket updated');
      }
    },
  });
}

export function useDeleteTicket() {
  return useSoftDelete({
    remove: api.deleteTicket,
    restore: api.restoreTicket,
    scopes: [qk.ticketsAll()],
    invalidate: [qk.ticketsAll(), qk.metrics()],
    message: 'Ticket deleted',
    description: 'Soft-deleted — undo restores it exactly as it was.',
  });
}

export function useRestoreTicket() {
  const queryClient = useQueryClient();
  return useMutation<Ticket, Error, string>({
    mutationFn: (id) => api.restoreTicket(id),
    onSuccess: (ticket) => {
      queryClient.setQueryData(qk.ticket(ticket.id), ticket);
      void queryClient.invalidateQueries({ queryKey: qk.ticketsAll() });
      void queryClient.invalidateQueries({ queryKey: qk.metrics() });
      toastSuccess('Ticket restored');
    },
    onError: (error) => toastError('Could not restore that ticket', error instanceof Error ? error.message : undefined),
  });
}

export function useAddComment(ticketId: string, me?: TicketComment['author']) {
  const queryClient = useQueryClient();
  return useMutation<TicketComment, Error, { body: string; isInternal?: boolean }, { previous: Ticket | undefined }>({
    mutationFn: ({ body, isInternal }) => api.addTicketComment(ticketId, body, isInternal),
    onMutate: async ({ body, isInternal }) => {
      const detailKey = qk.ticket(ticketId);
      const previous = queryClient.getQueryData<Ticket>(detailKey);
      if (previous) {
        const optimistic: TicketComment = {
          id: `pending-${Date.now()}`,
          body,
          isInternal: Boolean(isInternal),
          createdAt: new Date().toISOString(),
          author: me ?? {
            id: 'me',
            firstName: previous.createdBy?.firstName ?? 'You',
            lastName: previous.createdBy?.lastName ?? '',
            role: previous.createdBy?.role ?? 'STUDENT',
            avatarUrl: previous.createdBy?.avatarUrl ?? null,
          },
        };
        queryClient.setQueryData<Ticket>(detailKey, {
          ...previous,
          comments: [...(previous.comments ?? []), optimistic],
        });
      }
      return { previous };
    },
    onError: (error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(qk.ticket(ticketId), context.previous);
      toastError('Could not post that reply', error instanceof Error ? error.message : undefined);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.ticket(ticketId) });
      void queryClient.invalidateQueries({ queryKey: qk.ticketComments(ticketId) });
      void queryClient.invalidateQueries({ queryKey: qk.ticketsAll() });
    },
  });
}

export function useDeleteComment(ticketId: string) {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: (commentId) => api.deleteTicketComment(ticketId, commentId),
    onSuccess: (_data, commentId) => {
      void queryClient.invalidateQueries({ queryKey: qk.ticket(ticketId) });
      toastUndo('Comment deleted', async () => {
        await api.restoreTicketComment(ticketId, commentId);
        await queryClient.invalidateQueries({ queryKey: qk.ticket(ticketId) });
        toastSuccess('Comment restored');
      });
    },
    onError: (error) => toastError('Could not delete that comment', error instanceof Error ? error.message : undefined),
  });
}

export function useRateTicket(ticketId: string) {
  const queryClient = useQueryClient();
  return useMutation<Ticket, Error, { rating: number; comment?: string }>({
    mutationFn: ({ rating, comment }) => api.rateTicket(ticketId, rating, comment),
    onSuccess: (ticket) => {
      queryClient.setQueryData(qk.ticket(ticketId), ticket);
      void queryClient.invalidateQueries({ queryKey: qk.ticketsAll() });
      void queryClient.invalidateQueries({ queryKey: qk.metrics() });
      toastSuccess('Thanks for the feedback', 'Ratings feed the satisfaction score on the staff dashboard.');
    },
    onError: (error) => toastError('Could not save your rating', error instanceof Error ? error.message : undefined),
  });
}

export function useUploadAttachment(ticketId: string) {
  const queryClient = useQueryClient();
  return useMutation<Attachment, Error, File>({
    mutationFn: (file) => api.uploadTicketAttachment(ticketId, file),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.ticket(ticketId) });
      void queryClient.invalidateQueries({ queryKey: qk.ticketAttachments(ticketId) });
    },
    onError: (error) => toastError('Upload failed', error instanceof Error ? error.message : undefined),
  });
}

/** Best-effort pre-create upload; falls back to post-create when unavailable. */
export function useStagedUpload() {
  return useMutation<Attachment, Error, File>({
    mutationFn: (file) => api.uploadStagedAttachment(file),
    onError: (error) => toastError('Upload failed', error instanceof Error ? error.message : undefined),
  });
}

export function useMetrics(enabled = true) {
  return useApiQuery<TicketMetrics>(qk.metrics(), () => api.fetchMetrics(), {
    enabled,
    staleTime: 60_000,
  });
}

export type StatusCountKey = TicketStatus | 'ALL';
export type StatusCounts = Record<StatusCountKey, number>;

export const STATUS_COUNT_KEYS: StatusCountKey[] = ['ALL', 'OPEN', 'IN_PROGRESS', 'PENDING_STUDENT', 'RESOLVED', 'CLOSED'];

/**
 * Live counts for the status tabs. The API has no dedicated count endpoint for
 * students, so we ask for one row per status and read `meta.total` — cheap and
 * always consistent with the filters currently applied.
 */
export function useStatusCounts(params: Omit<api.TicketListParams, 'status' | 'page' | 'pageSize' | 'sort'>) {
  return useApiQuery<StatusCounts>(
    qk.statusCounts(params),
    async () => {
      const pages = await Promise.all(
        STATUS_COUNT_KEYS.map((status) =>
          api.listTickets({ ...params, status: status === 'ALL' ? undefined : status, page: 1, pageSize: 1 }),
        ),
      );
      const counts = { ALL: 0, OPEN: 0, IN_PROGRESS: 0, PENDING_STUDENT: 0, RESOLVED: 0, CLOSED: 0 } as StatusCounts;
      STATUS_COUNT_KEYS.forEach((status, index) => {
        counts[status] = pages[index]?.meta?.total ?? 0;
      });
      return counts;
    },
    { staleTime: 15_000, placeholderData: keepPreviousData },
  );
}

// ---------------------------------------------------------- announcements ---

export function useAnnouncements(params: api.AnnouncementListParams = {}, options: QueryOptions<Paginated<Announcement>> = {}) {
  return useApiQuery<Paginated<Announcement>>(qk.announcements(params), () => api.listAnnouncements(params), {
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useAnnouncement(id: string, options: QueryOptions<Announcement> = {}) {
  return useApiQuery<Announcement>(qk.announcement(id), () => api.getAnnouncement(id), {
    enabled: Boolean(id),
    ...options,
  });
}

export function useCreateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation<Announcement, Error, api.AnnouncementInput>({
    mutationFn: (input) => api.createAnnouncement(input),
    onSuccess: (item) => {
      void queryClient.invalidateQueries({ queryKey: qk.announcementsAll() });
      toastSuccess(item.status === 'PUBLISHED' ? 'Announcement published' : 'Draft saved');
    },
    onError: (error) => toastError('Could not save that announcement', error instanceof Error ? error.message : undefined),
  });
}

export function useUpdateAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation<Announcement, Error, { id: string; patch: Partial<api.AnnouncementInput> }, EntriesContext>({
    mutationFn: ({ id, patch }) => api.updateAnnouncement(id, patch),
    onMutate: async ({ id, patch }) => {
      const entries = snapshot(queryClient, [qk.announcementsAll()]);
      patchInCaches<Announcement>(queryClient, [qk.announcementsAll()], null, id, patch as Partial<Announcement>);
      return { entries };
    },
    onError: (error, _v, context) => {
      if (context) rollback(queryClient, context.entries);
      toastError('Could not update that announcement', error instanceof Error ? error.message : undefined);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.announcementsAll() });
      toastSuccess('Announcement updated');
    },
  });
}

export function usePublishAnnouncement(mode: 'publish' | 'archive' = 'publish') {
  const queryClient = useQueryClient();
  return useMutation<Announcement, Error, string, EntriesContext>({
    mutationFn: (id) => (mode === 'publish' ? api.publishAnnouncement(id) : api.archiveAnnouncement(id)),
    onMutate: async (id) => {
      const entries = snapshot(queryClient, [qk.announcementsAll()]);
      patchInCaches<Announcement>(
        queryClient,
        [qk.announcementsAll()],
        null,
        id,
        mode === 'publish'
          ? { status: 'PUBLISHED', publishedAt: new Date().toISOString() }
          : { status: 'ARCHIVED' },
      );
      return { entries };
    },
    onError: (error, _id, context) => {
      if (context) rollback(queryClient, context.entries);
      toastError(mode === 'publish' ? 'Could not publish' : 'Could not archive', error instanceof Error ? error.message : undefined);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.announcementsAll() });
      toastSuccess(mode === 'publish' ? 'Announcement published' : 'Announcement archived');
    },
  });
}

export function useDeleteAnnouncement() {
  return useSoftDelete({
    remove: api.deleteAnnouncement,
    restore: api.restoreAnnouncement,
    scopes: [qk.announcementsAll()],
    message: 'Announcement deleted',
  });
}

export function useRestoreAnnouncement() {
  const queryClient = useQueryClient();
  return useMutation<Announcement, Error, string>({
    mutationFn: (id) => api.restoreAnnouncement(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.announcementsAll() });
      toastSuccess('Announcement restored');
    },
    onError: (error) => toastError('Could not restore that announcement', error instanceof Error ? error.message : undefined),
  });
}

// --------------------------------------------------------------------- kb ---

export function useKbArticles(params: api.KbListParams = {}, options: QueryOptions<Paginated<KnowledgeArticle>> = {}) {
  return useApiQuery<Paginated<KnowledgeArticle>>(qk.kb(params), () => api.listKbArticles(params), {
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useKbArticle(slug: string | null | undefined) {
  return useApiQuery<KnowledgeArticle>(qk.kbArticle(slug ?? ''), () => api.getKbArticle(slug as string), {
    enabled: Boolean(slug),
  });
}

export function useCreateKbArticle() {
  const queryClient = useQueryClient();
  return useMutation<KnowledgeArticle, Error, api.KbArticleInput>({
    mutationFn: (input) => api.createKbArticle(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.kbAll() });
      toastSuccess('Article saved');
    },
    onError: (error) => toastError('Could not save that article', error instanceof Error ? error.message : undefined),
  });
}

export function useUpdateKbArticle() {
  const queryClient = useQueryClient();
  return useMutation<KnowledgeArticle, Error, { id: string; patch: Partial<api.KbArticleInput> }>({
    mutationFn: ({ id, patch }) => api.updateKbArticle(id, patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.kbAll() });
      toastSuccess('Article updated');
    },
    onError: (error) => toastError('Could not update that article', error instanceof Error ? error.message : undefined),
  });
}

export function useDeleteKbArticle() {
  return useSoftDelete({
    remove: api.deleteKbArticle,
    restore: api.restoreKbArticle,
    scopes: [qk.kbAll()],
    message: 'Article deleted',
  });
}

export function useRestoreKbArticle() {
  const queryClient = useQueryClient();
  return useMutation<KnowledgeArticle, Error, string>({
    mutationFn: (id) => api.restoreKbArticle(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.kbAll() });
      toastSuccess('Article restored');
    },
    onError: (error) => toastError('Could not restore that article', error instanceof Error ? error.message : undefined),
  });
}

// ------------------------------------------------------------------ users ---

export function useUsers(params: api.UserListParams = {}, options: QueryOptions<Paginated<User>> = {}) {
  return useApiQuery<Paginated<User>>(qk.users(params), () => api.listUsers(params), {
    placeholderData: keepPreviousData,
    ...options,
  });
}

/** Assignee pickers need the desk roster; small and cacheable. */
export function useAssignableUsers(enabled = true) {
  return useApiQuery<Paginated<User>>(
    [...qk.usersAll(), 'assignable'] as QueryKey,
    () => api.listAssignableUsers(),
    { enabled, staleTime: 5 * 60_000 },
  );
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation<User, Error, api.CreateUserInput>({
    mutationFn: (input) => api.createUser(input),
    onSuccess: (user) => {
      void queryClient.invalidateQueries({ queryKey: qk.usersAll() });
      toastSuccess(`${user.firstName} ${user.lastName} added`);
    },
    onError: (error) => toastError('Could not create that user', error instanceof Error ? error.message : undefined),
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation<User, Error, { id: string; patch: api.UpdateUserInput }>({
    mutationFn: ({ id, patch }) => api.updateUser(id, patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.usersAll() });
      toastSuccess('User updated');
    },
    onError: (error) => toastError('Could not update that user', error instanceof Error ? error.message : undefined),
  });
}

export function useDeleteUser() {
  return useSoftDelete({
    remove: api.deleteUser,
    restore: api.restoreUser,
    scopes: [qk.usersAll()],
    message: 'User deleted',
    description: 'Their tickets are untouched — only their sign-in is removed.',
  });
}

export function useRestoreUser() {
  const queryClient = useQueryClient();
  return useMutation<User, Error, string>({
    mutationFn: (id) => api.restoreUser(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.usersAll() });
      toastSuccess('User restored');
    },
    onError: (error) => toastError('Could not restore that user', error instanceof Error ? error.message : undefined),
  });
}

export function useToggleUserActive() {
  const queryClient = useQueryClient();
  return useMutation<User, Error, { id: string; isActive: boolean }, EntriesContext>({
    mutationFn: ({ id, isActive }) => api.setUserActive(id, isActive),
    onMutate: async ({ id, isActive }) => {
      const entries = snapshot(queryClient, [qk.usersAll()]);
      patchInCaches<User>(queryClient, [qk.usersAll()], null, id, { isActive });
      return { entries };
    },
    onError: (error, _v, context) => {
      if (context) rollback(queryClient, context.entries);
      toastError('Could not change that account', error instanceof Error ? error.message : undefined);
    },
    onSuccess: (user, vars) => {
      void queryClient.invalidateQueries({ queryKey: qk.usersAll() });
      toastUndo(
        user.isActive ? 'Account reactivated' : 'Account deactivated',
        async () => {
          await api.setUserActive(vars.id, !vars.isActive);
          await queryClient.invalidateQueries({ queryKey: qk.usersAll() });
        },
        'Undo flips it straight back.',
      );
    },
  });
}

// ---------------------------------------------------- categories / depts ----

export function useCategories(enabled = true) {
  return useApiQuery<Category[]>(qk.categories(), () => api.listCategories(), { enabled, staleTime: 5 * 60_000 });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation<Category, Error, api.CategoryInput>({
    mutationFn: (input) => api.createCategory(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.categories() });
      toastSuccess('Category added');
    },
    onError: (error) => toastError('Could not add that category', error instanceof Error ? error.message : undefined),
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation<Category, Error, { id: string; patch: Partial<api.CategoryInput> }>({
    mutationFn: ({ id, patch }) => api.updateCategory(id, patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.categories() });
      toastSuccess('Category saved');
    },
    onError: (error) => toastError('Could not save that category', error instanceof Error ? error.message : undefined),
  });
}

export function useDeleteCategory() {
  return useSoftDelete({
    remove: api.deleteCategory,
    restore: api.restoreCategory,
    scopes: [],
    invalidate: [qk.categories()],
    message: 'Category deleted',
  });
}

export function useDepartments(enabled = true) {
  return useApiQuery<Department[]>(qk.departments(), () => api.listDepartments(), { enabled, staleTime: 5 * 60_000 });
}

export function useCreateDepartment() {
  const queryClient = useQueryClient();
  return useMutation<Department, Error, api.DepartmentInput>({
    mutationFn: (input) => api.createDepartment(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.departments() });
      toastSuccess('Department added');
    },
    onError: (error) => toastError('Could not add that department', error instanceof Error ? error.message : undefined),
  });
}

export function useUpdateDepartment() {
  const queryClient = useQueryClient();
  return useMutation<Department, Error, { id: string; patch: Partial<api.DepartmentInput> }>({
    mutationFn: ({ id, patch }) => api.updateDepartment(id, patch),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: qk.departments() });
      toastSuccess('Department saved');
    },
    onError: (error) => toastError('Could not save that department', error instanceof Error ? error.message : undefined),
  });
}

export function useDeleteDepartment() {
  return useSoftDelete({
    remove: api.deleteDepartment,
    restore: api.restoreDepartment,
    scopes: [],
    invalidate: [qk.departments()],
    message: 'Department deleted',
  });
}

// ---------------------------------------------------------- notifications ---

export function useNotifications(
  params: { unreadOnly?: boolean; page?: number; pageSize?: number } = {},
  options: QueryOptions<Paginated<Notification>> = {},
) {
  return useApiQuery<Paginated<Notification>>(qk.notifications(params), () => api.listNotifications(params), {
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useUnreadCount(enabled = true) {
  return useApiQuery<number>(
    qk.unreadCount(),
    async () => {
      const result = await api.fetchUnreadCount();
      return typeof result?.count === 'number' ? result.count : 0;
    },
    { enabled, staleTime: 20_000, refetchInterval: 60_000, refetchOnWindowFocus: true },
  );
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string, EntriesContext>({
    mutationFn: (id) => api.markNotificationRead(id),
    onMutate: async (id) => {
      const entries = snapshot(queryClient, [qk.notificationsAll(), qk.unreadCount()]);
      queryClient.setQueriesData<Paginated<Notification> | undefined>({ queryKey: qk.notificationsAll() }, (old) => {
        if (!old?.data) return old;
        return {
          ...old,
          data: old.data.map((n) => (n.id === id ? { ...n, readAt: n.readAt ?? new Date().toISOString() } : n)),
        };
      });
      queryClient.setQueryData<number>(qk.unreadCount(), (old) => Math.max(0, (old ?? 0) - 1));
      return { entries };
    },
    onError: (_e, _id, context) => {
      if (context) rollback(queryClient, context.entries);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: qk.notificationsAll() });
      void queryClient.invalidateQueries({ queryKey: qk.unreadCount() });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, void, EntriesContext>({
    mutationFn: () => api.markAllNotificationsRead(),
    onMutate: async () => {
      const entries = snapshot(queryClient, [qk.notificationsAll(), qk.unreadCount()]);
      queryClient.setQueriesData<Paginated<Notification> | undefined>({ queryKey: qk.notificationsAll() }, (old) => {
        if (!old?.data) return old;
        const now = new Date().toISOString();
        return { ...old, data: old.data.map((n) => ({ ...n, readAt: n.readAt ?? now })) };
      });
      queryClient.setQueryData<number>(qk.unreadCount(), 0);
      return { entries };
    },
    onError: (_e, _v, context) => {
      if (context) rollback(queryClient, context.entries);
      toastError('Could not mark those as read');
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: qk.notificationsAll() });
      void queryClient.invalidateQueries({ queryKey: qk.unreadCount() });
    },
  });
}

// ------------------------------------------------------------ institution ---

export function useInstitution(enabled = true) {
  return useApiQuery<Institution>(qk.institution(), () => api.fetchInstitution(), {
    enabled,
    staleTime: 10 * 60_000,
    retry: false,
  });
}

export function useUpdateInstitution() {
  const queryClient = useQueryClient();
  return useMutation<Institution, Error, api.UpdateInstitutionInput, { previous: Institution | undefined }>({
    mutationFn: (input) => api.updateInstitution(input),
    onMutate: async (input) => {
      const previous = queryClient.getQueryData<Institution>(qk.institution());
      if (previous) queryClient.setQueryData<Institution>(qk.institution(), { ...previous, ...input });
      return { previous };
    },
    onError: (error, _v, context) => {
      if (context?.previous) queryClient.setQueryData(qk.institution(), context.previous);
      toastError('Could not save institution settings', error instanceof Error ? error.message : undefined);
    },
    onSuccess: (institution) => {
      queryClient.setQueryData(qk.institution(), institution);
      toastSuccess('Institution settings saved');
    },
  });
}

// ------------------------------------------------- super-admin institutions --

export function useInstitutions(params: { search?: string; isActive?: boolean | ''; page?: number; pageSize?: number } = {}) {
  return useApiQuery<Paginated<Institution>>(qk.institutions(params), () => api.listInstitutions(params), {
    placeholderData: keepPreviousData,
  });
}

export function useCreateInstitution() {
  const queryClient = useQueryClient();
  return useMutation<Institution, Error, api.CreateInstitutionInput>({
    mutationFn: (input) => api.createInstitution(input),
    onSuccess: (institution) => {
      void queryClient.invalidateQueries({ queryKey: qk.institutionsAll() });
      toastSuccess(`${institution.name} created`);
    },
    onError: (error) => toastError('Could not create that institution', error instanceof Error ? error.message : undefined),
  });
}

export function useToggleInstitutionActive() {
  const queryClient = useQueryClient();
  return useMutation<Institution, Error, { id: string; isActive: boolean }>({
    mutationFn: ({ id, isActive }) => api.setInstitutionActive(id, isActive),
    onSuccess: (institution, vars) => {
      void queryClient.invalidateQueries({ queryKey: qk.institutionsAll() });
      toastUndo(
        institution.isActive ? 'Institution reactivated' : 'Institution suspended',
        async () => {
          await api.setInstitutionActive(vars.id, !vars.isActive);
          await queryClient.invalidateQueries({ queryKey: qk.institutionsAll() });
        },
        'Undo flips it straight back.',
      );
    },
    onError: (error) => toastError('Could not change that institution', error instanceof Error ? error.message : undefined),
  });
}
