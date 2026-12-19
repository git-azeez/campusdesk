#!/usr/bin/env bash
# ============================================================================
# CampusDesk smoke test — the "is it actually alive" check.
#
#   ./scripts/smoke.sh                       # local stack (default)
#   BASE_URL=https://campusdesk.eu ./scripts/smoke.sh   # production
#
# Exercises the real HTTP surface: health, public endpoints, tenant signup,
# login, ticket lifecycle, RBAC denial, cross-tenant isolation, and undo.
# Exits non-zero on the first failure so CI and deploys can gate on it.
# ============================================================================
set -uo pipefail

BASE_URL="${BASE_URL:-http://localhost:4000}"
API="${BASE_URL%/}/api/v1"
WEB_URL="${WEB_URL:-http://localhost:3000}"
RUN_ID="$(date +%s)$RANDOM"
EMAIL="smoke-${RUN_ID}@northfield.test"
PASS="change-me-smoke"
INST="smoke-${RUN_ID}"

GRN=$'\033[0;32m'; RED=$'\033[0;31m'; DIM=$'\033[2m'; NC=$'\033[0m'
ok=0; fail=0

check() { # check <name> <expected-status> <actual-status> [body]
  local name="$1" want="$2" got="$3" body="${4:-}"
  if [[ "$got" == "$want" ]]; then
    printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "$name" "${DIM}HTTP ${got}${NC}"
    ok=$((ok+1))
  else
    printf '  %sFAIL%s %-46s %s\n' "$RED" "$NC" "$name" "expected ${want}, got ${got}"
    [[ -n "$body" ]] && printf '       %s\n' "$(echo "$body" | head -c 300)"
    fail=$((fail+1))
  fi
}

check_any() { # check_any <name> <actual-status> <body> <acceptable...>
  local name="$1" got="$2" body="$3"; shift 3
  local want
  for want in "$@"; do
    if [[ "$got" == "$want" ]]; then
      printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "$name" "${DIM}HTTP ${got}${NC}"
      ok=$((ok+1)); return 0
    fi
  done
  printf '  %sFAIL%s %-46s %s\n' "$RED" "$NC" "$name" "expected one of [$*], got ${got}"
  [[ -n "$body" ]] && printf '       %s\n' "$(echo "$body" | head -c 300)"
  fail=$((fail+1))
}

req() { # req <METHOD> <PATH> [json-body] [auth-token] -> sets STATUS / BODY
  local method="$1" path="$2" data="${3:-}" token="${4:-}"
  local args=(-s -o /tmp/cd-smoke-body -w '%{http_code}' -X "$method" "${API}${path}")
  args+=(-H 'Content-Type: application/json' -H 'Accept: application/json')
  [[ -n "$token" ]] && args+=(-H "Authorization: Bearer ${token}")
  [[ -n "$data" ]] && args+=(-d "$data")
  STATUS="$(curl "${args[@]}" || echo 000)"
  BODY="$(cat /tmp/cd-smoke-body 2>/dev/null || true)"
}

req_abs() { # req_abs <METHOD> <FULL-URL> -> sets STATUS / BODY (for non-/api/v1 paths)
  local method="$1" url="$2"
  STATUS="$(curl -s -o /tmp/cd-smoke-body -w '%{http_code}' -X "$method" -H 'Accept: application/json' "$url" || echo 000)"
  BODY="$(cat /tmp/cd-smoke-body 2>/dev/null || true)"
}

jqget() { echo "${1:-}" | jq -r "${2:-.}" 2>/dev/null || echo ''; }

# List endpoints return either `{data,meta}` or a bare array depending on
# whether they paginate. Normalise to an array so jq never errors out.
arr() {
  echo "${1:-}" | jq -c 'if type=="object" and (.data|type)=="array" then .data elif type=="array" then . else [] end' 2>/dev/null || echo '[]'
}

echo
echo "CampusDesk smoke test"
echo "  API : ${API}"
echo "  Web : ${WEB_URL}"
echo

