import { describe, expect, it } from 'vitest';
import {
  compareAnnouncements,
  filterAnnouncements,
  isAnnouncementUnread,
  isExpired,
  isUnread,
  filterNotifications,
  kbSlugPreview,
  markReadIn,
  parseReadIds,
  relatedArticles,
  sortAnnouncements,
  sortKbArticles,
  sortNotifications,
  unreadAnnouncements,
  validatePasswordChange,
  validateProfile,
  visibleToStudents,
} from '../logic';
import type { Announcement, KnowledgeArticle, Notification } from '@/lib/api/types';

const NOW = new Date('2026-03-01T12:00:00Z').getTime();

function announcement(overrides: Partial<Announcement> = {}): Announcement {
  return {
    id: overrides.id ?? 'a1',
    title: 'Results release',
    body: 'Autumn results are released on 12 September at 10:00.',
    status: 'PUBLISHED',
    audience: 'ALL',
    isPinned: false,
    departmentId: null,
    department: null,
    publishedAt: '2026-02-20T09:00:00Z',
    expiresAt: null,
    createdAt: '2026-02-19T09:00:00Z',
    updatedAt: '2026-02-20T09:00:00Z',
    author: { id: 'u1', firstName: 'Rita', lastName: 'Okonjo', role: 'STAFF', avatarUrl: null },
    ...overrides,
  };
}

function notification(overrides: Partial<Notification> = {}): Notification {
  return {
    id: overrides.id ?? 'n1',
    type: 'TICKET_COMMENT',
    title: 'New reply on CD-2026-00042',
    body: null,
    link: null,
    readAt: null,
    createdAt: '2026-02-28T10:00:00Z',
    ...overrides,
  };
}

describe('announcement visibility and expiry', () => {
  it('shows published, unexpired announcements to students', () => {
    expect(visibleToStudents(announcement(), NOW)).toBe(true);
  });

  it('hides drafts and archived announcements from students', () => {
    expect(visibleToStudents(announcement({ status: 'DRAFT' }), NOW)).toBe(false);
    expect(visibleToStudents(announcement({ status: 'ARCHIVED' }), NOW)).toBe(false);
  });

  it('treats a past expiry as expired, and a missing expiry as never expiring', () => {
    expect(isExpired(announcement({ expiresAt: '2026-02-01T00:00:00Z' }), NOW)).toBe(true);
    expect(isExpired(announcement({ expiresAt: '2026-04-01T00:00:00Z' }), NOW)).toBe(false);
    expect(isExpired(announcement({ expiresAt: null }), NOW)).toBe(false);
    expect(visibleToStudents(announcement({ expiresAt: '2026-02-01T00:00:00Z' }), NOW)).toBe(false);
  });
});

describe('announcement audience filtering', () => {
  const all = announcement({ id: 'all', audience: 'ALL' });
  const csDept = announcement({ id: 'cs', audience: 'DEPARTMENT', departmentId: 'dept-cs' });
  const eeDept = announcement({ id: 'ee', audience: 'DEPARTMENT', departmentId: 'dept-ee' });

  it('passes everything through with no filter', () => {
    expect(filterAnnouncements([all, csDept, eeDept], {})).toHaveLength(3);
  });

  it('narrows by audience', () => {
    expect(filterAnnouncements([all, csDept, eeDept], { audience: 'ALL' }).map((a) => a.id)).toEqual(['all']);
    expect(filterAnnouncements([all, csDept, eeDept], { audience: 'DEPARTMENT' }).map((a) => a.id)).toEqual(['cs', 'ee']);
  });

  it('narrows by targeted department', () => {
    const result = filterAnnouncements([all, csDept, eeDept], { audience: 'DEPARTMENT', departmentId: 'dept-cs' });
    expect(result.map((a) => a.id)).toEqual(['cs']);
  });

  it('searches title, body and author, case-insensitively', () => {
    expect(filterAnnouncements([all], { search: '12 SEPTEMBER' })).toHaveLength(1);
    expect(filterAnnouncements([all], { search: 'okonjo' })).toHaveLength(1);
    expect(filterAnnouncements([all], { search: 'fee deadline' })).toHaveLength(0);
  });
});

