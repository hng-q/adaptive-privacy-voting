#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
command -v ss >/dev/null
for port in 3000 "${PORT:-3000}" 8545; do
 if ss -H -ltn "sport = :$port" | grep -q .; then
  echo "Stop the API and Hardhat before archiving the demo (port $port is open)." >&2
  exit 1
 fi
done
if [[ -d .local ]]; then
 mkdir -p -m 700 .demo-backups
 backup=$(mktemp -d .demo-backups/run-XXXXXXXX)
 mv -- .local "$backup/state"
 echo "Archived private demo data under $backup/state"
fi
echo 'Start npm run chain, then npm start in another terminal. Use a new browser tab.'
