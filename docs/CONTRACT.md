# CampusDesk — implementation contract

Single source of truth for the API surface, auth model, design tokens and file
ownership. Anything built against this repo MUST match what is written here.
If you change something here, change every implementation that depends on it.

Stack: NestJS 10 (API) + Prisma + PostgreSQL 16 + Next.js 14 App Router (web) +
Caddy (TLS/reverse proxy) + Docker Compose. Target host: GCP `e2-micro` (1 vCPU /
1 GB RAM), $0/month in an always-free zone. Everything self-hosted, no paid SaaS.

---

## 1. Roles and permissions

| Role          | Scope                                                        |
| ------------- | ------------------------------------------------------------ |
| `STUDENT`     | Own tickets only: create, comment, view, rate. Read announcements + KB. |
| `STAFF`       | All tickets in the institution: claim, assign, status, priority, internal notes. Draft + publish announcements. Manage KB. |
| `ADMIN`       | Everything STAFF can, plus users, categories, departments, institution settings. |
| `SUPER_ADMIN` | Platform owner. Cross-institution. Manages institutions. `institutionId` may be null. |

Hard rule: `institutionId` always comes from the verified JWT — never from a
request body, query param or header. A user may only read/write rows whose
`institutionId` equals their own, except `SUPER_ADMIN`.

## 2. HTTP conventions

- Base path: `/api/v1`
- Auth: `Authorization: Bearer <accessToken>` (JWT, 15 min) + `refreshToken` (opaque, 30 days, stored hashed in `sessions`).
- Success: return the resource object directly. Lists return
  `{ "data": [...], "meta": { "total": n, "page": n, "pageSize": n, "totalPages": n } }`.
- Error: `{ "statusCode": 400, "error": "Bad Request", "message": "..." , "details": [...] }`.
- Deletes are **soft** (`deletedAt`). Every soft-deletable resource has a
  `POST /:resource/:id/restore` endpoint so the UI can offer undo.
- Validation via `class-validator` + global `ValidationPipe` (`whitelist: true`,
  `transform: true`, `forbidNonWhitelisted: true`).
- IDs are Prisma cuids. Ticket `ref` is the human reference `CD-<year>-<5-digit seq>`.

## 3. Endpoints

### Auth — `/auth`
| Method | Path                   | Body / Query                                                        | Returns |
| ------ | ---------------------- | ------------------------------------------------------------------- | ------- |
| POST   | `/auth/signup`         | `{ institutionName, adminEmail, password, fullName, slug? }`         | `{ institution, user, accessToken, refreshToken }` — creates institution + first ADMIN |
| POST   | `/auth/login`          | `{ email, password }`                                               | `{ user, accessToken, refreshToken }` |
| POST   | `/auth/refresh`        | `{ refreshToken }`                                                  | `{ accessToken, refreshToken }` (rotates) |
| POST   | `/auth/logout`         | `{ refreshToken }`                                                  | `204` |
| GET    | `/auth/me`             | —                                                                   | current `User` (with `institution`) |
| POST   | `/auth/change-password`| `{ currentPassword, newPassword }`                                  | `204` |
| PATCH  | `/auth/me`             | `{ firstName?, lastName?, phone?, avatarUrl?, program?, yearOfStudy? }` | updated `User` |

### Users — `/users` (ADMIN+, SUPER_ADMIN)
`GET /users?search=&role=&departmentId=&isActive=&page=&pageSize=&sort=`
`POST /users` `{ email, password, role, firstName, lastName, departmentId?, externalRef?, program?, yearOfStudy? }`
`PATCH /users/:id` · `DELETE /users/:id` (soft) · `POST /users/:id/restore`
`PATCH /users/:id/deactivate` `{ isActive }`

### Institution — `/institution` (read: all authenticated; write: ADMIN+)
`GET /institution` · `PATCH /institution` `{ name?, website?, supportEmail?, logoUrl?, primaryColor?, address?, country?, settings? }`
  - Always scoped to the caller's own institution. Below ADMIN the response is a branding projection (`name`, `slug`, `logoUrl`, `primaryColor`, `website`, `supportEmail`, `address`, `country`) because the portal chrome renders it for every role; `plan` and `settings` are ADMIN+ only.
  - `ticketSeq` is never returned to any client — it backs `CD-<year>-<n>`, and publishing it would make future references predictable.

### Departments — `/departments` (read: all authenticated; write: ADMIN+)
CRUD + `POST /departments/:id/restore`

