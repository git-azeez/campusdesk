# CampusDesk on GCP — Terraform and Cloud Build

**This is the path campusdesk.eu deploys.** An `e2-micro` VM running the web and
API containers, with **Cloud SQL for Postgres** as the database and **Cloud
Build** deploying on every push to `main`. The VM has **no external IP**: a
regional passthrough **Network Load Balancer** holds the only public IP and
forwards TCP 80/443 to the VM with client source IPs preserved, which also
satisfies the org policy `constraints/compute.vmExternalIpAccess`. The split is
deliberate: the database gets managed backups, point-in-time recovery and a
private IP that never touches the internet, while the VM stays inside the Always
Free tier because it no longer has to host Postgres or compile anything.

The zero-cost alternative (self-hosted Postgres in a container, images built on
the VM, no Cloud Build) is in [`DEPLOYMENT.md`](./DEPLOYMENT.md) and `infra/gcp/`.
Both paths serve the same images and the same `Caddyfile`; only the database and
the delivery mechanism differ. Choose it only if ~USD 50–60/month is genuinely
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
| Network Load Balancer | one regional forwarding rule, TCP 80–443, $0.025/hr | **~18.25** |
| Compute Engine VM | `e2-micro`, us-west1, non-preemptible | **0.00** (Always Free) |
| Boot disk | 30 GB `pd-standard` | **0.00** (Always Free allowance) |
| Static external IP | held by the forwarding rule above | 0.00 (covered by its hourly fee) |
| Artifact Registry | first 0.5 GB free, then ~0.10/GB | ~0–2 |
| Cloud Build | 200 free build-minutes/day, then 0.003/s | ~0–3 |
| Network egress | Premium Tier, ~0.12/GB to internet | scales with traffic |
| Secret Manager | 6 secrets, free tier covers it | 0.00 |
| Cloud Logging / Monitoring | within free allotments | 0.00 |

**Realistic total: roughly USD 50–60/month at low traffic**, and it rises with
egress, not with tenants.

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

`terraform plan` on a fresh project creates roughly 45 resources and takes 5–10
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
applying, so a fresh project has no images in Artifact Registry and a VM with no
containers running.

Do DNS (§4) *before* the first build, not after: the pipeline's last stage runs
`scripts/smoke.sh` against `https://campusdesk.eu`, so a build submitted while
the domain still points nowhere deploys correctly and then reports red.

```bash
terraform output vm_public_ip          # create the A records (§4), then:
dig +short campusdesk.eu A             # must return that IP

terraform output first_deploy_command  # prints the exact command, substitutions filled in
gcloud builds submit --config=cloudbuild.yaml \
  --substitutions=_VM=campusdesk-prod-vm,_ZONE=us-west1-a,_REGION=us-west1,_DOMAIN=campusdesk.eu,_TAG=$(git rev-parse --short HEAD),_COMMIT_SHA=$(git rev-parse HEAD) \
  --project="$PROJECT_ID" .
```

On a manual submit the built-in `SHORT_SHA`/`COMMIT_SHA` variables are empty, so
`_TAG` and `_COMMIT_SHA` must be passed explicitly (the pipeline fails fast in
its first step if they are missing), and HEAD must already be pushed to GitHub —
the VM's watcher fetches the runtime files from that commit. Repo-triggered
builds get both automatically.

That one run does the whole thing: gate (lint, typecheck, unit, database-backed
e2e) → build both images → push with an immutable tag → write `deploy-request`
to the VM's instance metadata → the VM's watcher fetches the runtime files from
the repo at that commit, pulls the images, runs `prisma migrate deploy` and
rolls out → the build waits for the VM's guest-attribute confirmation → smoke
the live URL. There is no SSH and no IAP in the deploy path — the VM only ever
makes outbound calls. It takes roughly 10–15 minutes. After that, every push to
`main` repeats it automatically.

Do **not** use `terraform output deploy_command` for this first run — that is the
rollback path, and it asserts the tag already exists, which it does not yet.

---

## 4. DNS and TLS

Point the domain at the static IP Terraform allocated for the load balancer (the
VM itself has none):

```bash
terraform output vm_public_ip
```

