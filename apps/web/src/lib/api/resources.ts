/**
 * Typed resource functions — the single place that knows the URL shapes from
 * CONTRACT §3. Hooks in `./hooks.ts` wrap these in React Query; pages never
 * call `fetch` directly.
 */
import { apiList, apiRequest, apiUpload, apiVoid, type QueryParams } from './client';
import type {
  Announcement,
  Attachment,
  Audience,
  Category,
  Department,
  Institution,
  KnowledgeArticle,
  Notification,
  Paginated,
  PublishStatus,
  Role,
  Ticket,
  TicketComment,
  TicketMetrics,
  TicketPriority,
  TicketStatus,
  User,
} from './types';

/**
 * `/categories` and `/departments` are documented as plain CRUD without
 * pagination params, but a Nest controller may still wrap them in the
 * `{ data, meta }` envelope. Accept both shapes so the UI never breaks.
 */
async function listPlain<T>(path: string): Promise<T[]> {
  const raw = await apiRequest<unknown>(path);
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === 'object' && Array.isArray((raw as { data?: unknown }).data)) {
    return (raw as { data: T[] }).data;
  }
  return [];
}

// ------------------------------------------------------------------- auth ---

export function fetchMe(): Promise<User> {
  return apiRequest<User>('/auth/me');
}

export interface UpdateMeInput {
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatarUrl?: string;
  program?: string;
  yearOfStudy?: number | null;
}

export function updateMe(input: UpdateMeInput): Promise<User> {
  return apiRequest<User>('/auth/me', { method: 'PATCH', body: input });
}

export function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  return apiVoid('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
}

// ---------------------------------------------------------------- tickets ---

export type TicketSort = 'createdAt' | '-createdAt' | 'dueAt' | '-dueAt' | 'priority' | '-priority';

export interface TicketListParams {
  scope?: 'mine' | 'all';
  status?: TicketStatus | '';
  priority?: TicketPriority | '';
  categoryId?: string;
  departmentId?: string;
  assignedToId?: string;
  search?: string;
  sort?: TicketSort | null;
  page?: number;
  pageSize?: number;
}

export function listTickets(params: TicketListParams = {}): Promise<Paginated<Ticket>> {
  return apiList<Ticket>('/tickets', { query: params as QueryParams });
}

export function getTicket(id: string): Promise<Ticket> {
  return apiRequest<Ticket>(`/tickets/${id}`);
}

export interface CreateTicketInput {
  title: string;
  description: string;
  categoryId: string;
  priority?: TicketPriority;
  departmentId?: string | null;
  tags?: string[];
  attachmentIds?: string[];
}

export function createTicket(input: CreateTicketInput): Promise<Ticket> {
  return apiRequest<Ticket>('/tickets', { method: 'POST', body: input });
}

export interface UpdateTicketInput {
  title?: string;
  description?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  categoryId?: string;
  departmentId?: string | null;
  assignedToId?: string | null;
  tags?: string[];
  dueAt?: string | null;
}

export function updateTicket(id: string, input: UpdateTicketInput): Promise<Ticket> {
  return apiRequest<Ticket>(`/tickets/${id}`, { method: 'PATCH', body: input });
}

export function deleteTicket(id: string): Promise<void> {
  return apiVoid(`/tickets/${id}`, { method: 'DELETE' });
}

export function restoreTicket(id: string): Promise<Ticket> {
  return apiRequest<Ticket>(`/tickets/${id}/restore`, { method: 'POST' });
}

export function addTicketComment(ticketId: string, body: string, isInternal = false): Promise<TicketComment> {
  return apiRequest<TicketComment>(`/tickets/${ticketId}/comments`, {
    method: 'POST',
    body: { body, isInternal },
  });
}

export function deleteTicketComment(ticketId: string, commentId: string): Promise<void> {
  return apiVoid(`/tickets/${ticketId}/comments/${commentId}`, { method: 'DELETE' });
}

export function restoreTicketComment(ticketId: string, commentId: string): Promise<TicketComment> {
  return apiRequest<TicketComment>(`/tickets/${ticketId}/comments/${commentId}/restore`, { method: 'POST' });
}

export function rateTicket(ticketId: string, rating: number, comment?: string): Promise<Ticket> {
  return apiRequest<Ticket>(`/tickets/${ticketId}/rate`, { method: 'POST', body: { rating, comment } });
}

export function uploadTicketAttachment(ticketId: string, file: File): Promise<Attachment> {
  return apiUpload<Attachment>(`/tickets/${ticketId}/attachments`, file);
}

/**
 * Attachments are created against a ticket, but the new-ticket form needs to
 * upload before the ticket exists. CONTRACT §3 only documents the per-ticket
 * route, so we upload to a staging path and fall back to post-create upload.
 */