### Categories — `/categories` (read: all authenticated; write: ADMIN+)
CRUD + `POST /categories/:id/restore`
Shape: `{ id, name, slug, description, icon, defaultSlaHours, defaultDepartmentId, isActive, sortOrder, _count?: { tickets } }`

### Tickets — `/tickets`
`GET /tickets?scope=mine|all&status=&priority=&categoryId=&departmentId=&assignedToId=&search=&sort=createdAt|-createdAt|dueAt|priority&page=&pageSize=`
  - `STUDENT` is forced to `scope=mine` regardless of the query value.
`POST /tickets` `{ title, description, categoryId, priority?, departmentId?, tags?, attachmentIds? }`
  - Server sets `createdById`, `institutionId`, `ref`, `dueAt = now + category.defaultSlaHours`.
`GET /tickets/:id` → ticket with `category`, `department`, `createdBy`, `assignedTo`, `_count`, `attachments`, last 20 `comments`, `events`.
`PATCH /tickets/:id` `{ title?, description?, status?, priority?, categoryId?, departmentId?, assignedToId?, tags?, dueAt? }`
`DELETE /tickets/:id` (soft) · `POST /tickets/:id/restore`
`POST /tickets/:id/comments` `{ body, isInternal? }` (`isInternal` requires STAFF+)
`DELETE /tickets/:id/comments/:commentId` (soft) · `POST /tickets/:id/comments/:commentId/restore`
`POST /tickets/:id/rate` `{ rating: 1..5, comment? }` — ticket author only, status must be RESOLVED/CLOSED
`POST /tickets/:id/attachments` multipart field `file` (max 10 MB) → `Attachment`
`GET /tickets/metrics` → see below (STAFF+)
`GET /tickets/assignees` → bare array of `{ id, firstName, lastName, email, role, avatarUrl }` (STAFF+)
  - The assignee picker's roster: active `STAFF`/`ADMIN` of the caller's own institution. Deliberately not `GET /users?role=STAFF` — `/users` is the ADMIN-only management collection, so a desk user would get a 403 and the picker would render a single dead "Unassigned" option.

`GET /tickets/metrics` returns:
```json
{
  "total": 0, "open": 0, "inProgress": 0, "pendingStudent": 0, "resolved": 0, "closed": 0,
  "slaBreached": 0, "unassigned": 0,
  "avgResolutionHours": 0, "avgFirstReplyHours": 0, "avgRating": 0,
  "byCategory": [{ "categoryId": "", "name": "", "count": 0 }],
  "byPriority": [{ "priority": "HIGH", "count": 0 }],
  "trend": [{ "date": "2026-12-01", "created": 0, "resolved": 0 }]
}
```

### Announcements — `/announcements`
`GET /announcements?status=&audience=&departmentId=&search=&page=&pageSize=` (STUDENT sees PUBLISHED only)
`GET /announcements/:id` → one announcement with `department` and `author`
  - Same visibility rule as the list. The tenant filter is part of the query, so a DRAFT, an expired announcement and another institution's row all return the same 404 to a STUDENT — the endpoint cannot be used to enumerate which ids exist.
`POST /announcements` `{ title, body, audience?, departmentId?, isPinned?, expiresAt?, status? }` (STAFF+)
`PATCH /announcements/:id` · `DELETE /announcements/:id` (soft) · `POST /announcements/:id/restore`
`POST /announcements/:id/publish` → sets `status=PUBLISHED`, `publishedAt=now`
`POST /announcements/:id/archive`

### Knowledge base — `/kb`
`GET /kb?categoryId=&search=&page=&pageSize=` · `GET /kb/:slug` (increments `views`)
`POST /kb` `{ title, body, categoryId?, excerpt?, isPublished? }` (STAFF+) — slug auto-derived, must stay unique per institution
`PATCH /kb/:id` · `DELETE /kb/:id` (soft) · `POST /kb/:id/restore`

### Notifications — `/notifications`
`GET /notifications?unreadOnly=&page=&pageSize=` · `POST /notifications/:id/read` · `POST /notifications/read-all` · `GET /notifications/unread-count`

### Public (no auth) — `/public`
`POST /public/contact` `{ name, email, institutionName?, role?, message }` → `201 { id }` (rate limited, honeypot field `website` must be empty)
`GET /public/stats` → `{ institutions, ticketsResolved, avgResolutionHours, satisfaction }` (aggregated, non-identifying)
`GET /health` → `{ status: "ok", uptime, version, db: "up" }`

## 4. Ticket state machine

