/**
 * Pure view logic for the content area (announcements, knowledge base,
 * notifications, profile). Everything here is deterministic and unit-tested —
 * components import these instead of inlining filter/sort/validation logic.
 */
import type {
  Announcement,
  Audience,
  KnowledgeArticle,
  Notification,
  PublishStatus,
} from '@/lib/api/types';
import { slugify } from '@/lib/format';

// ------------------------------------------------------------ announcements --

export const ANNOUNCEMENT_STATUS_LABEL: Record<PublishStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  ARCHIVED: 'Archived',
};

/** Badge tones: teal (accent) means live; slate/neutral means not in front of students. */
export const ANNOUNCEMENT_STATUS_TONE: Record<PublishStatus, 'neutral' | 'accent' | 'brand'> = {
  DRAFT: 'neutral',
  PUBLISHED: 'accent',
  ARCHIVED: 'neutral',
};

export function announcementTimestamp(a: Pick<Announcement, 'publishedAt' | 'createdAt'>): number {
  const value = a.publishedAt ?? a.createdAt;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

export function isExpired(a: Pick<Announcement, 'expiresAt'>, now: number = Date.now()): boolean {
  if (!a.expiresAt) return false;
  const time = new Date(a.expiresAt).getTime();
  if (Number.isNaN(time)) return false;
  return time < now;
}

/** True when the announcement should be in front of students right now. */
export function visibleToStudents(a: Pick<Announcement, 'status' | 'expiresAt'>, now: number = Date.now()): boolean {
  return a.status === 'PUBLISHED' && !isExpired(a, now);
}

export function audienceLabel(a: Pick<Announcement, 'audience' | 'department'>): string {
  if (a.audience === 'DEPARTMENT') {
    return a.department?.name ? `Department: ${a.department.name}` : 'Single department';
  }
  return 'Everyone';
}

export interface AnnouncementFilter {
  search?: string;
  audience?: Audience | '';
  departmentId?: string;
}

/** Audience/search narrowing used by the desk filters (server does the paging). */
export function matchesAnnouncementFilter(a: Announcement, filter: AnnouncementFilter): boolean {
  if (filter.audience && a.audience !== filter.audience) return false;
  if (filter.audience === 'DEPARTMENT' && filter.departmentId && a.departmentId !== filter.departmentId) return false;
  const search = filter.search?.trim().toLowerCase();
  if (!search) return true;
  const haystack = `${a.title} ${a.body} ${a.author?.firstName ?? ''} ${a.author?.lastName ?? ''}`.toLowerCase();
  return haystack.includes(search);
}

export function filterAnnouncements(items: Announcement[], filter: AnnouncementFilter): Announcement[] {
  return items.filter((item) => matchesAnnouncementFilter(item, filter));
}

export type AnnouncementSort = 'pinned' | 'newest' | 'oldest' | 'title';

/**
 * Student ordering: pinned first, then newest published. Desk ordering uses the
 * same comparator without pin priority so drafts sort predictably.
 */
export function compareAnnouncements(a: Announcement, b: Announcement, mode: AnnouncementSort): number {
  if (mode === 'pinned') {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return announcementTimestamp(b) - announcementTimestamp(a);
  }
  if (mode === 'newest') return announcementTimestamp(b) - announcementTimestamp(a);
  if (mode === 'oldest') return announcementTimestamp(a) - announcementTimestamp(b);
  return a.title.localeCompare(b.title);
}

export function sortAnnouncements(items: Announcement[], mode: AnnouncementSort): Announcement[] {
  return [...items].sort((a, b) => compareAnnouncements(a, b, mode));
}

/** Student read tracking — the API has no per-student read state for announcements. */
export const ANNOUNCEMENT_READ_KEY = 'campusdesk.announcements.read';

export function parseReadIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((value): value is string => typeof value === 'string');
}

export function markReadIn(ids: readonly string[], id: string): string[] {
  if (ids.includes(id)) return [...ids];
  // Keep the list bounded — the newest 300 announcements is plenty.
  return [...ids, id].slice(-300);
}

export function isAnnouncementUnread(a: Pick<Announcement, 'id' | 'publishedAt' | 'createdAt'>, readIds: readonly string[]): boolean {
  return !readIds.includes(a.id);
}

export function unreadAnnouncements(items: readonly Announcement[], readIds: readonly string[]): Announcement[] {
  return items.filter((item) => isAnnouncementUnread(item, readIds));
}