export function uploadStagedAttachment(file: File): Promise<Attachment> {
  return apiUpload<Attachment>('/attachments', file);
}

export function fetchMetrics(): Promise<TicketMetrics> {
  return apiRequest<TicketMetrics>('/tickets/metrics');
}

// ---------------------------------------------------------- announcements ---

export interface AnnouncementListParams {
  status?: PublishStatus | '';
  audience?: Audience | '';
  departmentId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export function listAnnouncements(params: AnnouncementListParams = {}): Promise<Paginated<Announcement>> {
  return apiList<Announcement>('/announcements', { query: params as QueryParams });
}

export function getAnnouncement(id: string): Promise<Announcement> {
  return apiRequest<Announcement>(`/announcements/${id}`);
}

export interface AnnouncementInput {
  title: string;
  body: string;
  audience?: Audience;
  departmentId?: string | null;
  isPinned?: boolean;
  expiresAt?: string | null;
  status?: PublishStatus;
}

export function createAnnouncement(input: AnnouncementInput): Promise<Announcement> {
  return apiRequest<Announcement>('/announcements', { method: 'POST', body: input });
}

export function updateAnnouncement(id: string, input: Partial<AnnouncementInput>): Promise<Announcement> {
  return apiRequest<Announcement>(`/announcements/${id}`, { method: 'PATCH', body: input });
}

export function deleteAnnouncement(id: string): Promise<void> {
  return apiVoid(`/announcements/${id}`, { method: 'DELETE' });
}

export function restoreAnnouncement(id: string): Promise<Announcement> {
  return apiRequest<Announcement>(`/announcements/${id}/restore`, { method: 'POST' });
}

export function publishAnnouncement(id: string): Promise<Announcement> {
  return apiRequest<Announcement>(`/announcements/${id}/publish`, { method: 'POST' });
}

export function archiveAnnouncement(id: string): Promise<Announcement> {
  return apiRequest<Announcement>(`/announcements/${id}/archive`, { method: 'POST' });
}

// --------------------------------------------------------------------- kb ---

export interface KbListParams {
  categoryId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export function listKbArticles(params: KbListParams = {}): Promise<Paginated<KnowledgeArticle>> {
  return apiList<KnowledgeArticle>('/kb', { query: params as QueryParams });
}

export function getKbArticle(slug: string): Promise<KnowledgeArticle> {
  return apiRequest<KnowledgeArticle>(`/kb/${encodeURIComponent(slug)}`);
}

export interface KbArticleInput {
  title: string;
  body: string;
  categoryId?: string | null;
  excerpt?: string | null;
  isPublished?: boolean;
}

export function createKbArticle(input: KbArticleInput): Promise<KnowledgeArticle> {
  return apiRequest<KnowledgeArticle>('/kb', { method: 'POST', body: input });
}

export function updateKbArticle(id: string, input: Partial<KbArticleInput>): Promise<KnowledgeArticle> {
  return apiRequest<KnowledgeArticle>(`/kb/${id}`, { method: 'PATCH', body: input });
}

export function deleteKbArticle(id: string): Promise<void> {
  return apiVoid(`/kb/${id}`, { method: 'DELETE' });
}

export function restoreKbArticle(id: string): Promise<KnowledgeArticle> {
  return apiRequest<KnowledgeArticle>(`/kb/${id}/restore`, { method: 'POST' });
}

// ------------------------------------------------------------------ users ---

export interface UserListParams {
  search?: string;
  role?: Role | '';
  departmentId?: string;
  isActive?: boolean | '';
  page?: number;
  pageSize?: number;
  sort?: string | null;
}

export function listUsers(params: UserListParams = {}): Promise<Paginated<User>> {
  return apiList<User>('/users', { query: params as QueryParams });
}

/**
 * Assignee pickers. Deliberately not `listUsers({ role: 'STAFF' })`: `/users` is
 * the ADMIN-only management collection, so a desk user asking for it gets a 403
 * and the picker silently renders a single "Unassigned" option.
 */
export function listAssignableUsers(): Promise<Paginated<User>> {
  return apiList<User>('/tickets/assignees');
}

export interface CreateUserInput {
  email: string;
  password: string;
  role: Role;
  firstName: string;
  lastName: string;
  departmentId?: string | null;
  externalRef?: string | null;
  program?: string | null;
  yearOfStudy?: number | null;
}

export function createUser(input: CreateUserInput): Promise<User> {
  return apiRequest<User>('/users', { method: 'POST', body: input });
}

export type UpdateUserInput = Partial<CreateUserInput> & { isActive?: boolean };

export function updateUser(id: string, input: UpdateUserInput): Promise<User> {
  return apiRequest<User>(`/users/${id}`, { method: 'PATCH', body: input });
}

export function deleteUser(id: string): Promise<void> {
  return apiVoid(`/users/${id}`, { method: 'DELETE' });
}

export function restoreUser(id: string): Promise<User> {
  return apiRequest<User>(`/users/${id}/restore`, { method: 'POST' });
}

export function setUserActive(id: string, isActive: boolean): Promise<User> {
  return apiRequest<User>(`/users/${id}/deactivate`, { method: 'PATCH', body: { isActive } });
}

// ------------------------------------------------------------- institution ---

export function fetchInstitution(): Promise<Institution> {
  return apiRequest<Institution>('/institution');
}

export interface UpdateInstitutionInput {
  name?: string;
  website?: string | null;
  supportEmail?: string | null;
  logoUrl?: string | null;
  primaryColor?: string;
  address?: string | null;
  country?: string | null;
  settings?: Record<string, unknown>;
}

export function updateInstitution(input: UpdateInstitutionInput): Promise<Institution> {
  return apiRequest<Institution>('/institution', { method: 'PATCH', body: input });
}

/**
 * SUPER_ADMIN cross-institution management.
 * NOTE: CONTRACT §3 does not document these paths; they follow the same
 * conventions as every other resource so the API agent can implement them
 * verbatim. See the handover report.
 */
export function listInstitutions(params: { search?: string; isActive?: boolean | ''; page?: number; pageSize?: number } = {}) {
  return apiList<Institution>('/institutions', { query: params as QueryParams });
}

export interface CreateInstitutionInput {
  name: string;
  slug?: string;
  adminEmail: string;
  password: string;
  country?: string;
  website?: string;
  primaryColor?: string;
}

export function createInstitution(input: CreateInstitutionInput): Promise<Institution> {
  return apiRequest<Institution>('/institutions', { method: 'POST', body: input });
}

export function setInstitutionActive(id: string, isActive: boolean): Promise<Institution> {
  return apiRequest<Institution>(`/institutions/${id}/deactivate`, { method: 'PATCH', body: { isActive } });
}

// ------------------------------------------------------ categories / depts ---

export function listCategories(): Promise<Category[]> {
  return listPlain<Category>('/categories');
}

export interface CategoryInput {
  name: string;
  slug?: string;
  description?: string | null;
  icon?: string;
  defaultSlaHours?: number;
  defaultDepartmentId?: string | null;
  isActive?: boolean;
  sortOrder?: number;
}

export function createCategory(input: CategoryInput): Promise<Category> {
  return apiRequest<Category>('/categories', { method: 'POST', body: input });
}

export function updateCategory(id: string, input: Partial<CategoryInput>): Promise<Category> {
  return apiRequest<Category>(`/categories/${id}`, { method: 'PATCH', body: input });
}

export function deleteCategory(id: string): Promise<void> {
  return apiVoid(`/categories/${id}`, { method: 'DELETE' });
}

export function restoreCategory(id: string): Promise<Category> {
  return apiRequest<Category>(`/categories/${id}/restore`, { method: 'POST' });
}

export function listDepartments(): Promise<Department[]> {
  return listPlain<Department>('/departments');
}

export interface DepartmentInput {
  name: string;
  code: string;
  description?: string | null;
  isActive?: boolean;
}

export function createDepartment(input: DepartmentInput): Promise<Department> {
  return apiRequest<Department>('/departments', { method: 'POST', body: input });
}

export function updateDepartment(id: string, input: Partial<DepartmentInput>): Promise<Department> {
  return apiRequest<Department>(`/departments/${id}`, { method: 'PATCH', body: input });
}

export function deleteDepartment(id: string): Promise<void> {
  return apiVoid(`/departments/${id}`, { method: 'DELETE' });
}

export function restoreDepartment(id: string): Promise<Department> {
  return apiRequest<Department>(`/departments/${id}/restore`, { method: 'POST' });
}

// ---------------------------------------------------------- notifications ---

export function listNotifications(params: { unreadOnly?: boolean; page?: number; pageSize?: number } = {}) {
  return apiList<Notification>('/notifications', { query: params as QueryParams });
}

export function fetchUnreadCount(): Promise<{ count: number }> {
  return apiRequest<{ count: number }>('/notifications/unread-count');
}

export function markNotificationRead(id: string): Promise<void> {
  return apiVoid(`/notifications/${id}/read`, { method: 'POST' });
}

export function markAllNotificationsRead(): Promise<void> {
  return apiVoid('/notifications/read-all', { method: 'POST' });
}
