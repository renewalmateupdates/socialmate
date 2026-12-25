# syntax=docker/dockerfile:1
#
# SocialMate as one container, for any host that isn't Vercel (docs/RUN_ANYWHERE.md).
#
#   docker build --secret id=build_env,src=build.env --build-arg APP_VERSION=abc1234 -t socialmate .
#   docker run -p 3000:3000 --env-file run.env --memory 512m socialmate
#
# build.env holds what a build reads: the NEXT_PUBLIC_ values, which end up in the
# pages, and the Supabase service key, which fills them in and is not kept. Railway
# builds by itself and has no such file. It gives the NEXT_PUBLIC_ values as ARGs.

FROM node:24-slim AS build
WORKDIR /app
ENV SELF_HOSTED=1 NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
# Every one the code reads. An ARG stays written down in the image, so only what every
# visitor can see may be one.
ARG NEXT_PUBLIC_APP_URL NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_GOOGLE_CLIENT_ID NEXT_PUBLIC_GA_MEASUREMENT_ID NEXT_PUBLIC_GA4_ID \
    NEXT_PUBLIC_VAPID_PUBLIC_KEY NEXT_PUBLIC_YOUTUBE_CONNECT_OPEN NEXT_PUBLIC_META_CONNECT_OPEN
# The file is mounted for this one step, under a name Next reads and never copies into its
# output. Without it the pages are built with the key every visitor has. What that key can't
# read is filled in when the server starts (app/api/cron/refresh-pages).
RUN --mount=type=secret,id=build_env,target=/app/.env.production.local \
    test -f .env.production.local || export SUPABASE_SERVICE_ROLE_KEY="$NEXT_PUBLIC_SUPABASE_ANON_KEY"; \
    npm run build

FROM node:24-slim
WORKDIR /app
ARG APP_VERSION=""
ENV NODE_ENV=production SELF_HOSTED=1 NEXT_TELEMETRY_DISABLED=1 PORT=3000 APP_VERSION=$APP_VERSION
# Half of a 512 MB machine is the most the code may use for itself: files being
# posted are held outside this number.
ENV NODE_OPTIONS="--max-old-space-size=288"
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --chown=node:node server ./server
COPY --chown=node:node vercel.json ./
USER node
EXPOSE 3000
CMD ["sh", "server/keep-running.sh"]
