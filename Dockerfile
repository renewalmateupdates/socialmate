# TRY ONLY, never merged: the pretend database (server/check/stub-supabase.mjs) by itself, so
# that a trial copy on a new host can be built and run with made-up data and no key.
FROM node:24-slim
ENV PORT=54321
COPY server/check/stub-supabase.mjs ./
USER node
CMD ["sh", "-c", "STUB_PORT=$PORT exec node --max-old-space-size=48 stub-supabase.mjs"]
