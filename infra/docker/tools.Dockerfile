# syntax=docker/dockerfile:1
# What the server's update helper builds the portal and the phone app in (deploy/update_helper/tools.py, D-437): Node, git
# and pnpm, and nothing of AMPM's. It copies nothing, holds no secret and is never published or deployed.
ARG NODE_VERSION=24.22.1

FROM node:${NODE_VERSION}-bookworm-slim
RUN apt-get update \
	&& apt-get install -y --no-install-recommends ca-certificates git \
	&& rm -rf /var/lib/apt/lists/*
# pnpm itself, at the version the repository names, is fetched once here and not at every build.
ENV COREPACK_HOME=/opt/corepack
RUN corepack enable && corepack prepare pnpm@12.15.0 --activate && chmod -R a+rX /opt/corepack
USER node
