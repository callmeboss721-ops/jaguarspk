#!/bin/sh
set -eu
cd "$(dirname "$0")"
node scripts/preview.mjs stop || true
if ! curl -sf -o /dev/null --max-time 2 http://127.0.0.1:8080/; then
  nohup npm run dev >>/tmp/app-startup.log 2>&1 &
fi
# Base44's preview serves host port 3000; the dev server listens on 8080.
if ! curl -sf -o /dev/null --max-time 2 http://127.0.0.1:3000/; then
  nohup node scripts/preview-port-3000.mjs >>/tmp/app-startup.log 2>&1 &
fi
