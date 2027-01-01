# syntax=docker/dockerfile:1
# The public website's image (apps/web): Next.js's traced standalone server. The build stage repeats the
# server image's install steps line for line (infra/docker/Dockerfile), so when both images are built
# from the same source they share the install layer; the runtime stage carries only Next's standalone
# output (the server, the traced node_modules and the static assets) and runs as the non-root `node`
# user. Every page renders per request (D-046), so this is a Node server, not a static export.
# The exact image, by its digest; raise both together (`docker buildx imagetools inspect node:<version>-bookworm-slim`).
ARG NODE_IMAGE=24.22.1-bookworm-slim@sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c

FROM node:${NODE_IMAGE} AS build
ENV CI=true
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile
# The workspace packages the site imports (@ampm/tokens' generated preset, @ampm/core, @ampm/policy).
RUN pnpm build --filter=web^...
# Next inlines NEXT_PUBLIC_* at build time, into the browser bundle and the CSP middleware alike, so the
# site's API and portal addresses and its Cloudflare Turnstile site key (the enquiry form's bot check)
# are build arguments; the build refuses to run without them rather than baking in the localhost
# defaults and Cloudflare's always-pass test key, whose tokens production's API refuses. next/font
# downloads the fonts here, so the build needs the network.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_PORTAL_URL
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
# The site's own origin, for the sitemap and the pages' metadata base (D-241): the live site unless a
# build names another. Indexing is not a build argument: SITE_INDEXING=on on the container opens it.
# Neither is the visit counter (D-243): the ANALYTICS_* settings on the container switch it on.
ARG NEXT_PUBLIC_SITE_URL=https://site.ampmverse.com
ENV NEXT_TELEMETRY_DISABLED=1
# The photographs are not in git: without the ones deploy/ship-source.sh sends along, the site would go live with plain dark
# grounds, so the build stops here (docs/design/dusk.md §5, D-482).
ARG AMPM_PLAIN_PICTURES=
RUN node packages/ui/scripts/check-pictures.mjs
RUN : "${NEXT_PUBLIC_API_URL:?the build arg NEXT_PUBLIC_API_URL is required}" \
      "${NEXT_PUBLIC_PORTAL_URL:?the build arg NEXT_PUBLIC_PORTAL_URL is required}" \
      "${NEXT_PUBLIC_TURNSTILE_SITE_KEY:?the build arg NEXT_PUBLIC_TURNSTILE_SITE_KEY is required}" \
  && pnpm --filter web build \
  && mkdir -p apps/web/public

FROM node:${NODE_IMAGE} AS runtime
# HOSTNAME: Docker sets it to the container id, and the standalone server binds to it; 0.0.0.0 makes
# the server reachable on the published port and on localhost for the healthcheck.
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /site
# Root-owned and read-only to the server; Next's only writes go to .next/cache (a tmpfs in Compose).
COPY --from=build /repo/apps/web/.next/standalone ./
COPY --from=build /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build /repo/apps/web/public ./apps/web/public
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
