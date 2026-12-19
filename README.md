# CampusDesk

**campusdesk.eu** — a multi-tenant student services desk for educational institutions.

Students raise tickets about syllabus, exams, topics, results, fees, accommodation,
admissions, library and IT. Staff triage, assign and resolve them against SLAs.
Administrators publish announcements, maintain a self-service knowledge base and
read reporting. One deployment serves many institutions, each isolated by tenant.

Built to run on a **single GCP `e2-micro` VM in the Always Free tier** with
automatic HTTPS from Let's Encrypt. Two deployment paths are supported and they
differ in price: **path B is $0/month**, with Postgres in a container on the VM;
**path A is roughly USD 30–40/month**, because it uses Cloud SQL, which has no
free tier. Read [Cost](#cost) before you choose.

---

## Stack

| Layer     | Choice                                     | Why                                                        |
| --------- | ------------------------------------------ | ---------------------------------------------------------- |
| Edge      | Caddy 2                                    | Automatic Let's Encrypt TLS + HTTP/3, one static config file |
| Frontend  | Next.js 14 (App Router, standalone output) | SSR marketing pages for SEO, SPA-grade portal behind `/app` |
| API       | NestJS 10                                  | Typed, modular, testable; familiar to any Node team         |
| Data      | PostgreSQL 16 + Prisma 5                   | Relational integrity for tickets/SLAs; migrations in git    |
| Files     | Local Docker volume                        | $0 object storage; swap for GCS when you outgrow one VM     |
| Runtime   | Docker Compose                             | One command to run the whole product                        |

```
Internet → Caddy (:443, TLS) ─┬─ /api/*, /health → NestJS (:4000, 127.0.0.1 only)
                              └─ /*              → Next.js (:3000, 127.0.0.1 only)
                                                   NestJS → PostgreSQL (:5432, 127.0.0.1 only)
```
Only Caddy is reachable from the internet. Postgres, the API and Next bind to
loopback inside the compose network.

That is the local and path-B topology. On path A there is no `db` container at
all: the API reaches Cloud SQL over the VPC's private IP with `sslmode=require`,
and the connection string arrives from Secret Manager. Everything above Caddy is
identical.

## Repository layout

```
campusdesk/
├── apps/
│   ├── api/          NestJS REST API + Prisma schema, migrations, seed, tests
│   └── web/          Next.js: public marketing site + authenticated portal
├── docs/
│   ├── CONTRACT.md      the spec: endpoints, roles, tokens, state machine
│   ├── DEPLOYMENT.md    path B runbook: VM, DNS, TLS, backups, upgrades
│   └── GCP-TERRAFORM.md path A runbook: cost, Terraform, Cloud Build
├── infra/
│   ├── caddy/        Caddyfile (TLS, headers, routing, compression)
│   ├── gcp/          setup-vm.sh, bootstrap*.sh, deploy.sh, backup.sh
│   └── terraform/    VPC, Cloud SQL, VM, Secret Manager, Cloud Build
├── scripts/smoke.sh  end-to-end HTTP smoke test against any environment
├── cloudbuild.yaml          path A: push to main → test, build, deploy, smoke
├── cloudbuild.preview.yaml  path A: pull request → tests only, deploys nothing
├── cloudbuild.deploy.yaml   path A: manual redeploy of an immutable tag (rollback)
├── docker-compose.yml       db + api + web (+ proxy behind a profile)
├── docker-compose.prod.yml  memory caps, restart policy, log rotation
└── docker-compose.gcp.yml   path A: api + web + proxy, database in Cloud SQL
```

## Quick start (local)

Requires Docker and Node 20+.

```bash
cp .env.example .env
# then edit .env: set POSTGRES_PASSWORD, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET
#   generate each with: openssl rand -hex 32

docker compose up -d db                      # PostgreSQL on localhost:5432
npm run setup                                # install api + web dependencies

cd apps/api
npx prisma migrate dev                       # applies the committed init migration
npm run prisma:seed                          # seed the demo institution
cd ../..

npm run dev                                  # API :4000 + web :3000
```

- Marketing site: <http://localhost:3000>
- Portal: <http://localhost:3000/login>
- API health: <http://localhost:4000/health>
- Swagger: <http://localhost:4000/api/docs>

Seeded demo institution **Northfield University** (slug `northfield`) with 46
tickets across every status, announcements and KB articles. The seed script
prints every demo credential when it finishes.

## Using the product

Sign in at <http://localhost:3000/login>. The login form lists the demo accounts
itself, so you never have to look them up. The institution code for all three is
`northfield`.

| Role    | Email                              | Password         |
| ------- | ---------------------------------- | ---------------- |
| Admin   | `alice.kamau@northfield.edu`       | `Northfield2026!` |
| Staff   | `margaret.nyambura@northfield.edu` | `Northfield2026!` |
| Student | `amara.okafor@student.northfield.edu` | `Northfield2026!` |

A fourth account, the cross-institution `SUPER_ADMIN` (`owner@campusdesk.eu`),
takes its password from `SUPER_ADMIN_PASSWORD` in `.env` rather than from the
seed — it is the platform owner, not part of any institution.

What each role can do:

- **Student** — raise a ticket (title, description, category, priority, optional
  attachments), comment on it, rate it once it is resolved, reopen it within
  7 days, and read published announcements plus the knowledge base.
- **Staff** — claim and assign tickets, move them through
  OPEN → IN_PROGRESS → PENDING_STUDENT → RESOLVED → CLOSED, set priority and due
  date, add internal notes a student never sees, draft and publish announcements,
  and write KB articles.
- **Admin** — everything staff can, plus users, categories, departments,
  institution branding, and the reporting dashboard.

The loop worth walking once, because it is exactly what the UAT suite drives:

1. As the **student**, raise a ticket. You get a public reference such as
   `CD-2026-00042`.
2. As **staff**, open it, reply, then set Status to Resolved.
3. Back as the **student**, rate it 1–5. Only the ticket's author can rate, and
   only once it is resolved or closed.
4. As **staff**, delete it. An **Undo** button appears; restoring it writes both
   halves of the round trip to the ticket's audit trail.
5. As **staff**, publish an announcement. It reaches the student's feed
   immediately. Drafts never do.

Every list has live search, filtering and sorting, and every destructive action
is a soft delete with a `POST /:resource/:id/restore` behind it — that is what
makes Undo possible without resurrecting the wrong row.

## Full stack in Docker (production-shaped)

```bash
docker compose build
docker compose --profile proxy up -d
```

Caddy serves only the hostnames it is configured for — there is no default site —
so how you reach it depends on `DOMAIN`:

```bash
# Purely local. Caddy issues its own locally-trusted certificate for localhost.
DOMAIN=localhost docker compose --profile proxy up -d
curl -k https://localhost/health

# Real domain. Needs campusdesk.eu resolving to this machine so Caddy can obtain
# a Let's Encrypt certificate; --resolve forces the name onto loopback to test.
curl -k --resolve campusdesk.eu:443:127.0.0.1 https://campusdesk.eu/health
```

`docker-compose.prod.yml` adds the memory caps that make this fit in 1 GB of RAM:

```bash
npm run docker:prod     # compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

## Deploying to GCP

Two supported topologies. Pick one; they share the same images and `Caddyfile`.

### A. Managed — Terraform + Cloud SQL + Cloud Build

Everything as code. `terraform apply` creates the VPC, private-IP Cloud SQL,
Shielded VM, Secret Manager entries, backup bucket and Artifact Registry; Cloud
Build then deploys on every push to `main` and runs the smoke suite against the
live site. Full runbook: **[docs/GCP-TERRAFORM.md](docs/GCP-TERRAFORM.md)**.

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars && $EDITOR terraform.tfvars
terraform init && terraform plan -out=tf.plan && terraform apply tf.plan
```

**This path costs roughly USD 30–40/month**, almost entirely Cloud SQL
(`db-g1-small`, which has no free tier). The breakdown, and how to reduce it, is
in [docs/GCP-TERRAFORM.md §1](docs/GCP-TERRAFORM.md#1-what-this-costs).

Pipelines:

| Config | Trigger | Effect |
| --- | --- | --- |
| `cloudbuild.yaml` | push to `main` | test → build → push → deploy → smoke |
| `cloudbuild.preview.yaml` | pull request | lint, typecheck, unit + e2e. Deploys nothing |
| `cloudbuild.deploy.yaml` | manual | deploy an existing immutable tag — the rollback path |

### B. Zero-cost — self-hosted Postgres, build on the VM

See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** for the full runbook: VM
creation, firewall, DNS, TLS, backups, upgrades and the cost breakdown.

```bash
./infra/gcp/setup-vm.sh            # create VM + firewall rules, print the IP
./infra/gcp/bootstrap-remote.sh    # install Docker, 2 GB swap, hardening
./infra/gcp/deploy.sh              # sync source, build images on the VM, start
BASE_URL=https://campusdesk.eu WEB_URL=https://campusdesk.eu ./scripts/smoke.sh
```

This is the **$0/month** path: Postgres runs in a container, images build on the
VM, and nightly `pg_dump`s go to a Cloud Storage bucket (~$0.01). You own
backups, patching and recovery yourself.

## Tests

Four tiers — smoke, unit, functional, UAT — all runnable from the repo root. The
functional tier is split across two suites because the API and the web app have
different runtimes. `test:unit` and `test:web` overlap by design: the web suite
is a single vitest project, so `test:web` re-runs the same 219 tests with a
different reporter:

| Tier                | Command                | What it proves                                              |
| ------------------- | ---------------------- | ----------------------------------------------------------- |
| Smoke               | `npm run test:smoke`   | A live deployment answers: signup → ticket → resolve → undo  |
| Unit                | `npm run test:unit`    | API logic (SLA maths, ref generation, token rotation, guards) and web helpers |
| Functional (API)    | `npm run test:api`     | Real HTTP against real Postgres: RBAC, tenant isolation, lifecycle |
| Functional (web)    | `npm run test:web`     | Component and API-client behaviour in jsdom                  |
| UAT                 | `npm run test:uat`     | Playwright drives the whole product loop in a browser        |

```bash
npm test          # unit (api + web) + functional api + functional web
npm run lint      # eslint across both apps
npm run build     # production build of both apps

# Smoke needs a running deployment. It appends /api/v1 to BASE_URL itself, so
# pass the origin only.
BASE_URL=http://localhost:4000 WEB_URL=http://localhost:3000 npm run test:smoke

# UAT: install the browser once, then run
cd apps/web && npx playwright install chromium && npm run test:uat
```

Last full run: **smoke 51/51, API unit 36, API e2e 37, web 219** with
`tsc --noEmit` clean, **UAT 8/8**. A regression shows up as one of those numbers
no longer matching. The UAT counts were produced against a production build
(`npm run build` then `next start`), not the dev server.

## Security posture

- Passwords hashed with bcrypt (10 rounds); never logged, never returned.
- 15-minute JWT access tokens held **in memory only** in the browser.
- 30-day opaque refresh tokens in **httpOnly, SameSite=Lax cookies**, stored
  server-side as SHA-256 hashes, rotated on use, with reuse detection that
  revokes every session for the user.
- Tenant isolation enforced in the service layer: `institutionId` comes only
  from the verified token. Cross-tenant reads return **404**, not 403, so
  resource existence is not leaked.
- `ValidationPipe` with `whitelist` + `forbidNonWhitelisted` — a client cannot
  smuggle `role` or `institutionId` into a create/update body.
- Rate limiting globally at 120 req/min per IP per route. `signup`, `login` and
  `change-password` are tightened to 10/min as a credential-stuffing defence and
  `/public/contact` to 3 per 10 min. `/auth/refresh` and `/auth/me` deliberately
  stay at the global limit: the browser calls them automatically on every page
  load and after every 401, so throttling them signs users out for simply having
  the app open.
- A throttle is never mistaken for an expired session. The auth proxy clears the
  refresh cookie only on the API's own 401/403; a 429, an upstream 5xx or an
  unreachable API all pass through with the cookie intact and the client retries.
- Helmet, HSTS with preload, `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, COOP.
- Uploads: 10 MB cap, MIME allowlist, randomised filenames, streamed back only
  after a tenant + ownership check.
- SSH via Identity-Aware Proxy; port 22 is never open to `0.0.0.0/0`. A DENY
  rule blocks 3000/4000/5432 from outside even if a compose port is exposed.
- No secrets in git. `.env` and `.env.production` are gitignored; `deploy.sh`
  refuses to run if a secret still holds its template value.

## Cost

| Item                                        | Cost      |
| ------------------------------------------- | --------- |
| e2-micro (2 shared vCPU, 1 GB) us-west1-a   | $0 (Always Free, 1 per project) |
| 30 GB pd-standard boot disk                 | $0 (Always Free allowance)      |
| External IP attached to a running VM        | $0        |
| Egress to browsers                          | $0 (Always Free 1 GB/mo; typical traffic for a university portal is under this) |
| Domain campusdesk.eu                        | already purchased               |
| TLS certificate                             | $0 (Let's Encrypt via Caddy)    |
| **Total — path B (self-hosted Postgres)**   | **$0/month**                    |

If you take **path A** instead (Terraform + Cloud SQL), add:

| Item                                        | Cost      |
| ------------------------------------------- | --------- |
| Cloud SQL `db-g1-small` + 10 GB SSD          | ~$27/month |
| Cloud SQL backups beyond the free allowance  | ~$0–1     |
| Artifact Registry beyond 0.5 GB              | ~$0–2     |
| Cloud Build beyond 200 min/day               | ~$0–3     |
| **Total — path A**                           | **~$30–40/month** |

Two caveats worth knowing before you commit:

1. **Always Free compute exists only in `us-west1`, `us-central1` and `us-east1`.**
   There is no free tier in `europe-*`. Serving an EU audience from a US region
   adds ~80–100 ms of latency. Moving to `europe-west1` costs roughly **$7–9/month**
   for e2-small + disk + egress. The scripts default to the free region; change
   `REGION`/`ZONE` in `infra/gcp/setup-vm.sh` if you decide to pay.
2. **1 GB RAM is tight.** The compose prod overrides cap Postgres at 256 MB, the
   API at 320 MB, Next at 280 MB and Caddy at 96 MB, and `bootstrap.sh` adds a
   2 GB swapfile. `next build` on the VM will use that swap and take 5–10 minutes.
   This is the price of $0; it works, it is just not fast.

## Known limitations (deliberate, not accidental)

- **No email delivery by default.** `SMTP_HOST` is empty, so notifications are
  in-app only and the mailer logs instead of sending. Point it at any SMTP
  provider when you have one.
- **Single VM, single region, no HA.** One machine failing means downtime.
  Backups in `docs/DEPLOYMENT.md` are your recovery path, not replication.
- **SLA breach is evaluated lazily on read** plus a manual/scheduled
  `POST /internal/sla-sweep` (guarded by `X-Internal-Token`). There is no
  background scheduler dependency in the image; cron the sweep.
- **No global search across tickets, KB and announcements** — each list has its
  own search. Add Postgres full-text search when the data volume justifies it.
- **Attachments live on the VM's Docker volume.** Fine at this scale; move to
  Cloud Storage (free 5 GB) before you store anything you cannot afford to lose.
- **Terraform has been validated, not applied.** `terraform validate` passes on
  the whole configuration. It has not been run against a real GCP project, so
  provider-level quota or permission surprises are possible on the first apply.
- **`cloudbuild.yaml` has not been executed end to end.** The stage graph, image
  names and substitutions are consistent with the Terraform outputs, but no
  build has run in Cloud Build yet. The GitHub App that triggers it is not
  installed either.
- **Terraform state is local until you uncomment the GCS backend.** The
  `backend "gcs"` block in `infra/terraform/versions.tf` is commented out because
  the bucket has to exist first. State holds every resource id and the Cloud SQL
  instance name, so bootstrap the bucket (`docs/GCP-TERRAFORM.md` §2) and
  uncomment it before the first real apply.
- **The edge has been validated, not exercised.** `caddy validate` passes with no
  warnings and host matching was confirmed in a container, but no Let's Encrypt
  certificate has been issued for campusdesk.eu and the full
  `--profile proxy` stack has not served real traffic. It binds 80/443, so it was
  verified by configuration rather than by running it.
- **Docker images build, and nothing else has been asserted about them.** Both
  images were built and the API image inspected (no `.env`, correct `/app`), but
  neither has been run as a container against a database.