Create an `A` record for `campusdesk.eu` **and** `www.campusdesk.eu` at that
address. Caddy obtains Let's Encrypt certificates automatically on first boot,
but the ACME HTTP-01 challenge fails until the A record resolves, so:

```bash
dig +short campusdesk.eu A      # must return the IP above
terraform output health_url     # then: curl this
```

Certificate issuance takes under a minute once DNS resolves. Until it exists,
the NLB's HTTPS health check fails and the load balancer answers 503 — that is
expected on a first boot, not a misconfiguration. If the site still serves HTTP
only after 10 minutes, check `docker logs campusdesk-proxy` on the VM.

---

## 5. The pipeline

Three triggers, three configs. They exist once `github_repository_id` is set
(§3); before that the manual submit path does the same work:

| Trigger | Event | Config | What it does |
|---|---|---|---|
| `campusdesk-prod-deploy-main` | push to `main` | `cloudbuild.yaml` | test → build → push → deploy → smoke |
| `campusdesk-prod-preview-pr` | pull request | `cloudbuild.preview.yaml` | lint, typecheck, unit + e2e. **Pushes and deploys nothing.** |
| `campusdesk-prod-deploy-tag` | manual | `cloudbuild.deploy.yaml` | deploy an existing tag — the rollback path |

Substitutions (`_REGION`, `_ZONE`, `_VM`, `_DOMAIN`) are set by Terraform on each
trigger, so they cannot drift between the infrastructure and the pipeline.

### Production pipeline stages

```
install ─┬─ typecheck-web ─┐
         ├─ lint            │
         ├─ unit-api        ├──► build-api ──► push-api ─┐
         ├─ unit-web        │    build-web ──► push-web ─┤
         └─ e2e-api ────────┘                             ├─► trigger-deploy ─► wait-for-vm ─► smoke
db-up (throwaway Postgres 16) ─┘
```

Three properties worth knowing:

- **The e2e suite runs against a real Postgres 16** started as a throwaway
  container on the build network, with migrations applied first. It is not
  mocked. This is the suite that caught the tenant-provisioning bug where a
  newly signed-up institution had no categories and therefore could not raise a
  single ticket.
- **The deploy is pull-based.** `trigger-deploy` only writes
  `deploy-request=<commit-sha>:<image-tag>` to the VM's instance metadata. A
  systemd watcher on the VM (`campusdesk-deploy-watcher`, installed by the
  startup script) notices, fetches the runtime files from the public repo at
  that commit, pulls the images, migrates and rolls out, then publishes
  `deployed-request` / `deploy-error` as guest attributes. `wait-for-vm` polls
  those attributes, so a failed rollout is a red build — and nothing ever
  connects *into* the VM. This is what makes the pipeline work in projects where
  the org gates `roles/iap.securedTunnelUser` (`iap_ssh_enabled = false`).
- **The build fails if the deployed site fails.** The last step runs
  `scripts/smoke.sh` (47 live HTTP assertions) against `https://campusdesk.eu`.
  A deploy that breaks the product is reported as a red build, not a green one.

### Rolling back

```bash
# List what is deployable
gcloud artifacts docker tags list us-west1-docker.pkg.dev/$PROJECT_ID/campusdesk/api

# Deploy a specific commit's images, no rebuild
gcloud builds submit --config=cloudbuild.deploy.yaml \
  --substitutions=_DEPLOY_TAG=<sha>,_DEPLOY_REF=<sha>,_VM=campusdesk-prod-vm,_ZONE=us-west1-a,_DOMAIN=campusdesk.eu,_REGION=us-west1 \
  --project=$PROJECT_ID .
```

Tags are **immutable** in Artifact Registry, so a tag always refers to exactly
the bytes that were tested when it was pushed. `cloudbuild.deploy.yaml` refuses
to run if the tag does not exist, rather than falling back to `latest` and
silently rolling forward instead of back.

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

