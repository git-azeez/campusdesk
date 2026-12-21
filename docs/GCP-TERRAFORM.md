# CampusDesk on GCP — Terraform and Cloud Build

**This is the path campusdesk.eu deploys.** An `e2-micro` instance inside a
**Managed Instance Group** of `target_size = 1` running the web and API
containers, with **Cloud SQL for Postgres** as the database and **Cloud
Build** deploying on every push to `main`. The instances have **no external
IP**: a **global external Application Load Balancer** holds the only public
IP, terminates TLS with a free, auto-renewed **Google-managed certificate**
and forwards plain HTTP on :80 to the group — which also satisfies the org
policy `constraints/compute.vmExternalIpAccess`. The split is deliberate: the
database gets managed backups, point-in-time recovery and a private IP that
never touches the internet, while the instances stay inside the Always Free
tier because they no longer have to host Postgres or compile anything.
Scaling out is a one-line `target_size` change: the ALB backend, the health
check and the pull-based deploy all speak to the group, not to an individual
VM, and the stateful boot disk keeps uploads and the rendered `.env` across
instance recreation.

The zero-cost alternative (self-hosted Postgres in a container, images built on
the VM, no Cloud Build) is in [`DEPLOYMENT.md`](./DEPLOYMENT.md) and `infra/gcp/`.
Both paths serve the same images and the same `Caddyfile`; only the database and
the delivery mechanism differ. Choose it only if ~USD 65–75/month is genuinely
unavailable, because you then own replication, patching and recovery yourself.
Note that path B attaches an external IP directly to the VM, so it will not work
at all in a project where `compute.vmExternalIpAccess` is org-enforced.

---

## 1. What this costs

Read this before you apply. The rest of the stack is free-tier eligible; **Cloud
SQL is not, and neither is the load balancer — together they are the whole
bill.**

| Item | Spec | Approx. USD / month |
|---|---|---|
| Cloud SQL instance | `db-g1-small`, shared core, 1.7 GB | **~25.50** |
| Cloud SQL storage | 10 GB PD-SSD @ ~0.17/GB | ~1.70 |
| Cloud SQL backups | first ~10 GB free, then 0.08/GB | ~0–1 |
| Global Application Load Balancer | **two** forwarding rules — 80 (HTTPS redirect) and 443 — at $0.025/hr each | **~36.50** |
| ALB data processing | ~$0.008/GB through the load balancer | scales with traffic |
| Compute Engine instances | `e2-micro` in the MIG (`target_size = 1`), us-west1, non-preemptible | **0.00** (Always Free) |
| Boot disk | 30 GB `pd-standard` | **0.00** (Always Free allowance) |
| Static external IP | global anycast IP held by the two forwarding rules above | 0.00 (covered by their hourly fee) |
| Artifact Registry | first 0.5 GB free, then ~0.10/GB | ~0–2 |
| Cloud Build | 200 free build-minutes/day, then 0.003/s | ~0–3 |
| Network egress | Premium Tier, ~0.12/GB to internet | scales with traffic |
| Secret Manager | 6 secrets, free tier covers it | 0.00 |
| Cloud Logging / Monitoring | within free allotments | 0.00 |

**Realistic total: roughly USD 65–75/month at low traffic**, and it rises with
egress and ALB data processing, not with tenants. An HTTP(S) load balancer
needs one forwarding rule per protocol, which is why the ALB line is double
the old passthrough NLB's single rule (~USD 18.25): port 80 exists purely to
bounce clients to HTTPS. A stateful MIG cannot surge during updates — the
stateful boot disk cannot be attached to two VMs at once — so updates recreate
each instance in place on its own disk (`max_surge = 0`), which costs nothing
extra but means a brief downtime window with `target_size = 1`.

Two ways to reduce it:

- `cloudsql_tier = "db-custom-1-3840"` is *more* (~USD 50), not less — don't
  reach for it expecting savings.
- Going back to the self-hosted path in `infra/gcp/` returns the bill to
  **~USD 0**, at the cost of owning backups, failover and patching yourself —
  and it needs a VM external IP, which an org-enforced
  `compute.vmExternalIpAccess` forbids.

