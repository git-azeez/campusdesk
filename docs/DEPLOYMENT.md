# CampusDesk — deployment runbook (GCP, $0/month)

Target: one `e2-micro` VM, Docker Compose, Caddy for TLS, domain `campusdesk.eu`.

Everything here is scripted. The manual steps are only DNS and the Google Cloud
console choices that cannot be safely automated.

---

## 0. Prerequisites

```bash
gcloud --version                      # CLI installed
gcloud auth login                     # authenticated
gcloud config set project <PROJECT>   # project selected
gcloud billing accounts list          # billing enabled (required even for free tier)
```

You need the **domain's DNS control panel** open. campusdesk.eu is already
purchased; the registrar is wherever you bought it.

---

## 1. Create the VM and firewall

```bash
cd campusdesk
./infra/gcp/setup-vm.sh
```

What it does:

| Resource | Value | Notes |
| -------- | ----- | ----- |
| VM | `campusdesk-vm`, `e2-micro`, `us-west1-a` | Always Free region — **must** be `us-west1`, `us-central1` or `us-east1` to stay $0 |
| Disk | 30 GB `pd-standard` | The free allowance. `pd-balanced` is **not** free |
| Image | Ubuntu 24.04 LTS amd64 | |
| Tags | `campusdesk`, `http-server`, `https-server` | |
| OS Login | enabled | No static SSH keys to rotate |
| `campusdesk-http` | allow tcp:80 from 0.0.0.0/0 | ACME challenge + redirect |
| `campusdesk-https` | allow tcp:443 from 0.0.0.0/0 | |
| `campusdesk-ssh` | allow tcp:22 from `35.235.240.0/20` | Google's IAP range only — port 22 is never public |
| `campusdesk-deny-internal` | DENY tcp:3000,4000,5432 priority 900 | Defence in depth behind the compose loopback binds |

It writes the external IP to `infra/gcp/.vm-ip` and prints the next steps.

To open SSH to your own IP instead of IAP:
```bash
SSH_SOURCE_RANGE="$(curl -s https://api.ipify.org)/32" ./infra/gcp/setup-vm.sh
```

Tear everything down:
```bash
./infra/gcp/setup-vm.sh --destroy
```

---

## 2. Point DNS at the VM

In your registrar's control panel for **campusdesk.eu**:

| Type | Name | Value | TTL |
| ---- | ---- | ----- | --- |
| A | `@` | `<the IP from setup-vm.sh>` | 300 |
| A | `www` | `<the same IP>` | 300 |

Optional but recommended:

| Type | Name | Value | Purpose |
| ---- | ---- | ----- | ------- |
| MX | `@` | your mail provider | Only if you want email on the domain |
| TXT | `@` | `v=spf1 ...` | Sender policy, required before sending mail |
| CAA | `@` | `0 issue "letsencrypt.org"` | Restrict who can issue certs for your domain |

**Do not continue until DNS resolves**, or Caddy's Let's Encrypt challenge fails:

```bash
dig +short campusdesk.eu          # must print the VM IP
dig +short www.campusdesk.eu
```

Propagation is usually under 5 minutes with TTL 300, but can take up to 48 h if
the previous record had a long TTL.

---

## 3. Bootstrap the VM

```bash
./infra/gcp/bootstrap-remote.sh
```

Runs `infra/gcp/bootstrap.sh` on the VM over the IAP tunnel:

1. **2 GB swapfile** — non-negotiable on 1 GB RAM. `next build` alone exceeds
   physical memory. `vm.swappiness=10` keeps it as an emergency valve.
2. **Docker Engine + Compose plugin** from Docker's official apt repo.
3. **Hardening** — `ufw` (22/80/443 only), `fail2ban`, `unattended-upgrades`,
   and `sshd_config.d/99-campusdesk.conf` with `PasswordAuthentication no`,
   `PermitRootLogin no`, `MaxAuthTries 3`.
