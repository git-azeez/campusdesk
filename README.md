# CampusDesk

**campusdesk.eu** — a multi-tenant student services desk for educational institutions.

Students raise tickets about syllabus, exams, topics, results, fees, accommodation,
admissions, library and IT. Staff triage, assign and resolve them against SLAs.
Administrators publish announcements, maintain a self-service knowledge base and
read reporting. One deployment serves many institutions, each isolated by tenant.

**Production topology.** The web and API tiers run on a **GCP `e2-micro`
instance** in the Always Free tier, inside a **Managed Instance Group** of
`target_size = 1` — scaling out is a one-line change, and the group's stateful
boot disk keeps uploads, the rendered `.env` and the deploy markers across
instance recreation. The instances have **no external IP** — a **global
external Application Load Balancer** holds the only public IP, terminates TLS
with a free, auto-renewed **Google-managed certificate**, and forwards plain
HTTP on :80 to the group. **Postgres runs in Cloud SQL**, reachable only over
the VPC's private IP with `sslmode=require`. Caddy on the instances runs
`auto_https off` and serves :80 only — the firewall admits that port from
Google's frontend ranges and nothing else. Cloud Build builds the images on
every push to `main` and deploys by publishing the runtime files to a **GCS
deploy bucket** and flipping `deploy/request.txt` last — a watcher on every
instance polls that object and pulls the files and images over private Google
access, so nothing ever connects into the VMs — then requires every instance
to report through guest attributes and runs the smoke suite against the live
URL.

