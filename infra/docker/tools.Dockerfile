# syntax=docker/dockerfile:1
# What the server's update helper builds the portal and the phone app in (deploy/update_helper/tools.py, D-437): Node, git
# and pnpm, and nothing of AMPM's. It copies nothing, holds no secret and is never published or deployed.
# The exact image, by its digest; raise both together (`docker buildx imagetools inspect node:<version>-bookworm-slim`).
ARG NODE_IMAGE=24.22.1-bookworm-slim@sha256:be8204d4bd327363357f532187b752ff62759c31bedf98e9e18fc08c9cbd605c

FROM node:${NODE_IMAGE}
RUN apt-get update \
	&& apt-get install -y --no-install-recommends ca-certificates git \
	&& rm -rf /var/lib/apt/lists/*
# pnpm itself is fetched once here and not at every build; --version has it fetch its native part too. Whoever runs the
# container may write there, for the day the repository names another version.
ENV COREPACK_HOME=/opt/corepack
RUN corepack enable && corepack prepare pnpm@12.15.0 --activate && pnpm --version && chmod -R a+rwX /opt/corepack
# The container runs as whoever starts the helper, and Expo's command line wants that user to have a name.
ARG RUN_AS=1000:1000
RUN getent passwd "${RUN_AS%:*}" || echo "helper:x:${RUN_AS}::/work/home:/bin/bash" >> /etc/passwd
USER ${RUN_AS}