4. **`campusdesk` system user** + `/opt/campusdesk` and `/var/lib/campusdesk/uploads`.
5. **Weekly `docker system prune` cron** — the #1 killer of a 30 GB disk is
   accumulated dangling images. This reclaims them every Sunday 04:00.

Re-run any time; it is idempotent.

---

## 4. Prepare production secrets

```bash
cp .env.example .env.production
openssl rand -hex 32   # POSTGRES_PASSWORD
openssl rand -hex 32   # JWT_ACCESS_SECRET
openssl rand -hex 32   # JWT_REFRESH_SECRET
openssl rand -hex 32   # INTERNAL_TOKEN  (guards /internal/sla-sweep)
openssl rand -hex 12   # SUPER_ADMIN_PASSWORD
```

In `.env.production` set at minimum:

```dotenv
NODE_ENV=production
DOMAIN=campusdesk.eu
APP_URL=https://campusdesk.eu
CORS_ORIGIN=https://campusdesk.eu
NEXT_PUBLIC_API_URL=https://campusdesk.eu/api/v1
API_INTERNAL_URL=http://api:4000/api/v1
POSTGRES_PASSWORD=<generated>
JWT_ACCESS_SECRET=<generated>
JWT_REFRESH_SECRET=<generated>      # must differ from the access secret
INTERNAL_TOKEN=<generated>
SUPER_ADMIN_EMAIL=you@campusdesk.eu
SUPER_ADMIN_PASSWORD=<generated>
SEED_DEMO=false                     # true only if you want demo data on the box
```

`NEXT_PUBLIC_API_URL` is **baked into the client bundle at build time** — it must
be the public `https://campusdesk.eu/api/v1`, not the internal `http://api:4000`.
`API_INTERNAL_URL` is the opposite: server-side only, inside the compose network.

`.env.production` is gitignored. `deploy.sh` refuses to run if any secret is
empty, under 16 characters, or still holds a template value like `change-me`.

---

## 5. Deploy

```bash
./infra/gcp/deploy.sh
```

It checks DNS, rsyncs the source (excluding `node_modules`, `.next`, `.git`,
`.env*`), copies `.env.production` to `.env` on the VM, then builds and starts:

```bash
docker compose --env-file .env \
  -f docker-compose.yml -f docker-compose.prod.yml \
  --profile proxy up -d --build
```

Expect **5–10 minutes** — images build on the VM (no registry, $0) and the
Next.js build swaps heavily on 1 GB RAM. Caddy obtains the certificate on first
start; if DNS is correct you will see HTTPS immediately.

Other modes:

```bash
./infra/gcp/deploy.sh --logs       # tail production logs
./infra/gcp/deploy.sh --migrate    # DESTRUCTIVE: wipes the db volume, then deploys
```

---

## 6. Verify

```bash
curl -I https://campusdesk.eu                       # 200 + HSTS header
curl -s https://campusdesk.eu/health | jq           # {"status":"ok","db":"up"}
echo | openssl s_client -servername campusdesk.eu -connect campusdesk.eu:443 2>/dev/null \
  | openssl x509 -noout -issuer -dates              # Let's Encrypt, not expired
curl -I http://campusdesk.eu                        # 308 redirect to https
BASE_URL=https://campusdesk.eu WEB_URL=https://campusdesk.eu ./scripts/smoke.sh
```

The smoke test creates a throwaway tenant and runs the full lifecycle — signup,
login, RBAC denials, ticket create/resolve/rate, delete + undo, cross-tenant
isolation, validation rejection and the contact honeypot — then exits non-zero
on any failure. **Run it after every deploy.**

Then in a browser: sign up at `https://campusdesk.eu/signup`, raise a ticket,
resolve it as staff, and rate it as the student.

---

## 7. Backups

Backups are **automated**. `bootstrap.sh` installs `/etc/cron.d/campusdesk-backup`,
which runs `infra/gcp/backup.sh` every night at 03:15 UTC:

1. `pg_dump -Fc` into `/var/backups/campusdesk/campusdesk-<UTC stamp>.dump`
2. **Verifies the archive** with `pg_restore --list` — a dump that cannot be
   listed is not a backup, and the script fails loudly rather than silently
   keeping a corrupt file
