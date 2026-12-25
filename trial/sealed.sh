# Asks an ordinary server and the Cloudflare copy the same things, inside a box with no way out to the internet.
# The command that starts the copy on 3000 is in start.txt: named here, the pkill below would end this script too.
# sudo env RUNPATH="$PATH" [PLAIN=folder of the ordinary build] bash trial/sealed.sh
pkill -f wrangler; pkill -f "vite preview"; pkill workerd; pkill -f stub.mjs; sleep 2
export START="$(cat start.txt)"
grep -oE '^[A-Z][A-Z0-9_]+' .env.example | sort -u > names; wc -l < names
{ cat .env.production.local; grep -v -x -f <(cut -d= -f1 .env.production.local) names | sed 's/$/=stub/' | sed 's/^STRIPE_SECRET_KEY=.*/STRIPE_SECRET_KEY=sk_test_stub/; s/^RESEND_API_KEY=.*/RESEND_API_KEY=re_stub/; /^NODE_ENV=/d; /^RUN_TIMED_JOBS=/d; /^PORT=/d'; } > run.env
{ echo NEXTJS_ENV=production; cat run.env; } > .dev.vars
[ -d dist/server ] && cp .dev.vars dist/server/.dev.vars
chmod a+r run.env .dev.vars; chown -R runner . "${PLAIN:-.}" 2>/dev/null
cat > inside.sh <<'X'
ip link set lo up
su runner -s /bin/bash <<'Y'
cd "$HERE"; export PATH="$RUNPATH" WRANGLER_SEND_METRICS=false
curl -s -m 3 https://example.com > /dev/null && echo "NOT SEALED"
node trial/stub.mjs > stub.log 2>&1 &
(set -a; . ./run.env; set +a; cd "${PLAIN:-.}"; PORT=3001 node server/start.mjs > "$HERE/node.log" 2>&1) &
$START > dev2.log 2>&1 &
for p in 3001 3000; do for i in $(seq 90); do curl -sf -o /dev/null http://localhost:$p/api/up && break; sleep 1; done; echo "$p: $(curl -s -o /dev/null -w '%{http_code}' http://localhost:$p/api/up)"; done
node trial/heap.mjs "just started"
node trial/routes.mjs http://localhost:3001 http://localhost:3000
node trial/heap.mjs "after every API route"
node server/check/check.mjs http://localhost:3000 1000 | tail -4
node trial/heap.mjs "after every page as well"
grep -i -E "error|exceeded|unsupported|not implemented|unenv" dev2.log | sort | uniq -c | sort -rn | head -40 | cut -c1-260
Y
X
HERE="$PWD" unshare -n bash inside.sh