```
OPEN ──assign/ack──▶ IN_PROGRESS ──need info──▶ PENDING_STUDENT
  │                       │                          │
  │                       └──────resolve─────▶ RESOLVED ◀─┘
  │                                              │  ▲
  └──────────────resolve─────────────────────────┘  └─ reopen (student, within 7 days) ─▶ OPEN
RESOLVED ──7 days or explicit close──▶ CLOSED (terminal)
```
Every transition writes a `TicketEvent` row and, where relevant, a `Notification`.

## 5. Design tokens (must match `apps/web/src/app/globals.css`)

Academic, calm, high-contrast. Navy for authority, teal for "resolved/success",
amber and red reserved for priority/SLA so they never lose meaning.

```
brand  (academic blue)  50 #EEF4FC  100 #D8E5F7  200 #B0C9EE  300 #7FA6E0
                        400 #4C7ECD  500 #2A5FB3  600 #0E4C92  700 #0B3C74
                        800 #0A2E58  900 #08223F  950 #05152A
accent (teal)           500 #00B39A  600 #00917E  700 #00705F
ink                     #0B1220        muted #5A6B82     line #E3E9F2
canvas                  #F6F8FB        surface #FFFFFF
warn #F59E0B  danger #DC2626  success #00B39A  info #2563EB  violet #7C3AED
```

Priority → colour: `LOW` slate, `MEDIUM` brand, `HIGH` amber, `URGENT` danger.
Status → colour: `OPEN` info, `IN_PROGRESS` violet, `PENDING_STUDENT` amber,
`RESOLVED` success, `CLOSED` slate.

Type: `Inter` (UI/body) + `Fraunces` (marketing display headings only).
Radius: cards `14px`, controls `10px`, pills `999px`.
Shadow: `--cd-shadow-sm 0 1px 2px rgba(11,18,32,.06)`, `--cd-shadow-md 0 8px 24px -12px rgba(11,18,32,.18)`, `--cd-shadow-lg 0 24px 60px -24px rgba(11,18,32,.28)`.
Custom scrollbars are required (thin, `line`-coloured track, `brand-200` thumb).
Focus ring: `2px solid var(--cd-brand-500)` offset `2px` — never remove outlines without a replacement.

## 6. File ownership (avoids merge conflicts between workstreams)

| Area | Owner | Paths |
| ---- | ----- | ----- |
| Design foundation | core | `apps/web/src/app/globals.css`, `apps/web/tailwind.config.ts`, `apps/web/src/components/ui/**`, `apps/web/src/lib/format.ts` |
| Marketing site | web-marketing | `apps/web/src/app/(site)/**`, `apps/web/src/app/layout.tsx`, `apps/web/src/components/site/**` |
| Portal app | web-portal | `apps/web/src/app/(portal)/**`, `apps/web/src/app/login/**`, `apps/web/src/app/signup/**`, `apps/web/src/components/portal/**`, `apps/web/src/lib/api/**`, `apps/web/src/lib/auth/**` |
| API | api | `apps/api/**` |
| Infra | core | `docker-compose*.yml`, `infra/**`, `scripts/**`, root configs |

Nobody edits outside their row. Shared needs go through `src/components/ui/**`
and `src/lib/format.ts`; if something is missing, add it there rather than
inlining a one-off component in a page.

## 7. Environment variables

```
# shared
NODE_ENV, APP_URL, DOMAIN
# api
DATABASE_URL=postgresql://campusdesk:<pw>@db:5432/campusdesk
JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, JWT_ACCESS_TTL=15m, JWT_REFRESH_TTL_DAYS=30
PORT=4000, UPLOAD_DIR=/var/lib/campusdesk/uploads, MAX_UPLOAD_MB=10
CORS_ORIGIN=https://campusdesk.eu
SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM   (all optional; app must work without them)
SEED_DEMO=true|false
# web
NEXT_PUBLIC_API_URL=https://campusdesk.eu/api/v1   (browser-side)
API_INTERNAL_URL=http://api:4000/api/v1            (server-side, inside compose)
# db
POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB
```

## 8. Definition of done

- `docker compose up` brings up db + api + web + proxy with HTTPS locally.
- Signup → login → raise ticket → staff reply → resolve → rate works end to end.
- All four test tiers pass: smoke, unit, functional (API e2e), UAT (browser-level flow).
- Seeded demo data is believable (real-sounding students, staff, departments,
  categories, ~40 tickets across statuses, announcements, KB articles).
- No secrets committed. `.env` is gitignored; `.env.example` is committed.