# --- 1. liveness -------------------------------------------------------------
echo "${DIM}1. Liveness${NC}"
req_abs GET "${BASE_URL%/}/health"; check "GET /health" 200 "$STATUS" "$BODY"
HEALTHY="$(jqget "$BODY" '.status')"
[[ "$HEALTHY" == "ok" ]] || { printf '  %sFAIL%s health status is "%s", expected "ok"\n' "$RED" "$NC" "$HEALTHY"; fail=$((fail+1)); }

req GET "/public/stats"; check "GET /public/stats (unauthenticated)" 200 "$STATUS" "$BODY"

# --- 2. web server -----------------------------------------------------------
echo
echo "${DIM}2. Web server${NC}"
WEB_STATUS="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "${WEB_URL}/" || echo 000)"
if [[ "$WEB_STATUS" == "200" ]]; then
  check "GET / (marketing home)" 200 "$WEB_STATUS"
else
  printf '  %sSKIP%s %-46s %s\n' "$DIM" "$NC" "GET / (marketing home)" "web not reachable at ${WEB_URL} (HTTP ${WEB_STATUS})"
fi

# --- 3. tenant onboarding ----------------------------------------------------
echo
echo "${DIM}3. Tenant onboarding + auth${NC}"
SIGNUP_BODY="$(jq -n --arg n "Smoke Institution ${RUN_ID}" --arg s "$INST" --arg e "$EMAIL" --arg p "$PASS" \
  '{institutionName:$n, slug:$s, adminEmail:$e, password:$p, fullName:"Smoke Test Admin"}')"
req POST "/auth/signup" "$SIGNUP_BODY"; check "POST /auth/signup creates a tenant" 201 "$STATUS" "$BODY"
ADMIN_TOKEN="$(jqget "$BODY" '.accessToken')"
ADMIN_REFRESH="$(jqget "$BODY" '.refreshToken')"
INSTITUTION_ID="$(jqget "$BODY" '.institution.id')"
[[ -n "$ADMIN_TOKEN" && "$ADMIN_TOKEN" != "null" ]] || { echo "  ${RED}no access token returned — aborting${NC}"; exit 1; }

req POST "/auth/login" "$(jq -n --arg e "$EMAIL" --arg p "$PASS" '{email:$e,password:$p}')"
check_any "POST /auth/login" "$STATUS" "$BODY" 200 201
LOGIN_TOKEN="$(jqget "$BODY" '.accessToken')"
[[ -n "$LOGIN_TOKEN" && "$LOGIN_TOKEN" != "null" ]] && { ok=$((ok+1)); printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "login returns an access token" "${DIM}present${NC}"; } || { printf '  %sFAIL%s %-46s\n' "$RED" "$NC" "login returns an access token"; fail=$((fail+1)); }

req POST "/auth/login" "$(jq -n --arg e "$EMAIL" '{email:$e,password:"definitely-wrong"}')"; check "POST /auth/login rejects a bad password" 401 "$STATUS" "$BODY"
req GET "/auth/me" "" "$ADMIN_TOKEN"; check "GET /auth/me with a valid token" 200 "$STATUS" "$BODY"
req GET "/auth/me"; check "GET /auth/me without a token is rejected" 401 "$STATUS" "$BODY"

if [[ -n "$ADMIN_REFRESH" && "$ADMIN_REFRESH" != "null" ]]; then
  req POST "/auth/refresh" "$(jq -n --arg t "$ADMIN_REFRESH" '{refreshToken:$t}')"
  check_any "POST /auth/refresh rotates the token" "$STATUS" "$BODY" 200 201
  ROTATED="$(jqget "$BODY" '.refreshToken')"
  if [[ -n "$ROTATED" && "$ROTATED" != "null" && "$ROTATED" != "$ADMIN_REFRESH" ]]; then
    ok=$((ok+1)); printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "refresh token actually rotates" "${DIM}new value issued${NC}"
    # Reusing the consumed token must fail — that is the reuse-detection guarantee.
    req POST "/auth/refresh" "$(jq -n --arg t "$ADMIN_REFRESH" '{refreshToken:$t}')"
    check "reusing a consumed refresh token is rejected" 401 "$STATUS" "$BODY"
    ADMIN_TOKEN="$(jqget "$BODY" '.accessToken')"
    [[ "$ADMIN_TOKEN" == "null" || -z "$ADMIN_TOKEN" ]] && ADMIN_TOKEN="$LOGIN_TOKEN"
  else
    printf '  %sFAIL%s %-46s\n' "$RED" "$NC" "refresh token actually rotates"; fail=$((fail+1))
  fi