describe('announcement ordering', () => {
  const pinnedOld = announcement({ id: 'pinned', isPinned: true, publishedAt: '2026-01-05T09:00:00Z' });
  const newer = announcement({ id: 'newer', publishedAt: '2026-02-25T09:00:00Z' });
  const newestPinned = announcement({ id: 'newest-pinned', isPinned: true, publishedAt: '2026-02-27T09:00:00Z' });

  it('puts pinned first, then newest — the student board order', () => {
    const sorted = sortAnnouncements([newer, pinnedOld, newestPinned], 'pinned');
    expect(sorted.map((a) => a.id)).toEqual(['newest-pinned', 'pinned', 'newer']);
  });

  it('ignores pins for plain newest ordering', () => {
    const sorted = sortAnnouncements([pinnedOld, newestPinned, newer], 'newest');
    expect(sorted.map((a) => a.id)).toEqual(['newest-pinned', 'newer', 'pinned']);
  });

  it('does not mutate the input array', () => {
    const input = [newer, pinnedOld];
    sortAnnouncements(input, 'pinned');
    expect(input[0].id).toBe('newer');
  });

  it('falls back to createdAt when an announcement was never published', () => {
    const draft = announcement({ id: 'draft', status: 'DRAFT', publishedAt: null, createdAt: '2026-02-28T09:00:00Z' });
    expect(compareAnnouncements(draft, newer, 'newest')).toBeLessThan(0);
  });
});

describe('announcement read tracking (student unread derivation)', () => {
  it('parses only strings out of stored data', () => {
    expect(parseReadIds(['a', 'b'])).toEqual(['a', 'b']);
    expect(parseReadIds(['a', 7, null, 'b'])).toEqual(['a', 'b']);
    expect(parseReadIds(undefined)).toEqual([]);
    expect(parseReadIds({ not: 'an array' })).toEqual([]);
  });

  it('appends ids once and keeps the list bounded', () => {
    expect(markReadIn(['a'], 'b')).toEqual(['a', 'b']);
    expect(markReadIn(['a'], 'a')).toEqual(['a']);
    const many = Array.from({ length: 300 }, (_, index) => `id-${index}`);
    const next = markReadIn(many, 'newest');
    expect(next).toHaveLength(300);
    expect(next[next.length - 1]).toBe('newest');
    expect(next).not.toContain('id-0');
  });

  it('derives unread announcements from the read list', () => {
    const items = [announcement({ id: 'a' }), announcement({ id: 'b' })];
    expect(isAnnouncementUnread(items[0], ['b'])).toBe(true);
    expect(isAnnouncementUnread(items[1], ['b'])).toBe(false);
    expect(unreadAnnouncements(items, ['b']).map((a) => a.id)).toEqual(['a']);
  });
});

describe('notification unread derivation', () => {
  it('treats a null readAt as unread', () => {
    expect(isUnread(notification({ readAt: null }))).toBe(true);
    expect(isUnread(notification({ readAt: '2026-02-28T11:00:00Z' }))).toBe(false);
  });

  it('filters unread-only lists', () => {
    const items = [notification({ id: 'n1' }), notification({ id: 'n2', readAt: '2026-02-28T11:00:00Z' })];
    expect(filterNotifications(items, true).map((n) => n.id)).toEqual(['n1']);
    expect(filterNotifications(items, false)).toHaveLength(2);
  });

  it('sorts newest first without mutating', () => {
    const items = [
      notification({ id: 'old', createdAt: '2026-02-01T10:00:00Z' }),
      notification({ id: 'new', createdAt: '2026-02-28T10:00:00Z' }),
    ];
    expect(sortNotifications(items, 'newest').map((n) => n.id)).toEqual(['new', 'old']);
    expect(sortNotifications(items, 'oldest').map((n) => n.id)).toEqual(['old', 'new']);
    expect(items[0].id).toBe('old');
  });
});

