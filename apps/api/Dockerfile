# ---- deps -------------------------------------------------------------------
FROM node:20-alpine AS deps
WORKDIR /app
# openssl must be present when prisma generate runs: it probes `openssl version`
# to pick the engine target, and on failure silently ships an OpenSSL-1.1
# engine that cannot load on Alpine's OpenSSL 3 ("Error loading shared library").
RUN apk add --no-cache openssl
COPY package*.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund || npm install --no-audit --no-fund
RUN npx prisma generate

# ---- build ------------------------------------------------------------------
FROM node:20-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build
# Prune dev deps for the runtime image
RUN npm prune --omit=dev

# ---- runtime ----------------------------------------------------------------
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    PORT=4000 \
    UPLOAD_DIR=/var/lib/campusdesk/uploads
RUN apk add --no-cache curl tini openssl \
    && addgroup -S app && adduser -S app -G app \
    && mkdir -p /var/lib/campusdesk/uploads && chown -R app:app /var/lib/campusdesk
COPY --from=build --chown=app:app /app/node_modules ./node_modules
COPY --from=build --chown=app:app /app/dist ./dist
COPY --from=build --chown=app:app /app/package.json ./package.json
COPY --from=build --chown=app:app /app/prisma ./prisma
# Pre-baked guard: resolve every external require in dist/ against the PRUNED
# node_modules. A devDependency leak (the seed's faker import crash-looped the
# production container twice) fails the image build right here instead of on
# the VM, where there is no SSH and the only window is the GCS diag bundle.
RUN node -e 'const fs=require("fs"),path=require("path"),mods=new Set();!function walk(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);if(fs.statSync(p).isDirectory())walk(p);else if(f.endsWith(".js"))for(const m of fs.readFileSync(p,"utf8").matchAll(/require\("([^".][^"]*)"\)/g)){const s=m[1];mods.add(s.startsWith("@")?s.split("/").slice(0,2).join("/"):s.split("/")[0])}}}("dist");let bad=0;for(const m of mods){try{require.resolve(m)}catch(e){console.error("MISSING MODULE:",m);bad++}}if(bad){console.error(bad+" module(s) required by dist/ are absent after prune");process.exit(1)}console.log("module scan ok: "+mods.size+" external requires resolve")'
USER app
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --retries=10 --start-period=40s \
  CMD node -e "fetch('http://127.0.0.1:4000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# migrate deploy runs pending migrations; the seed bootstrap is a no-op unless
# SEED_DEMO=true, so production starts clean and demo tenants start populated.
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/seed/bootstrap.js && node dist/main.js"]