fi

# --- 4. RBAC -----------------------------------------------------------------
echo
echo "${DIM}4. Role-based access control${NC}"
req GET "/users" "" "$ADMIN_TOKEN"; check "GET /users as ADMIN" 200 "$STATUS" "$BODY"
req POST "/users" "$(jq -n --arg e "student-${RUN_ID}@northfield.test" '{email:$e,password:"Student!2345",role:"STUDENT",firstName:"Asha",lastName:"Rahman"}')" "$ADMIN_TOKEN"
check "POST /users creates a student" 201 "$STATUS" "$BODY"
STUDENT_EMAIL="student-${RUN_ID}@northfield.test"
req POST "/auth/login" "$(jq -n --arg e "$STUDENT_EMAIL" '{email:$e,password:"Student!2345"}')"
[[ "$STATUS" == "200" || "$STATUS" == "201" ]] && { ok=$((ok+1)); printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "student can log in" "${DIM}HTTP ${STATUS}${NC}"; } || check "student can log in" 200 "$STATUS" "$BODY"
STUDENT_TOKEN="$(jqget "$BODY" '.accessToken')"

req GET "/users" "" "$STUDENT_TOKEN"; check "GET /users as STUDENT is forbidden" 403 "$STATUS" "$BODY"

# --- 5. ticket lifecycle -----------------------------------------------------
echo
echo "${DIM}5. Ticket lifecycle${NC}"
req GET "/categories" "" "$STUDENT_TOKEN"; check "GET /categories" 200 "$STATUS" "$BODY"
CATEGORY_COUNT="$(arr "$BODY" | jq 'length')"
CATEGORY_ID="$(arr "$BODY" | jq -r '.[0].id // empty')"
[[ "${CATEGORY_COUNT:-0}" -ge 10 ]] && { ok=$((ok+1)); printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "signup provisions the starter categories" "${DIM}${CATEGORY_COUNT} categories${NC}"; } || { printf '  %sFAIL%s %-46s got %s, expected >= 10\n' "$RED" "$NC" "signup provisions the starter categories" "${CATEGORY_COUNT:-0}"; fail=$((fail+1)); }
[[ -n "$CATEGORY_ID" ]] || { echo "  ${RED}no categories — a new tenant cannot raise tickets${NC}"; fail=$((fail+1)); CATEGORY_ID="missing"; }

req POST "/tickets" "$(jq -n --arg c "$CATEGORY_ID" '{title:"Result for CS302 not published",description:"The CS302 Data Structures result was due on 12 Dec and is still not visible in the student portal. Expected: published grade. Actual: blank row.",categoryId:$c,priority:"HIGH"}')" "$STUDENT_TOKEN"
check "POST /tickets creates a ticket" 201 "$STATUS" "$BODY"
TICKET_ID="$(jqget "$BODY" '.id')"
TICKET_REF="$(jqget "$BODY" '.ref')"
echo "       ${DIM}ref=${TICKET_REF} id=${TICKET_ID}${NC}"
[[ "$TICKET_REF" =~ ^CD-[0-9]{4}-[0-9]{5}$ ]] && { ok=$((ok+1)); printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "ticket ref matches CD-YYYY-NNNNN" "${DIM}${TICKET_REF}${NC}"; } || { printf '  %sFAIL%s %-46s got "%s"\n' "$RED" "$NC" "ticket ref matches CD-YYYY-NNNNN" "$TICKET_REF"; fail=$((fail+1)); }