// ---------------------------------------------------------- notifications ----

export function isUnread(n: Pick<Notification, 'readAt'>): boolean {
  return !n.readAt;
}

export function filterNotifications(items: Notification[], unreadOnly: boolean): Notification[] {
  return unreadOnly ? items.filter(isUnread) : items;
}

export function unreadCountIn(items: readonly Notification[]): number {
  return items.filter(isUnread).length;
}

export type NotificationSort = 'newest' | 'oldest';

export function sortNotifications(items: Notification[], mode: NotificationSort): Notification[] {
  return [...items].sort((a, b) => {
    const left = new Date(a.createdAt).getTime() || 0;
    const right = new Date(b.createdAt).getTime() || 0;
    return mode === 'newest' ? right - left : left - right;
  });
}

// ------------------------------------------------------------------- kb ------

/** Slug preview for the article form — the server derives the real slug the same way. */
export function kbSlugPreview(title: string): string {
  return slugify(title);
}

export type KbSort = 'updated' | 'views' | 'title';

export function sortKbArticles(items: KnowledgeArticle[], mode: KbSort): KnowledgeArticle[] {
  return [...items].sort((a, b) => {
    if (mode === 'views') return b.views - a.views;
    if (mode === 'title') return a.title.localeCompare(b.title);
    const left = new Date(a.updatedAt).getTime() || 0;
    const right = new Date(b.updatedAt).getTime() || 0;
    return right - left;
  });
}

/** Related reading: same category first, most-read first, never the article itself. */
export function relatedArticles(items: readonly KnowledgeArticle[], current: Pick<KnowledgeArticle, 'slug' | 'category'>, limit = 4): KnowledgeArticle[] {
  const sameCategory = items.filter(
    (item) => item.slug !== current.slug && current.category && item.category?.id === current.category.id,
  );
  const others = items.filter(
    (item) => item.slug !== current.slug && !(current.category && item.category?.id === current.category.id),
  );
  const byViews = (list: KnowledgeArticle[]) => [...list].sort((a, b) => b.views - a.views);
  return [...byViews(sameCategory), ...byViews(others)].slice(0, limit);
}

export function kbFeedbackKey(slug: string): string {
  return `campusdesk.kb.feedback.${slug}`;
}

// --------------------------------------------------------------- profile -----

export interface PasswordChangeValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export type FieldErrorMap = Record<string, string>;

export function validatePasswordChange(values: PasswordChangeValues): FieldErrorMap {
  const errors: FieldErrorMap = {};
  if (!values.currentPassword) {
    errors.currentPassword = 'Enter your current password to confirm it is you.';
  }
  if (!values.newPassword) {
    errors.newPassword = 'Choose a new password.';
  } else if (values.newPassword.length < 8) {
    errors.newPassword = 'Use at least 8 characters.';
  } else if (values.newPassword === values.currentPassword) {
    errors.newPassword = 'The new password must be different from the current one.';
  }
  if (!values.confirmPassword) {
    errors.confirmPassword = 'Repeat the new password.';
  } else if (values.confirmPassword !== values.newPassword) {
    errors.confirmPassword = 'The two new passwords do not match.';
  }
  return errors;
}

export interface ProfileValues {
  firstName: string;
  lastName: string;
  phone: string;
  program: string;
  avatarUrl: string;
  yearOfStudy: string;
}

export function validateProfile(values: ProfileValues): FieldErrorMap {
  const errors: FieldErrorMap = {};
  if (!values.firstName.trim()) errors.firstName = 'Your first name is required.';
  if (!values.lastName.trim()) errors.lastName = 'Your last name is required.';
  if (values.phone.trim() && !/^[+()\d\s-]{6,20}$/.test(values.phone.trim())) {
    errors.phone = 'Enter a reachable number, digits and + ( ) - only.';
  }
  if (values.avatarUrl.trim()) {
    try {
      const url = new URL(values.avatarUrl.trim());
      if (url.protocol !== 'http:' && url.protocol !== 'https:') errors.avatarUrl = 'The avatar address must start with http:// or https://.';
    } catch {
      errors.avatarUrl = 'Enter a full address, for example https://…/photo.jpg.';
    }
  }
  if (values.yearOfStudy.trim()) {
    const year = Number(values.yearOfStudy);
    if (!Number.isInteger(year) || year < 1 || year > 9) errors.yearOfStudy = 'Year of study must be between 1 and 9.';
  }
  return errors;
}
