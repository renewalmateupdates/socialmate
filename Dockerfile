# SocialMate as one container, for any host that isn't Vercel (docs/RUN_ANYWHERE.md).
#
#   docker build --build-arg NEXT_PUBLIC_APP_URL=https://socialmate.studio … -t socialmate .
#   docker run -p 3000:3000 --env-file run.env --memory 512m socialmate

FROM node:24-slim AS build
WORKDIR /app
ENV SELF_HOSTED=1 NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
# Every one the code reads. An ARG stays written down in the image, so only what every
# visitor can see may be one. Railway fills them in from the settings by itself.
ARG NEXT_PUBLIC_APP_URL NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_GOOGLE_CLIENT_ID NEXT_PUBLIC_GA_MEASUREMENT_ID NEXT_PUBLIC_GA4_ID \
    NEXT_PUBLIC_VAPID_PUBLIC_KEY NEXT_PUBLIC_YOUTUBE_CONNECT_OPEN NEXT_PUBLIC_META_CONNECT_OPEN
# No secret ever reaches a build: the pages are made with the key every visitor has. What
# that key can't read is filled in when the server starts (app/api/cron/refresh-pages).
# Railway's builder also refuses a secret handed over as a file.
RUN SUPABASE_SERVICE_ROLE_KEY="$NEXT_PUBLIC_SUPABASE_ANON_KEY" npm run build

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