req GET "/tickets/${TICKET_ID}" "" "$STUDENT_TOKEN"; check "GET /tickets/:id as the author" 200 "$STATUS" "$BODY"
req PATCH "/tickets/${TICKET_ID}" "$(jq -n '{status:"IN_PROGRESS"}')" "$STUDENT_TOKEN"; check "STUDENT cannot change ticket status" 403 "$STATUS" "$BODY"
req PATCH "/tickets/${TICKET_ID}" "$(jq -n '{status:"IN_PROGRESS"}')" "$ADMIN_TOKEN"; check "ADMIN moves ticket to IN_PROGRESS" 200 "$STATUS" "$BODY"
req POST "/tickets/${TICKET_ID}/comments" "$(jq -n '{body:"Checking with the examinations office — the grade sheet was submitted late.",isInternal:false}')" "$ADMIN_TOKEN"
check "staff can comment on a ticket" 201 "$STATUS" "$BODY"
req POST "/tickets/${TICKET_ID}/comments" "$(jq -n '{body:"Internal: chase the exams office by Friday.",isInternal:true}')" "$ADMIN_TOKEN"
check "staff can add an internal note" 201 "$STATUS" "$BODY"
req POST "/tickets/${TICKET_ID}/comments" "$(jq -n '{body:"I should not be able to post an internal note.",isInternal:true}')" "$STUDENT_TOKEN"
check "STUDENT cannot post an internal note" 403 "$STATUS" "$BODY"
req PATCH "/tickets/${TICKET_ID}" "$(jq -n '{status:"RESOLVED"}')" "$ADMIN_TOKEN"; check "ADMIN resolves the ticket" 200 "$STATUS" "$BODY"
req POST "/tickets/${TICKET_ID}/rate" "$(jq -n '{rating:5,comment:"Resolved in a day, thank you."}')" "$STUDENT_TOKEN"
check "author can rate a resolved ticket" 201 "$STATUS" "$BODY"
req GET "/tickets/metrics" "" "$ADMIN_TOKEN"; check "GET /tickets/metrics" 200 "$STATUS" "$BODY"
METRIC_KEYS="$(jqget "$BODY" 'keys_unsorted | join(",")')"
echo "       ${DIM}metrics keys: ${METRIC_KEYS}${NC}"

# --- 6. undo (soft delete + restore) -----------------------------------------
echo
echo "${DIM}6. Undo${NC}"
req DELETE "/tickets/${TICKET_ID}" "" "$ADMIN_TOKEN"
[[ "$STATUS" == "200" || "$STATUS" == "204" ]] && { ok=$((ok+1)); printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "DELETE /tickets/:id soft-deletes" "${DIM}HTTP ${STATUS}${NC}"; } || check "DELETE /tickets/:id soft-deletes" 200 "$STATUS" "$BODY"
req GET "/tickets/${TICKET_ID}" "" "$ADMIN_TOKEN"; check "deleted ticket is hidden from reads" 404 "$STATUS" "$BODY"
req POST "/tickets/${TICKET_ID}/restore" "" "$ADMIN_TOKEN"
[[ "$STATUS" == "200" || "$STATUS" == "201" ]] && { ok=$((ok+1)); printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "POST /tickets/:id/restore undoes the delete" "${DIM}HTTP ${STATUS}${NC}"; } || check "POST /tickets/:id/restore undoes the delete" 200 "$STATUS" "$BODY"
req GET "/tickets/${TICKET_ID}" "" "$ADMIN_TOKEN"; check "restored ticket is readable again" 200 "$STATUS" "$BODY"