That costs **roughly USD 65–75/month**: Cloud SQL (~$27, no free tier) plus
the load balancer's two forwarding rules, 80 and 443 (~$36.5) — the breakdown
is in [Cost](#cost). A second topology that runs Postgres in a container on
the same VM is **$0/month** and is documented as
[path B](docs/DEPLOYMENT.md); it is the fallback, not the default, because you
then own replication, patching and recovery yourself.

---

## Stack

| Layer     | Choice                                     | Why                                                        |
| --------- | ------------------------------------------ | ---------------------------------------------------------- |
| Edge      | Caddy 2                                    | Automatic Let's Encrypt TLS, one static config file        |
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
and the connection string arrives from Secret Manager. The edge differs too:
TLS terminates at the global Application Load Balancer with a Google-managed
certificate, and Caddy runs `auto_https off`, serving plain HTTP on `:80` for
the LB alone. Everything behind Caddy is identical.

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
│   ├── caddy/        Caddyfile (headers, routing, compression; plain HTTP :80 on path A)
│   ├── gcp/          setup-vm.sh, bootstrap*.sh, deploy.sh, backup.sh
│   └── terraform/    VPC, Cloud SQL, ALB, MIG, Secret Manager, Cloud Build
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

**Path A is the topology this project deploys.** Path B is kept working and
documented because it costs nothing, but it is the fallback. Both share the same
images and the same `Caddyfile`.

### A. Managed — Terraform + Cloud SQL + Cloud Build (chosen)

What runs where:

| Tier | Host | Notes |
| ---- | ---- | ----- |
| Postgres 16 | **Cloud SQL** | `db-g1-small`, private IP only, no public address, PITR backups 03:00 |
| Ingress | **Global Application Load Balancer** | the only public IP; TLS via a Google-managed certificate, HTTP :80 redirected to HTTPS, backends health-checked on `/health` |
| NestJS API | **MIG instance**, container | `127.0.0.1:4000`, capped at 320 MB |
| Next.js web | **MIG instance**, container | `127.0.0.1:3000`, capped at 280 MB |
| Caddy edge | **MIG instance**, container | plain HTTP `:80` — the only port the LB forwards to, open only to the GFE ranges — capped at 96 MB |

Everything as code. `terraform apply` creates the VPC, the private service
access range Cloud SQL peers into, the instance template and Managed Instance
Group (Shielded VM, stateful boot disk, auto-healing), the global Application
Load Balancer and its Google-managed certificate, Secret Manager entries, the
backup and deploy buckets and Artifact Registry; Cloud Build then deploys on
every push to `main` and runs the smoke suite against the live site. The
instances never build an image — they pull one Cloud Build already tested.
Full runbook: **[docs/GCP-TERRAFORM.md](docs/GCP-TERRAFORM.md)**.

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars && $EDITOR terraform.tfvars
terraform init && terraform plan -out=tf.plan && terraform apply tf.plan
```

Two prerequisites Terraform cannot do for you: connect the repository in the
Cloud Build console so the triggers have a v2 repository to point at
(`docs/GCP-TERRAFORM.md` §3 — until then the triggers are skipped and the manual
submit path deploys), and create the state bucket then uncomment the
`backend "gcs"` block in `infra/terraform/versions.tf` (`docs/GCP-TERRAFORM.md`
§2). If you are applying from Cloud Shell, that state bucket is mandatory rather
than advisable — the session's VM is recycled and local state would be lost with
it.

And the step everyone misses: **`terraform apply` does not deploy the app.** The
trigger fires on a push, so a fresh project has no images and MIG instances with
nothing running. Point DNS at the load balancer's IP first — the Google-managed
certificate cannot even start provisioning until the A records for
`campusdesk.eu` and `www` resolve to it — wait for it to go ACTIVE, then submit
the pipeline once by hand: `terraform output first_deploy_command` prints it
with the substitutions filled in. DNS has to come first because the pipeline's
last stage smokes the live domain and would report red otherwise
(`docs/GCP-TERRAFORM.md` §3–4).

**This path costs roughly USD 65–75/month**: Cloud SQL (`db-g1-small`, which
has no free tier) plus the load balancer's two forwarding rules (the instances
have no external IP, which the org policy forbids). The breakdown, and how to
reduce it, is in [docs/GCP-TERRAFORM.md §1](docs/GCP-TERRAFORM.md#1-what-this-costs).

Pipelines:

| Config | Trigger | Effect |
| --- | --- | --- |
| `cloudbuild.yaml` | push to `main` | test → build → push → deploy → smoke |
| `cloudbuild.preview.yaml` | pull request | lint, typecheck, unit + e2e. Deploys nothing |
| `cloudbuild.deploy.yaml` | manual | deploy an existing immutable tag — the rollback path |

### B. Zero-cost fallback — self-hosted Postgres, build on the VM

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
- SSH via Identity-Aware Proxy where the org allows it (`iap_ssh_enabled`);
  port 22 is never open to `0.0.0.0/0`, and when IAP is gated there is no SSH
  path at all — deploys are pull-based over the VM's own outbound connections.
  A DENY rule blocks 3000/4000/5432 from outside even if a compose port is
  exposed.
- No secrets in git. `.env` and `.env.production` are gitignored; `deploy.sh`
  refuses to run if a secret still holds its template value.

## Cost

Path A, the topology this project deploys:

| Item                                         | Cost      |
| -------------------------------------------- | --------- |
| e2-micro (2 shared vCPU, 1 GB) us-west1-a    | $0 (Always Free, 1 per project; the MIG runs `target_size = 1`) |
| 30 GB pd-standard boot disk                  | $0 (Always Free allowance)      |
| Global static anycast IP on the ALB          | $0 while the forwarding rules run (their hourly fee below covers it) |
| Global Application Load Balancer — two forwarding rules (80 + 443) | ~$36.50/month ($0.025/hr each; the instances have no external IP, org policy forbids one) |
| ALB data processing                          | ~$0.008/GB  |
| Egress to browsers                           | $0 (Always Free 1 GB/mo; typical traffic for a university portal is under this) |
| Cloud SQL `db-g1-small` + 10 GB SSD          | ~$27/month |
| Cloud SQL backups beyond the free allowance  | ~$0–1     |
| Artifact Registry beyond 0.5 GB              | ~$0–2     |
| Cloud Build beyond 200 min/day               | ~$0–3     |
| Domain campusdesk.eu                         | already purchased |
| TLS certificate                              | $0 (Google-managed, issued and auto-renewed by the ALB) |
| **Total — path A**                            | **~$65–75/month** |

Path B is the same stack with Postgres in a container on the VM instead of Cloud
SQL, and with images built on the VM instead of in Cloud Build. Drop the billed
rows — the load balancer, Cloud SQL, the registry and the build minutes — and it
is **$0/month**:

| Item                                        | Cost      |
| ------------------------------------------- | --------- |
| e2-micro + 30 GB boot disk + external IP    | $0 (Always Free) |
| Egress to browsers                          | $0 (Always Free 1 GB/mo) |
| Postgres in a container, `pg_dump` to GCS   | ~$0.01    |
| Domain campusdesk.eu                        | already purchased |
| TLS certificate                             | $0 (Let's Encrypt via Caddy) |
| **Total — path B**                          | **$0/month** |

Three caveats worth knowing before you commit:

1. **Always Free compute exists only in `us-west1`, `us-central1` and `us-east1`.**
   There is no free tier in `europe-*`, and Cloud SQL has no free tier anywhere.
   Serving an EU audience from a US region adds ~80–100 ms of latency; moving the
   VM to `europe-west1` costs roughly **$7–9/month** more. On path A a
   `validation` block in `infra/terraform/variables.tf` rejects any other region,
   so you must delete it deliberately to pay. On path B change `REGION`/`ZONE` in
   `infra/gcp/setup-vm.sh`.
2. **1 GB RAM is tight, and the two paths spend it differently.** On path A the
   VM runs only api (320 MB), web (280 MB) and Caddy (96 MB) — the caps are in
   `docker-compose.gcp.yml` — because Cloud SQL holds the database off-box and
   Cloud Build does the compiling. That leaves ~300 MB for the OS, which is
   comfortable. On path B the same VM also runs Postgres (256 MB) *and* executes
   `next build`, which needs the 2 GB swapfile `infra/gcp/bootstrap.sh` creates
   and takes 5–10 minutes. Both work; path B is the slow one.
3. **Cloud SQL sets `idle_in_transaction_session_timeout` to 60 s**
   (`infra/terraform/cloudsql.tf`) so an abandoned transaction cannot hold the
   instance, and logs any statement slower than 1 s so a runaway query is
   visible before it becomes an outage. Cloud SQL for Postgres does not expose
   `statement_timeout` as a database flag, so a single long statement is bounded
   only by that idle guard. `prisma migrate deploy` runs inside that budget on
   every deploy; a future migration that needs longer than a minute must raise
   the timeout or be applied out of band.

## Known limitations (deliberate, not accidental)

- **No email delivery by default.** `SMTP_HOST` is empty, so notifications are
  in-app only and the mailer logs instead of sending. Point it at any SMTP
  provider when you have one.
- **Single instance, single region, no HA.** The MIG runs `target_size = 1`,
  so one machine failing means downtime until its auto-healing policy
  recreates it (raising `target_size` is a one-line change, but the second
  instance leaves the Always Free tier). On path A the *data* survives that:
  Cloud SQL is a separate instance with PITR backups plus the nightly off-box
  `pg_dump`, and the MIG's stateful boot disk (`delete_rule = NEVER`) keeps
  uploaded attachments and the rendered `.env` across instance recreation, so a
  replaced instance comes back on the current release with no redeploy. On
  path B the database is on the same machine as the app, and
  `docs/DEPLOYMENT.md` backups are your only recovery path. Neither path
  replicates.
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
  build has run in Cloud Build yet, and the repository connection the triggers
  need is not established either.
- **Terraform state is local until you uncomment the GCS backend.** The
  `backend "gcs"` block in `infra/terraform/versions.tf` is commented out because
  the bucket has to exist first. State holds every resource id and the Cloud SQL
  instance name, so bootstrap the bucket (`docs/GCP-TERRAFORM.md` §2) and
  uncomment it before the first real apply.
- **The edge has been validated, not exercised.** `caddy validate` passes with no
  warnings and host matching was confirmed in a container, but no Google-managed
  certificate has been issued for campusdesk.eu (issuance requires the DNS A
  records to point at the load balancer first) and the full `--profile proxy`
  stack has not served real traffic. On path A Caddy binds `:80` only — TLS is
  the ALB's job — so it was verified by configuration rather than by running it.
- **Docker images build, and nothing else has been asserted about them.** Both
  images were built and the API image inspected (no `.env`, correct `/app`), but
  neither has been run as a container against a database.
