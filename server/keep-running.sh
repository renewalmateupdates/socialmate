#!/bin/sh
# Starts the server and starts it again when it ends by itself, so that no host's
# limit on restarts is ever reached. As process 1 it also passes on the word to
# stop, and it is what lets a server that hangs end itself (self-watch.mjs).
stop=
trap 'stop=1; kill -TERM "$server" 2> /dev/null' TERM INT
# Railway charges for the files Linux keeps in memory as if the server were using them.
if [ -n "$RAILWAY_PROJECT_ID" ]; then
  (while sleep 300; do perl server/trim-cache.pl .next public node_modules; done) &
fi

while :; do
  node server/start.mjs &
  server=$!
  wait "$server"
  code=$?
  if [ -n "$stop" ]; then
    # The first wait ended because we were told to stop. Give the server its time.
    wait "$server"
    exit 0
  fi
  echo "[keep-running] the server ended with $code. Starting it again." >&2
  sleep 1
done