3. Copies off-box to `gs://$BACKUP_BUCKET/db/` when `BACKUP_BUCKET` is set
4. Prunes local dumps older than 30 days
5. Warns if the root filesystem passes 85%, so backups can never be the thing
   that fills the disk and kills the app

This is what makes the **RPO 24 hours** statement on the security page true.

### Enable the off-box copy (do this)

A local-only backup dies with the VM disk. The off-box copy costs about a cent
a month for a database this size, which is the one place where spending almost
nothing is clearly worth it:

```bash
# Region-separate from compute, so one regional incident cannot take both.
gcloud storage buckets create gs://campusdesk-backups-eu \
  --location=europe-west1 --default-storage-class=NEARLINE \
  --uniform-bucket-level-access

# Retention is handled by a lifecycle rule rather than by the script guessing.
gcloud storage buckets update gs://campusdesk-backups-eu --retention-period=35d

# The VM's service account needs write access to that one bucket only.
VM_SA=$(gcloud compute instances describe campusdesk-vm --zone=us-west1-a \
  --format='value(serviceAccounts[0].email)')
gcloud storage buckets add-iam-policy-binding gs://campusdesk-backups-eu \
  --member="serviceAccount:${VM_SA}" --role=roles/storage.objectCreator
```

Then add to `.env.production` and redeploy:

```dotenv
BACKUP_BUCKET=campusdesk-backups-eu
```

Until that is set, the script logs `WARN BACKUP_BUCKET is empty — backups are
LOCAL ONLY` on every run, so the gap is visible in `/var/backups/campusdesk/backup.log`.

### Run or inspect a backup manually

```bash
gcloud compute ssh campusdesk-vm --zone=us-west1-a --tunnel-through-iap --quiet \
  --command="sudo /opt/campusdesk/src/infra/gcp/backup.sh && tail -20 /var/backups/campusdesk/backup.log"
```

### Restore

```bash
# Pull the newest dump to your laptop
gcloud compute ssh campusdesk-vm --zone=us-west1-a --tunnel-through-iap --quiet \
  --command="ls -1t /var/backups/campusdesk/*.dump | head -1"
gcloud compute scp campusdesk-vm:/var/backups/campusdesk/<file>.dump ./ \
  --zone=us-west1-a --tunnel-through-iap

# Restore it (from the VM, or from a dump you copied back)
gcloud compute scp ./<file>.dump campusdesk-vm:/tmp/ --zone=us-west1-a --tunnel-through-iap
gcloud compute ssh campusdesk-vm --zone=us-west1-a --tunnel-through-iap --quiet \
  --command="cd /opt/campusdesk/src && sudo docker compose exec -T db \
             pg_restore -U campusdesk -d campusdesk --clean --if-exists < /tmp/<file>.dump"
```

**Test a restore before you need one.** An untested backup is a hypothesis — and
the security page tells your customers you rehearse this quarterly, so actually
do it. A drill is: take a dump, restore it into a scratch database
(`campusdesk_drill`), and confirm the ticket count matches. Record the date and
result; that record is the evidence behind the claim.

```bash
# Quarterly drill, on the VM
sudo docker compose exec -T db createdb -U campusdesk campusdesk_drill
sudo docker compose exec -T db pg_restore -U campusdesk -d campusdesk_drill \
  < /var/backups/campusdesk/$(ls -1t /var/backups/campusdesk | head -1)
sudo docker compose exec -T db psql -U campusdesk -d campusdesk_drill \
  -c 'select count(*) from tickets;'
sudo docker compose exec -T db dropdb -U campusdesk campusdesk_drill
```

---

## 8. Upgrades

```bash
git pull                                  # or re-sync from your laptop
./infra/gcp/deploy.sh
```

`deploy.sh` rebuilds changed images and recreates only those containers.
Migrations run automatically via `prisma migrate deploy` in the API entrypoint.
Downtime is a few seconds per service.