`REGIONAL` availability adds a standby and **doubles** the Cloud SQL line. It is
off by default for that reason.

### Why the region is pinned to `us-west1`

`variables.tf` has a validation rule rejecting any region outside
`us-west1` / `us-central1` / `us-east1`. The Always Free `e2-micro` allowance
only exists in those three. Choosing `europe-west1` looks like a one-line change
and quietly turns the free VM into a paid one.

Because the data then lives in a US region, the published GDPR position is a
Chapter V transfer under SCCs 2021/914 Module Two — see the privacy and DPA pages
on the marketing site. Do not change the region without also changing that copy.

---

## 2. Bootstrap the state backend

### Running from Cloud Shell

Cloud Shell is the right place to do this one-off apply: `gcloud` is already
authenticated as you, and the repo clone lives in a 5 GB persistent home
directory.

Two things about it change the procedure:

- **The GCS backend below is mandatory, not optional.** Cloud Shell's VM is
  recycled when the session ends. If you `terraform apply` with state on the
  local disk and the session dies, you lose the only record of what was created —
  the next apply tries to create everything again and fails on resources with
  globally unique names.
- **Check `terraform version` before you start.** The module requires >= 1.6.
  Cloud Shell normally has a current build preinstalled; if it is missing,
  `sudo apt-get update && sudo apt-get install -y terraform` or download the
  binary from releases.hashicorp.com.

The session also idles out after roughly 20 minutes. A running `terraform apply`
keeps it alive, but do not close the tab during the 5–10 minute apply, and if you
step away mid-run, re-check with `gcloud sql instances list` rather than assuming
it finished.

```bash
git clone https://github.com/git-azeez/campusdesk.git
cd campusdesk
terraform version && gcloud auth list
```

Then continue below. Everything after this point assumes you are in the cloned
repo — `gcloud builds submit` uploads the *current directory*, so run it from the
repository root.

### Create the project and the state bucket

Terraform state contains resource ids and the Cloud SQL connection name. Keep it
off your laptop. This is the one step that cannot be automated by Terraform
itself, because the bucket has to exist before Terraform can use it as a backend.

```bash
export PROJECT_ID=your-project-id
export TF_REGION=us-west1

gcloud projects create "$PROJECT_ID" --name="CampusDesk" || true
gcloud billing projects link "$PROJECT_ID" \
  --billing-account=XXXXXX-XXXXXX-XXXXXX   # required: Cloud SQL is billed

gcloud storage buckets create "gs://${PROJECT_ID}-tfstate" \
  --location="$TF_REGION" --default-storage-class=STANDARD \
  --uniform-bucket-level-access --public-access-prevention --project="$PROJECT_ID"

# A bucket holding infrastructure state must be versioned, or a bad apply that
# overwrites the state is unrecoverable.
gcloud storage buckets update "gs://${PROJECT_ID}-tfstate" --versioning --project="$PROJECT_ID"
```

Then uncomment the `backend "gcs"` block in
[`versions.tf`](../infra/terraform/versions.tf) and run:

```bash
cd infra/terraform
terraform init -migrate-state
```

---

## 3. Apply

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars   # gitignored
$EDITOR terraform.tfvars                        # set project_id, domain, deployer_members