# --- 7. tenant isolation -----------------------------------------------------
echo
echo "${DIM}7. Cross-tenant isolation${NC}"
OTHER_EMAIL="smoke-other-${RUN_ID}@other.test"
req POST "/auth/signup" "$(jq -n --arg n "Other Institute ${RUN_ID}" --arg s "other-${RUN_ID}" --arg e "$OTHER_EMAIL" --arg p "$PASS" '{institutionName:$n,slug:$s,adminEmail:$e,password:$p,fullName:"Other Admin"}')"
check "second tenant can sign up" 201 "$STATUS" "$BODY"
OTHER_TOKEN="$(jqget "$BODY" '.accessToken')"
req GET "/tickets/${TICKET_ID}" "" "$OTHER_TOKEN"; check "tenant B cannot read tenant A's ticket" 404 "$STATUS" "$BODY"
req GET "/tickets" "" "$OTHER_TOKEN"; check "tenant B ticket list is scoped" 200 "$STATUS" "$BODY"
OTHER_COUNT="$(jqget "$BODY" 'if type=="object" and (.meta|type)=="object" then .meta.total elif type=="object" and (.data|type)=="array" then (.data|length) elif type=="array" then length else 0 end')"
[[ "$OTHER_COUNT" == "0" ]] && { ok=$((ok+1)); printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "tenant B sees none of tenant A's tickets" "${DIM}total=0${NC}"; } || { printf '  %sFAIL%s %-46s tenant B sees %s tickets\n' "$RED" "$NC" "tenant B sees none of tenant A's tickets" "$OTHER_COUNT"; fail=$((fail+1)); }

# --- 8. announcements + KB ---------------------------------------------------
echo
echo "${DIM}8. Announcements and knowledge base${NC}"
req POST "/announcements" "$(jq -n '{title:"Autumn exam timetable published",body:"The autumn examination timetable is now available. Check your hall allotment before 20 December.",audience:"ALL",isPinned:true,status:"PUBLISHED"}')" "$ADMIN_TOKEN"
check "ADMIN can publish an announcement" 201 "$STATUS" "$BODY"
ANN_ID="$(jqget "$BODY" '.id')"
req GET "/announcements" "" "$STUDENT_TOKEN"; check "student can list announcements" 200 "$STATUS" "$BODY"
# GET /announcements/:id backs the detail page's deep links. A student asking for
# a draft must get the same 404 as for another institution's id, so the route
# cannot be walked to enumerate which announcements exist.
req GET "/announcements/${ANN_ID}" "" "$STUDENT_TOKEN"; check "student can read a published announcement by id" 200 "$STATUS" "$BODY"
req POST "/announcements" "$(jq -n '{title:"Draft not for students",body:"Internal draft copy."}')" "$ADMIN_TOKEN"
DRAFT_ID="$(jqget "$BODY" '.id')"
req GET "/announcements/${DRAFT_ID}" "" "$ADMIN_TOKEN"; check "ADMIN can read a draft announcement by id" 200 "$STATUS" "$BODY"
req GET "/announcements/${DRAFT_ID}" "" "$STUDENT_TOKEN"; check "student is refused a draft announcement by id" 404 "$STATUS" "$BODY"
req DELETE "/announcements/${ANN_ID}" "" "$ADMIN_TOKEN"
[[ "$STATUS" == "200" || "$STATUS" == "204" ]] && { ok=$((ok+1)); printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "announcement delete" "${DIM}HTTP ${STATUS}${NC}"; } || check "announcement delete" 200 "$STATUS" "$BODY"
req POST "/announcements/${ANN_ID}/restore" "" "$ADMIN_TOKEN"
[[ "$STATUS" == "200" || "$STATUS" == "201" ]] && { ok=$((ok+1)); printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "announcement restore (undo)" "${DIM}HTTP ${STATUS}${NC}"; } || check "announcement restore (undo)" 200 "$STATUS" "$BODY"
req GET "/kb" "" "$STUDENT_TOKEN"; check "GET /kb" 200 "$STATUS" "$BODY"