The VM disk is deliberately **not** snapshotted. What lives on it — ticket
attachment uploads and Caddy's TLS material — is the one thing not covered by
the layers above: if the VM's disk is lost, attachments uploaded since the last
deploy are gone with it (Caddy re-obtains certificates automatically on the next
boot, so TLS material does not matter). To add daily snapshots back, re-add a
`google_compute_resource_policy` with a `snapshot_schedule_policy` and attach it
via `resource_policies` on the instance — snapshots are billed per GB stored.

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
| No public IP on the VM | The only external IP is held by the passthrough NLB; the VM has no `access_config` at all, which also satisfies the org policy `constraints/compute.vmExternalIpAccess` |
| Encrypted in transit | `ssl_mode = "ENCRYPTED_ONLY"` on the instance |
| No public SSH | With `iap_ssh_enabled = true`: firewall allows `:22` only from `35.235.240.0/20` (IAP) and only for identities holding `roles/iap.securedTunnelUser`. With `false` (org-gated projects): the rule is not created at all — there is no interactive access, only the serial console. Terraform sets `serial-port-enable=TRUE` in project-wide instance metadata so the interactive serial console works on every VM in the project; it authenticates through OS Login (`roles/compute.osLogin`) |
| Deploy path is outbound-only | Cloud Build writes instance metadata; the VM's watcher pulls files (GitHub, TLS) and images (Artifact Registry) and reports via guest attributes. Nothing connects into the VM |
| Key-based, auditable SSH | OS Login (`enable-oslogin = TRUE`); no project-wide SSH keys |
| sshd hardened | `PasswordAuthentication no`, `PermitRootLogin no`, `MaxAuthTries 3`, no forwarding |
| App ports unreachable | Priority-900 **DENY** on 3000/4000/5432 from `0.0.0.0/0`, so the only public path is NLB → Caddy on 80/443 |
| Client IPs preserved | The NLB is passthrough, not a proxy: rate limiting and access logs see real client addresses |
| Least privilege | Two service accounts; the VM holds 6 roles and **no primitive role**. The backup writer role is `objectCreator` — it cannot list, read or delete |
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
| `wait-for-vm` times out or reports a deploy failure | The watcher on the VM could not fetch files, pull images or roll out | `gcloud compute instances get-guest-attributes <vm> --zone=<zone> --query-path=campusdesk/ --project=<project>` shows the watcher's last state, including the failure note (a 404 here means the `enable-guest-attributes=TRUE` metadata key is missing — the guest agent silently refuses the watcher's writes without it); the full log lives at `/var/log/campusdesk-deploy.log` on the VM; the watcher retries a failed request every 5 minutes |
| VM boots but no containers | `.env` not rendered or no deploy-request yet | The startup script re-renders `.env` on every boot: `gcloud compute instances reset <vm>`; check the watcher with the guest-attributes command above |
| `Constraint constraints/compute.vmExternalIpAccess violated` | An org policy forbids external IPs on VMs. This Terraform stack no longer triggers it — the VM has no `access_config` and the NLB holds the public IP — so if you see it you are running the path-B scripts in `infra/gcp/`, which attach an external IP directly to the VM | Use this Terraform path, or have the org admin exempt the project; allow-listing a single instance: `gcloud org-policies allow compute.vmExternalIpAccess projects/<project_id>/zones/<zone>/instances/<vm-name> --project=<project_id>` |
| Cloud SQL creation hangs ~10 min | Private services access allocation | Normal on first apply in a project |
| API unhealthy, `ECONNREFUSED` on 5432 | VM not in the VPC, or SQL instance still provisioning | Check `terraform output cloudsql_private_ip` and `nc -vz <ip> 5432` from the VM |
| Build green but site down | Smoke step ran before Caddy had a certificate | The smoke step waits up to 120s; if it still fails, check DNS points at the LB IP (`dig +short campusdesk.eu`) and probe TLS with `curl -vk https://campusdesk.eu`; `docker logs campusdesk-proxy` needs SSH, which does not exist when `iap_ssh_enabled = false` |
| `deploy.sh` fails on `prisma migrate deploy` | A migration is not forward-compatible | Fix forward, or restore (§6). Never run `migrate reset` against production |
| Registry storage bill creeps up | Untagged images | The `delete-untagged` cleanup policy handles it; tagged images are kept forever by design |