terraform init
terraform plan  -out=tf.plan     # READ THIS before applying
terraform apply tf.plan
```

`terraform plan` on a fresh project creates roughly 50 resources and takes 5–10
minutes; the Cloud SQL instance alone is 5–8 minutes of that.

`deletion_protection` defaults to **true**, so `terraform destroy` will refuse to
delete the database until you explicitly flip it. That is deliberate.

### Connect the repository, then switch the triggers on

The triggers are second-generation: each one points at a Cloud Build v2
repository, and the GitHub App install behind that repository is a browser
handshake Terraform cannot perform.

1. Open the connect URL — from the console at *Cloud Build → Triggers → Connect
   repository* in the trigger region, or from any `Repository mapping does not
   exist` error — and connect `git-azeez/campusdesk`, granting the Cloud Build
   GitHub App **only** that repository.
2. Copy the repository resource name it creates:
   `gcloud builds repositories list --region="$TF_REGION" --project="$PROJECT_ID"`.
3. Set `github_repository_id` to that name in `terraform.tfvars` and re-apply;
   the three triggers appear.

Until the variable is set the triggers are skipped on purpose, so an unconnected
repository cannot block the rest of the stack; the manual submit path below does
everything the push trigger would.

### The first deployment

`terraform apply` provisions infrastructure. **It does not deploy the app.** The
trigger fires on a push to `main`, and you will not push again immediately after
applying, so a fresh project has no images in Artifact Registry and MIG
instances with no containers running.

Do DNS (§4) *before* the first build, not after — twice over: the
Google-managed certificate cannot even start provisioning until the A records
resolve to the load balancer's IP, and the pipeline's last stage runs
`scripts/smoke.sh` against `https://campusdesk.eu`, so a build submitted while
the domain still points nowhere deploys correctly and then reports red.

```bash
terraform output lb_public_ip          # create the A records (§4), wait for the certificate to go ACTIVE, then:
dig +short campusdesk.eu A             # must return that IP

terraform output first_deploy_command  # prints the exact command, substitutions filled in
gcloud builds submit --config=cloudbuild.yaml \
  --substitutions=_MIG=campusdesk-prod-mig,_ZONE=us-west1-a,_REGION=us-west1,_DOMAIN=campusdesk.eu,_DEPLOY_BUCKET=$PROJECT_ID-prod-deploy,_TAG=$(git rev-parse --short HEAD),_COMMIT_SHA=$(git rev-parse HEAD) \
  --project="$PROJECT_ID" .
```

On a manual submit the built-in `SHORT_SHA`/`COMMIT_SHA` variables are empty, so
`_TAG` and `_COMMIT_SHA` must be passed explicitly (the pipeline fails fast in
its first step if they are missing). The runtime files the instances deploy are
uploaded to the deploy bucket from the working directory you submit, so what
you submit is what ships — nothing is fetched from GitHub at deploy time.
Repo-triggered builds get both variables automatically.

That one run does the whole thing: gate (lint, typecheck, unit, database-backed
e2e) → build both images → push with an immutable tag → publish the runtime
files under `deploy/<commit-sha>/` in the deploy bucket and flip
`deploy/request.txt` **last** → each instance's watcher downloads the files
over private Google access, pulls the images, runs `prisma migrate deploy` and
rolls out, reporting through guest attributes → the build's `wait-for-mig`
step requires every instance in the group to confirm → smoke the live URL.
There is no SSH and no IAP in the deploy path — the instances only ever make
outbound calls. It takes roughly 10–15 minutes. After that, every push to
`main` repeats it automatically.

Do **not** use `terraform output deploy_command` for this first run — that is the
rollback path, and it asserts both the image tag and the deploy-bucket payload
already exist, which they do not yet.

---

## 4. DNS and TLS

TLS terminates at the load balancer with a **Google-managed SSL certificate**:
free, auto-renewed, and nothing on the instances ever touches it. Caddy runs
`auto_https off` and serves plain HTTP on `:80`; the LB's port-80 listener only
redirects clients to HTTPS.

Issuance requires the DNS A records to resolve to the load balancer's IP, so
the order of operations after a fresh apply is fixed — get it wrong and the
certificate sits in `PROVISIONING` forever:

1. `terraform apply` — creates the ALB and requests the certificate for
   `campusdesk.eu` + `www.campusdesk.eu`.
2. `terraform output lb_public_ip` — the static anycast IP, the only public IP
   in the stack.
3. Create `A` records for `campusdesk.eu` **and** `www.campusdesk.eu` at that
   address.