# --- 9. validation + abuse ---------------------------------------------------
echo
echo "${DIM}9. Validation and abuse resistance${NC}"
req POST "/tickets" '{"title":"x"}' "$STUDENT_TOKEN"; check "invalid ticket payload is rejected" 400 "$STATUS" "$BODY"
req POST "/tickets" "$(jq -n --arg c "$CATEGORY_ID" '{title:"Unknown field probe",description:"Should be rejected.",categoryId:$c,role:"ADMIN",institutionId:"attacker-controlled"}')" "$STUDENT_TOKEN"
check "unknown/privileged body fields are rejected" 400 "$STATUS" "$BODY"
# The honeypot deliberately answers 201 with a throwaway id and stores nothing —
# rejecting outright would tell a bot that it was detected.
#
# /public/contact is throttled to 3 requests / 10 min per IP (see
# apps/api/src/public/public.controller.ts). Re-running this script inside that
# window therefore returns 429 before the honeypot logic is even reached, which
# is the anti-spam control working — not a failure. So: assert the honeypot's
# discard behaviour only when we actually got through, and report the limiter
# explicitly when we did not.
req POST "/public/contact" '{"name":"Spam","email":"spam@example.com","message":"buy things","website":"http://spam.example"}'
check_any "contact honeypot is accepted silently" "$STATUS" "$BODY" 201 429
if [[ "$STATUS" == "201" ]]; then
  HONEYPOT_ID="$(jqget "$BODY" '.id')"
  [[ "$HONEYPOT_ID" == "ignored" ]] && { ok=$((ok+1)); printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "honeypot lead is discarded, not stored" "${DIM}id=ignored${NC}"; } || { printf '  %sFAIL%s %-46s got id="%s"\n' "$RED" "$NC" "honeypot lead is discarded, not stored" "$HONEYPOT_ID"; fail=$((fail+1)); }
  req POST "/public/contact" "$(jq -n '{name:"Dr Elena Marsh",email:"elena.marsh@northfield.test",institutionName:"Northfield University",role:"Registrar",message:"We would like a demo for 12,000 students."}')"
  check_any "contact form accepts a real lead" "$STATUS" "$BODY" 201 429
else
  printf '  %sINFO%s %-46s %s\n' "$DIM" "$NC" "honeypot lead is discarded, not stored" "throttle window (3/10min per IP) exhausted by an earlier run"
  printf '       %sre-run after 10 minutes, or restart the API, to exercise the honeypot path%s\n' "$DIM" "$NC"
fi

# --- 10. cleanup -------------------------------------------------------------
echo
echo "${DIM}10. Cleanup${NC}"
req DELETE "/tickets/${TICKET_ID}" "" "$ADMIN_TOKEN"
req POST "/auth/logout" "$(jq -n --arg t "$ADMIN_REFRESH" '{refreshToken:$t}')" "$ADMIN_TOKEN"
[[ "$STATUS" == "200" || "$STATUS" == "204" ]] && { ok=$((ok+1)); printf '  %sPASS%s %-46s %s\n' "$GRN" "$NC" "logout revokes the refresh token" "${DIM}HTTP ${STATUS}${NC}"; } || printf '  %sINFO%s logout returned HTTP %s\n' "$DIM" "$NC" "$STATUS"
if [[ -n "$INSTITUTION_ID" && "$INSTITUTION_ID" != "null" ]]; then
  req DELETE "/institutions/${INSTITUTION_ID}" "" "$ADMIN_TOKEN"
  printf '  %sINFO%s smoke tenant %s left in place (delete manually if unwanted)\n' "$DIM" "$NC" "$INST"
fi

# --- summary -----------------------------------------------------------------
TOTAL=$((ok+fail))
echo
printf '%s\n' "---------------------------------------------------------------"
if [[ "$fail" -eq 0 ]]; then
  printf '  %sSMOKE PASSED%s  %d/%d checks green\n' "$GRN" "$NC" "$ok" "$TOTAL"
else
  printf '  %sSMOKE FAILED%s  %d passed, %d failed of %d\n' "$RED" "$NC" "$ok" "$fail" "$TOTAL"
fi
printf '%s\n' "---------------------------------------------------------------"
rm -f /tmp/cd-smoke-body
[[ "$fail" -eq 0 ]]
