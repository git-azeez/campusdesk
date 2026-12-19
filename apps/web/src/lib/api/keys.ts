/**
 * React Query cache keys. Centralised so invalidation after a mutation can never
 * drift from the key a query was mounted with.
 */
import type { TicketListParams, UserListParams, AnnouncementListParams, KbListParams } from './resources';

export const qk = {
  me: () => ['me'] as const,

  tickets: (params: TicketListParams) => ['tickets', 'list', params] as const,
  ticketsAll: () => ['tickets'] as const,
  ticket: (id: string) => ['tickets', 'detail', id] as const,
  ticketComments: (id: string) => ['tickets', 'detail', id, 'comments'] as const,
  ticketAttachments: (id: string) => ['tickets', 'detail', id, 'attachments'] as const,
  metrics: () => ['tickets', 'metrics'] as const,
  statusCounts: (params: Omit<TicketListParams, 'status' | 'page' | 'pageSize' | 'sort'>) =>
    ['tickets', 'counts', params] as const,

  announcements: (params: AnnouncementListParams) => ['announcements', 'list', params] as const,
  announcementsAll: () => ['announcements'] as const,
  // Prefixed by announcementsAll(), so publish/delete mutations already
  // invalidate the detail entry without naming it.
  announcement: (id: string) => ['announcements', 'detail', id] as const,

  kb: (params: KbListParams) => ['kb', 'list', params] as const,
  kbAll: () => ['kb'] as const,
  kbArticle: (slug: string) => ['kb', 'article', slug] as const,

  users: (params: UserListParams) => ['users', 'list', params] as const,
  usersAll: () => ['users'] as const,

  categories: () => ['categories'] as const,
  departments: () => ['departments'] as const,

  notifications: (params: { unreadOnly?: boolean; page?: number; pageSize?: number }) =>
    ['notifications', 'list', params] as const,
  notificationsAll: () => ['notifications'] as const,
  unreadCount: () => ['notifications', 'unread-count'] as const,

  institution: () => ['institution'] as const,
  institutions: (params: { search?: string; isActive?: boolean | ''; page?: number; pageSize?: number }) =>
    ['institutions', params] as const,
  institutionsAll: () => ['institutions'] as const,
} as const;
