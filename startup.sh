#!/bin/sh
cd "$(dirname "$0")" || exit 1
curl -fsS http://127.0.0.1:8080/ >/dev/null 2>&1 && exit 0
npm run dev >screenshots/dev-server.log 2>&1 </dev/null &