For a zero-downtime upgrade you would need a second VM and a load balancer,
which is not free. At this scale, deploy in a low-traffic window.

Rollback: images are tagged by digest in the local Docker cache, so
`docker compose up -d` after checking out the previous commit restores it.
Take a `pg_dump` before any deploy that includes a migration.

---

## 9. Operations

```bash
# SSH
gcloud compute ssh campusdesk-vm --zone=us-west1-a --tunnel-through-iap

# Logs
cd /opt/campusdesk/src
sudo docker compose --profile proxy logs -f api
sudo docker compose --profile proxy logs --tail=200 web

# Resource pressure (do this monthly)
free -h && df -h / && sudo docker system df

# Restart one service
sudo docker compose restart api

# Full stop (data survives in volumes)
sudo docker compose --profile proxy down
```

Alerting at $0: GCP's free tier includes basic VM metrics. Set a Cloud
Monitoring alert on **CPU utilisation > 90% for 5 minutes** and on
**instance uptime** (catches reboots). UptimeRobot's free plan will ping
`https://campusdesk.eu/health` every 5 minutes and email you.

---

## 10. Cost reality check

| Item | Monthly |
| ---- | ------- |
| e2-micro, us-west1-a, 1 per project | **$0** (Always Free) |
| 30 GB pd-standard | **$0** (Always Free) |
| External IP on a running VM | **$0** |
| Egress, 1 GB/mo | **$0** (Always Free) |
| Let's Encrypt certificate | **$0** |
| Cloud Monitoring basic metrics | **$0** |
| Off-box backup in Cloud Storage (~1 GB) | ~$0.01 |
| **Total** | **~$0** |

Ways this stops being free — check before you trigger any of them:

- **Moving to `europe-*`** for lower latency to EU users: ~$7–9/month. Always
  Free compute does not exist in European regions.
- **A second VM / a second e2-micro** in the same project: the free allowance is
  one instance.
- **Upgrading to e2-small** (2 GB RAM) for headroom: ~$7/month, plus disk.
- **A static IP detached from a running VM**: charged while idle.
- **Exceeding 1 GB/mo egress**: ~$0.12/GB. A text-heavy portal for a few
  thousand students stays well inside this; serving large video does not.
- **Cloud SQL instead of self-hosted Postgres**: ~$10–30/month. Do not switch
  unless you have a HA requirement and a budget.

Confirm your own usage at any time:
```bash
gcloud billing accounts list
gcloud billing budgets list --billing-account=<ACCOUNT_ID>
```
Set a **budget alert at $1** so an accidental paid resource emails you the same day.

---

## Troubleshooting

| Symptom | Cause | Fix |
| ------- | ----- | --- |
| Caddy logs `unable to solve challenge` | DNS not propagated, or :80 blocked | `dig +short campusdesk.eu` must equal the VM IP; check the `campusdesk-http` rule |
| `502 Bad Gateway` from Caddy | api or web container is down | `docker compose ps`, then `logs api` |
| API exits with `P1001: Can't reach database server` | db not healthy yet | `docker compose logs db`; the api has `depends_on: service_healthy`, so a crash loop usually means bad credentials in `.env` |
| VM unreachable, disk 100% | Image/volume accumulation | `sudo docker system prune -af --volumes=false` — never prune volumes, that is the database |
| Build killed with `signal: killed` | OOM during `next build` | Confirm swap is active: `free -h`. If not, re-run `bootstrap.sh` |
| Browser shows the marketing site but the portal cannot reach the API | `NEXT_PUBLIC_API_URL` baked as `localhost` or the internal hostname | It must be `https://campusdesk.eu/api/v1`; fix `.env.production` and redeploy (it is a build-time arg) |
| Login works, then every request 401s | Clock skew or a mismatched `JWT_ACCESS_SECRET` between deploys | `sudo timedatectl`; regenerate secrets once and keep them stable |
| Certificate renews failing after 60 days | Port 80 closed or Caddy data volume lost | Verify `campusdesk-http`; `docker volume ls \| grep caddy` |