4. Wait for the certificate to flip `PROVISIONING` → `ACTIVE` (usually a few
   minutes once DNS resolves):

   ```bash
   dig +short campusdesk.eu A      # must return the LB IP
   gcloud compute ssl-certificates describe campusdesk-prod-cert \
     --format="value(managed.status)" --project=$PROJECT_ID   # → ACTIVE
   ```

   To force a fresh issuance (rarely needed — provisioning retries on its own,
   and a stuck `PROVISIONING` is a DNS problem, not a certificate problem),
   destroy the 443 chain in dependency order and re-apply. Deleting the
   certificate alone fails with `RESOURCE_IN_USE` while the HTTPS proxy
   references it, and create-before-destroy is impossible because the name is
   fixed. HTTPS is down for the minute or two between the two commands; port 80
   keeps redirecting.

   ```bash
   terraform destroy \
     -target=google_compute_global_forwarding_rule.https \
     -target=google_compute_target_https_proxy.https \
     -target=google_compute_managed_ssl_certificate.main
   terraform apply
   ```

5. Submit the first deploy (§3), then:

   ```bash
   terraform output health_url     # curl this
   ```

Until the certificate is `ACTIVE` and an instance has deployed, the ALB has no
healthy backend and answers 502/503 — that is expected on a fresh project, not
a misconfiguration. Note the auto-healing policy's 600 s initial delay also
means the MIG will not recreate an instance for having no healthy `/health`
before the very first pipeline deploy; run that build promptly after applying.
If the site still fails after the certificate is `ACTIVE` and a deploy has
reported green, check backend health:

```bash
gcloud compute backend-services get-health campusdesk-prod-backend \
  --global --project=$PROJECT_ID
```

---

## 5. The pipeline

Three triggers, three configs. They exist once `github_repository_id` is set
(§3); before that the manual submit path does the same work:

| Trigger | Event | Config | What it does |
|---|---|---|---|
| `campusdesk-prod-deploy-main` | push to `main` | `cloudbuild.yaml` | test → build → push → deploy → smoke |
| `campusdesk-prod-preview-pr` | pull request | `cloudbuild.preview.yaml` | lint, typecheck, unit + e2e. **Pushes and deploys nothing.** |
| `campusdesk-prod-deploy-tag` | manual | `cloudbuild.deploy.yaml` | deploy an existing tag — the rollback path |

Substitutions (`_REGION`, `_ZONE`, `_MIG`, `_DOMAIN`, `_DEPLOY_BUCKET`) are set
by Terraform on each trigger, so they cannot drift between the infrastructure
and the pipeline.

### Production pipeline stages

```
install ─┬─ typecheck-web ─┐
         ├─ lint            │
         ├─ unit-api        ├──► build-api ──► push-api ─┐
         ├─ unit-web        │    build-web ──► push-web ─┤
         └─ e2e-api ────────┘                             ├─► trigger-deploy ─► wait-for-mig ─► smoke
db-up (throwaway Postgres 16) ─┘
```

Three properties worth knowing:

- **The e2e suite runs against a real Postgres 16** started as a throwaway
  container on the build network, with migrations applied first. It is not
  mocked. This is the suite that caught the tenant-provisioning bug where a
  newly signed-up institution had no categories and therefore could not raise a
  single ticket.
- **The deploy is pull-based, through a GCS bucket.** `trigger-deploy`
  publishes the commit's runtime files (`docker-compose.gcp.yml`, `Caddyfile`,
  `deploy.sh`, `backup.sh`) under `deploy/<commit-sha>/` in the deploy bucket,
  then writes `deploy/request.txt` (`<commit-sha>:<image-tag>`) **last**, so a
  watcher can never see a request whose payload has not fully landed. A bucket,
  not instance metadata, because MIG instances take their metadata from the
  template — which cannot change per deploy — and because a new or recreated
  instance finds the current request without anyone re-writing it. A systemd
  watcher on every instance (`campusdesk-deploy-watcher`, installed by the
  startup script) polls `request.txt` every 15 s using an OAuth token from the
  metadata server — the instance service account is `objectViewer` on that
  bucket and nothing more — downloads the files from
  `storage.googleapis.com` over private Google access (the instances have no
  external IP), pulls the images, migrates, rolls out and pins `IMAGE_TAG` in
  `.env`, then publishes `deployed-request` / `deploy-error` guest attributes;
  a failed rollout ships the deploy-log tail inside `deploy-error`.
  `wait-for-mig` enumerates the group with `gcloud compute
  instance-groups list-instances` and requires **every** instance to report,
  so a failed rollout is a red build — and nothing ever connects *into* the
  instances. This is what makes the pipeline work in projects where the org
  gates `roles/iap.securedTunnelUser` (`iap_ssh_enabled = false`).
