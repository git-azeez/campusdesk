/**
 * Domain types shared by the portal and the marketing site.
 * These mirror apps/api/prisma/schema.prisma and docs/CONTRACT.md — if the API
 * changes, change these too.
 */

export type Role = 'STUDENT' | 'STAFF' | 'ADMIN' | 'SUPER_ADMIN';
export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'PENDING_STUDENT' | 'RESOLVED' | 'CLOSED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type PublishStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type Audience = 'ALL' | 'DEPARTMENT';
export type NotificationType =
  | 'TICKET_ASSIGNED'
  | 'TICKET_STATUS'
  | 'TICKET_COMMENT'
  | 'TICKET_SLA'
  | 'ANNOUNCEMENT'
  | 'ACCOUNT';

export interface Institution {
  id: string;
  name: string;
  slug: string;
  website?: string | null;
  supportEmail?: string | null;
  logoUrl?: string | null;
  primaryColor: string;
  address?: string | null;
  country?: string | null;
  /** Only returned to ADMIN and above; the branding projection omits it. */
  plan?: string;
  isActive: boolean;
  settings?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  institutionId?: string | null;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
  fullName?: string;
  externalRef?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  program?: string | null;
  yearOfStudy?: number | null;
  departmentId?: string | null;
  department?: Department | null;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  institution?: Institution | null;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  isActive: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  icon: string;
  defaultSlaHours: number;
  defaultDepartmentId?: string | null;
  isActive: boolean;
  sortOrder: number;
  _count?: { tickets: number };
}

export interface Attachment {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  url?: string;
  createdAt: string;
  uploadedBy?: Pick<User, 'id' | 'firstName' | 'lastName'>;
}

export interface TicketComment {
  id: string;
  body: string;
  isInternal: boolean;
  createdAt: string;
  deletedAt?: string | null;
  author: Pick<User, 'id' | 'firstName' | 'lastName' | 'role' | 'avatarUrl'>;
}

export interface TicketEvent {
  id: string;
  type: string;
  fromValue?: string | null;
  toValue?: string | null;
  meta?: Record<string, unknown>;
  createdAt: string;
  actor?: Pick<User, 'id' | 'firstName' | 'lastName' | 'role'> | null;
}

export interface Ticket {
  id: string;
  ref: string;
  title: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority;
  tags: string[];
  dueAt?: string | null;
  firstReplyAt?: string | null;
  resolvedAt?: string | null;
  closedAt?: string | null;
  slaBreached: boolean;
  rating?: number | null;
  ratingComment?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
  category: Category;
  department?: Department | null;
  createdBy: Pick<User, 'id' | 'firstName' | 'lastName' | 'email' | 'role' | 'externalRef' | 'avatarUrl' | 'program'>;
  assignedTo?: Pick<User, 'id' | 'firstName' | 'lastName' | 'role' | 'avatarUrl'> | null;
  attachments?: Attachment[];
  comments?: TicketComment[];
  events?: TicketEvent[];
  _count?: { comments: number };
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  status: PublishStatus;
  audience: Audience;
  isPinned: boolean;
  departmentId?: string | null;
  department?: Department | null;
  publishedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
  author: Pick<User, 'id' | 'firstName' | 'lastName' | 'role' | 'avatarUrl'>;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  slug: string;
  body: string;
  excerpt?: string | null;
  isPublished: boolean;
  views: number;
  updatedAt: string;
  category?: Category | null;
  author: Pick<User, 'id' | 'firstName' | 'lastName'>;
}

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  body?: string | null;
  link?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export interface PageMeta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface TicketMetrics {
  total: number;
  open: number;
  inProgress: number;
  pendingStudent: number;
  resolved: number;
  closed: number;
  slaBreached: number;
  unassigned: number;
  avgResolutionHours: number;
  avgFirstReplyHours: number;
  avgRating: number;
  byCategory: { categoryId: string; name: string; count: number }[];
  byPriority: { priority: TicketPriority; count: number }[];
  trend: { date: string; created: number; resolved: number }[];
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface ApiError {
  statusCode: number;
  error: string;
  message: string;
  details?: unknown[];
}

/** Anything the API can soft-delete, and therefore undo. */
export type Undoable = Ticket | Announcement | KnowledgeArticle | User | Category | Department | TicketComment;