describe('knowledge base logic', () => {
  function article(overrides: Partial<KnowledgeArticle> = {}): KnowledgeArticle {
    return {
      id: overrides.id ?? 'k1',
      title: 'Requesting a remark',
      slug: overrides.slug ?? 'requesting-a-remark',
      body: '## Short answer\nYou can ask within 10 working days.',
      excerpt: null,
      isPublished: true,
      views: 10,
      updatedAt: '2026-02-20T09:00:00Z',
      category: null,
      author: { id: 'u1', firstName: 'Rita', lastName: 'Okonjo' },
      ...overrides,
    };
  }

  it('derives the slug preview exactly like the server slugify', () => {
    expect(kbSlugPreview('Requesting a Remark or a Reassessment')).toBe('requesting-a-remark-or-a-reassessment');
    expect(kbSlugPreview('  Fees: Payment Plans & Deadlines! ')).toBe('fees-payment-plans-deadlines');
    expect(kbSlugPreview('Éclair exam rules')).toBe('eclair-exam-rules');
    expect(kbSlugPreview('###')).toBe('');
  });

  it('sorts by updated, views and title', () => {
    const a = article({ id: 'a', slug: 'a', updatedAt: '2026-01-01T00:00:00Z', views: 5, title: 'Beta' });
    const b = article({ id: 'b', slug: 'b', updatedAt: '2026-02-01T00:00:00Z', views: 50, title: 'Alpha' });
    expect(sortKbArticles([a, b], 'updated').map((x) => x.id)).toEqual(['b', 'a']);
    expect(sortKbArticles([a, b], 'views').map((x) => x.id)).toEqual(['b', 'a']);
    expect(sortKbArticles([a, b], 'title').map((x) => x.id)).toEqual(['b', 'a']);
  });

  it('picks related articles: same category first, most-read first, never itself', () => {
    const exams = { id: 'c-exams', name: 'Exams', slug: 'exams', description: null, icon: 'book', defaultSlaHours: 24, defaultDepartmentId: null, isActive: true, sortOrder: 1 };
    const fees = { ...exams, id: 'c-fees', name: 'Fees', slug: 'fees' };
    const current = article({ slug: 'current', category: exams });
    const sameCat = article({ id: 's1', slug: 's1', category: exams, views: 3 });
    const sameCatHot = article({ id: 's2', slug: 's2', category: exams, views: 90 });
    const otherCat = article({ id: 'o1', slug: 'o1', category: fees, views: 40 });

    const related = relatedArticles([otherCat, sameCat, current, sameCatHot], current, 3);
    expect(related.map((x) => x.id)).toEqual(['s2', 's1', 'o1']);
  });
});

describe('profile validation', () => {
  it('requires both names and accepts a clean form', () => {
    expect(
      validateProfile({ firstName: 'Amara', lastName: 'Bello', phone: '', program: '', avatarUrl: '', yearOfStudy: '' }),
    ).toEqual({});
    const errors = validateProfile({ firstName: ' ', lastName: '', phone: '', program: '', avatarUrl: '', yearOfStudy: '' });
    expect(errors.firstName).toBeTruthy();
    expect(errors.lastName).toBeTruthy();
  });

  it('rejects malformed phone numbers, avatar URLs and years of study', () => {
    expect(validateProfile({ firstName: 'A', lastName: 'B', phone: 'call me', program: '', avatarUrl: '', yearOfStudy: '' }).phone).toBeTruthy();
    expect(validateProfile({ firstName: 'A', lastName: 'B', phone: '+44 7700 900123', program: '', avatarUrl: '', yearOfStudy: '' }).phone).toBeUndefined();
    expect(validateProfile({ firstName: 'A', lastName: 'B', phone: '', program: '', avatarUrl: 'javascript:alert(1)', yearOfStudy: '' }).avatarUrl).toBeTruthy();
    expect(validateProfile({ firstName: 'A', lastName: 'B', phone: '', program: '', avatarUrl: 'not a url', yearOfStudy: '' }).avatarUrl).toBeTruthy();
    expect(validateProfile({ firstName: 'A', lastName: 'B', phone: '', program: '', avatarUrl: 'https://x.test/a.png', yearOfStudy: '' }).avatarUrl).toBeUndefined();
    expect(validateProfile({ firstName: 'A', lastName: 'B', phone: '', program: '', avatarUrl: '', yearOfStudy: '12' }).yearOfStudy).toBeTruthy();
    expect(validateProfile({ firstName: 'A', lastName: 'B', phone: '', program: '', avatarUrl: '', yearOfStudy: '3' }).yearOfStudy).toBeUndefined();
  });

  it('validates password changes: presence, length, reuse and confirmation', () => {
    expect(validatePasswordChange({ currentPassword: '', newPassword: '', confirmPassword: '' })).toEqual({
      currentPassword: expect.any(String),
      newPassword: expect.any(String),
      confirmPassword: expect.any(String),
    });
    expect(
      validatePasswordChange({ currentPassword: 'oldpassword1', newPassword: 'short', confirmPassword: 'short' }).newPassword,
    ).toMatch(/8 characters/);
    expect(
      validatePasswordChange({ currentPassword: 'samepass1', newPassword: 'samepass1', confirmPassword: 'samepass1' }).newPassword,
    ).toMatch(/different/);
    expect(
      validatePasswordChange({ currentPassword: 'oldpass1', newPassword: 'newpass2', confirmPassword: 'newpass3' }).confirmPassword,
    ).toMatch(/do not match/);
    expect(
      validatePasswordChange({ currentPassword: 'oldpass1', newPassword: 'newpass2', confirmPassword: 'newpass2' }),
    ).toEqual({});
  });
});