- **The build fails if the deployed site fails.** The last step runs
  `scripts/smoke.sh` (47 live HTTP assertions) against `https://campusdesk.eu`.
  A deploy that breaks the product is reported as a red build, not a green one.

### Rolling back

```bash
# List what is deployable
gcloud artifacts docker tags list us-west1-docker.pkg.dev/$PROJECT_ID/campusdesk/api

# Deploy a specific commit's images, no rebuild
gcloud builds submit --config=cloudbuild.deploy.yaml \
  --substitutions=_DEPLOY_TAG=<sha>,_DEPLOY_REF=<full-commit-sha>,_MIG=campusdesk-prod-mig,_ZONE=us-west1-a,_DOMAIN=campusdesk.eu,_REGION=us-west1,_DEPLOY_BUCKET=$PROJECT_ID-prod-deploy \
  --project=$PROJECT_ID .
```

Tags are **immutable** in Artifact Registry, so a tag always refers to exactly
the bytes that were tested when it was pushed. `cloudbuild.deploy.yaml`
requires **both** `_DEPLOY_TAG` (the image tag) and `_DEPLOY_REF` (the full
commit SHA whose runtime files the instances fetch), and refuses to run if the
tag does not exist in the registry or the payload is missing from
`gs://<_DEPLOY_BUCKET>/deploy/<_DEPLOY_REF>/` — it asserts each file with
`gcloud storage ls` before flipping `request.txt`, rather than falling back to
`latest` and silently rolling forward instead of back. Only commits that went
through the full `cloudbuild.yaml` pipeline have a payload there; set
`_DEPLOY_REF` to the same commit as the tag for a true rollback.

**Database migrations are not rolled back by this.** Prisma migrations are
forward-only, so a code rollback assumes the schema stays compatible. If you
applied a destructive migration, restore from backup (§6) instead.

---

## 6. Backups and restore

There are two independent layers:

1. **Cloud SQL automated backups** — nightly at 03:00 UTC, 30 retained, with
   point-in-time recovery from the transaction log (7 days).
2. **Off-box `pg_dump`** — `/opt/campusdesk/backup.sh` at 03:15 UTC, uploaded to
   the backup bucket. This survives the *deletion of the Cloud SQL instance*,
   which layer 1 does not.

The instance disk is deliberately **not** snapshotted. What lives on it —
ticket attachment uploads in the `uploads` named volume — is the one thing not
covered by the layers above: if the disk is lost, attachments uploaded since
the last deploy are gone with it. The MIG's stateful boot disk
(`delete_rule = NEVER`) preserves it across instance *recreation* — auto-heal,
template updates, host maintenance — but that is durability, not backup. TLS
material no longer lives on the instances at all: the Google-managed
certificate belongs to the load balancer and renews itself. To add daily
snapshots back, re-add a `google_compute_resource_policy` with a
`snapshot_schedule_policy` and attach it via `resource_policies` on the
instance template — snapshots are billed per GB stored.

The dump is verified with `pg_restore --list` before upload and rejected if it
holds fewer than 10 tables, so a truncated archive can never be mistaken for a
backup.

### Restore a point in time

```bash
gcloud sql instances restore-backup campusdesk-prod-pg \
  --backup-instance=campusdesk-prod-pg \
  --point-in-time='2026-12-19T14:30:00Z' \
  --project=$PROJECT_ID
```

### Restore from the off-box dump

```bash
gsutil ls gs://$PROJECT_ID-prod-backups/db/ | tail -5
gsutil cp gs://$PROJECT_ID-prod-backups/db/campusdesk-<stamp>.dump /tmp/
pg_restore --list /tmp/campusdesk-*.dump          # verify first
pg_restore --clean --if-exists --no-owner \
  --dbname="$DATABASE_URL" /tmp/campusdesk-*.dump
```

### Run the quarterly drill

The published SLO promises a quarterly restore drill. The record of having done
it *is* the evidence behind that claim, so keep the output:

```bash
gcloud sql instances clone campusdesk-prod-pg campusdesk-drill \
  --project=$PROJECT_ID --tier=db-g1-small
# ... point a scratch API at the clone, compare row counts, then:
gcloud sql instances delete campusdesk-drill --project=$PROJECT_ID --quiet
```

A clone is billed while it exists — delete it the same day.

---

## 7. Security posture

What the Terraform actually enforces, not what is intended:

| Control | Implementation |
|---|---|
| No public database | Cloud SQL has **no public IP**; `ipv4_enabled = false`, reachable only from the peered VPC |
| No public IP on the instances | The only external IP is the global anycast address held by the Application Load Balancer; the instance template has no `access_config` at all, which also satisfies the org policy `constraints/compute.vmExternalIpAccess` |
| Encrypted in transit | `ssl_mode = "ENCRYPTED_ONLY"` on the instance |
| No public SSH | With `iap_ssh_enabled = true`: firewall allows `:22` only from `35.235.240.0/20` (IAP) and only for identities holding `roles/iap.securedTunnelUser`. With `false` (org-gated projects): the rule is not created at all — there is no interactive access, only the serial console. Terraform sets `serial-port-enable=TRUE` in project-wide instance metadata so the interactive serial console works on every VM in the project; it authenticates through OS Login (`roles/compute.osLogin`) |
| Deploy path is outbound-only | Cloud Build publishes runtime files to the deploy bucket and flips `request.txt`; each instance's watcher pulls those files over private Google access and the images from Artifact Registry, and reports via guest attributes. Nothing connects into the instances |
| Key-based, auditable SSH | OS Login (`enable-oslogin = TRUE`); no project-wide SSH keys |
| sshd hardened | `PasswordAuthentication no`, `PermitRootLogin no`, `MaxAuthTries 3`, no forwarding |
| App ports unreachable | The only ingress **allow** rule is tcp/80 from the Google frontend ranges (`130.211.0.0/22`, `35.191.0.0/16`) for tag `campusdesk-web` — there is no `0.0.0.0/0` allow at all — plus a priority-900 **DENY** on 3000/4000/5432, so the only public path is ALB → Caddy on :80 |
| Client IPs preserved | The ALB is a proxy, so client addresses arrive in `X-Forwarded-For`; the API sets `trust proxy` via `TRUST_PROXY=2` in `docker-compose.gcp.yml` (GFE + Caddy hops), keeping rate limiting and access logs on real client IPs |
| Least privilege | Two service accounts; the VM holds 6 project roles, **no primitive role**, and two bucket-scoped roles: `objectCreator` on backups — it cannot list, read or delete — and `objectViewer` on the deploy bucket, so a compromised instance cannot rewrite what the group deploys next |
| Secrets | Generated by Terraform into Secret Manager; never in the repo, never in `terraform output`. The VM renders `.env` at boot with `umask 077` |
| Tamper-evident boot | Shielded VM: secure boot + vTPM + integrity monitoring |
| Supply chain | Images built by Cloud Build from a reviewed commit, pushed with immutable tags, scanned on push |
| Backup integrity | `pg_restore --list` verification + a 10-table floor before upload |
| Cost attribution | Labels on every billable resource |
| Flow logs | Subnet flow logs on at 50% sampling |

Deliberately **not** done, so the gap is visible rather than assumed:

- No Cloud Armor / WAF — it is billed per policy and per request, and the app's
  own input validation, `forbidNonWhitelisted`, rate limiting and honeypot cover
  the realistic threat at this scale.
- No Cloud CDN — same reason. Caddy sets immutable cache headers for
  `/_next/static/*`, so browsers do most of the work.
- No private Google access to Cloud SQL via an Auth Proxy sidecar — the VM
  connects to the private IP directly. Adding a proxy container would cost RAM
  this 1 GB box does not have.

---

