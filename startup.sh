#!/bin/sh
set -eu
cd "$(dirname "$0")"

# Load Base44-managed secrets (Telegram bot token, webhook secret) for the dev
# server when the platform provides them. Values are never stored in the repo.
if [ -f /run/base44/app.env ]; then
  set -a
  . /run/base44/app.env
  set +a
fi

node scripts/preview.mjs stop || true
if ! curl -sf -o /dev/null --max-time 2 http://127.0.0.1:8080/; then
  nohup npm run dev >>/tmp/app-startup.log 2>&1 &
fi
# Base44's preview serves host port 3000; the dev server listens on 8080.
if ! curl -sf -o /dev/null --max-time 2 http://127.0.0.1:3000/; then
  nohup node scripts/preview-port-3000.mjs >>/tmp/app-startup.log 2>&1 &
fi