## 8. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Repository mapping does not exist` on a trigger | The repository is not connected, so the trigger has no v2 repository to point at | Connect the repository and set `github_repository_id` (§3), then re-apply |
| `Error 400 … invalidFlagName` on the SQL instance | A `database_flags` entry is not in the Cloud SQL Postgres flags list — `statement_timeout`, for example, is not a Cloud SQL flag | Check the flag against the Cloud SQL flags page, then remove or replace it |
| `Role roles/iap.securedTunnelUser is not supported for this resource` | Either `iap.googleapis.com` is not enabled, or the organization gates the role (confirmed when the API shows enabled in state and the grant still 400s) | First: `gcloud services enable iap.googleapis.com --project=<project_id>` and re-apply. If it still fails, set `iap_ssh_enabled = false` in `terraform.tfvars` and re-apply — the stack then runs fully without IAP: no SSH at all, deploys are pull-based via the VM watcher |
| `wait-for-mig` times out or reports a deploy failure | A watcher could not download the deploy payload, pull images or roll out | List the group (`gcloud compute instance-groups list-instances campusdesk-prod-mig --zone=<zone> --project=<project>`), then per instance: `gcloud compute instances get-guest-attributes <instance> --zone=<zone> --query-path=campusdesk/ --project=<project>` shows the watcher's last state — `deploy-error` now carries the tail of the deploy log, so the failure reason is readable without SSH (a 404 here means the `enable-guest-attributes=TRUE` metadata key is missing from the template — the guest agent silently refuses the watcher's writes without it); the full log lives at `/var/log/campusdesk-deploy.log` on the instance; the watcher retries a failed request every 5 minutes |
| Instance boots but no containers | `.env` not rendered, or `deploy/request.txt` does not exist yet (nothing has ever deployed) | The startup script re-renders `.env` on every boot: `gcloud compute instances reset <instance> --zone=<zone>`; check `gcloud storage cat gs://$PROJECT_ID-prod-deploy/deploy/request.txt` and the watcher with the guest-attributes command above |
| `Constraint constraints/compute.vmExternalIpAccess violated` | An org policy forbids external IPs on VMs. This Terraform stack no longer triggers it — the instance template has no `access_config` and the ALB holds the public IP — so if you see it you are running the path-B scripts in `infra/gcp/`, which attach an external IP directly to the VM | Use this Terraform path, or have the org admin exempt the project; allow-listing a single instance: `gcloud org-policies allow compute.vmExternalIpAccess projects/<project_id>/zones/<zone>/instances/<vm-name> --project=<project_id>` |
| Managed certificate stuck in `PROVISIONING` | Google cannot validate domain control: the DNS `A` records for `campusdesk.eu` **and** `www.campusdesk.eu` do not (yet) point at the load balancer's IP. Issuance only starts once they resolve there | `terraform output lb_public_ip`, fix the A records, then watch: `gcloud compute ssl-certificates describe campusdesk-prod-cert --format="value(managed.status)" --project=$PROJECT_ID`. Provisioning after DNS resolves takes minutes, occasionally up to a few hours; renewal is automatic once ACTIVE |
| Cloud SQL creation hangs ~10 min | Private services access allocation | Normal on first apply in a project |
| API unhealthy, `ECONNREFUSED` on 5432 | VM not in the VPC, or SQL instance still provisioning | Check `terraform output cloudsql_private_ip` and `nc -vz <ip> 5432` from the VM |
| Build green but site down | Smoke ran against a cert or backend that has since broken, or DNS moved off the LB IP | The smoke step waits up to 120s; if the site is still down, check DNS points at the LB IP (`dig +short campusdesk.eu` vs `terraform output lb_public_ip`), the certificate status (`gcloud compute ssl-certificates describe campusdesk-prod-cert --project=$PROJECT_ID`) and backend health (`gcloud compute backend-services get-health campusdesk-prod-backend --global --project=$PROJECT_ID`), then probe TLS with `curl -vk https://campusdesk.eu`; `docker logs campusdesk-proxy` needs SSH, which does not exist when `iap_ssh_enabled = false` — use the serial console |
| `deploy.sh` fails on `prisma migrate deploy` | A migration is not forward-compatible | Fix forward, or restore (§6). Never run `migrate reset` against production |
| Registry storage bill creeps up | Untagged images | The `delete-untagged` cleanup policy handles it; tagged images are kept forever by design |
