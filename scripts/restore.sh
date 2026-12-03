#!/usr/bin/env bash
# PostgreSQL restore script for OpenOrg HRMS
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "Usage: $0 <path-to-backup.dump>" >&2
  exit 1
fi

DUMP_FILE="$1"
if [ ! -f "$DUMP_FILE" ]; then
  echo "Error: Backup file not found: $DUMP_FILE" >&2
  exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

if [ -f "$ROOT_DIR/.env" ]; then
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env"
fi

POSTGRES_DB="${POSTGRES_DB:-openorg_hrms}"
POSTGRES_USER="${POSTGRES_USER:-openorg}"

echo "Restoring '$DUMP_FILE' into database '$POSTGRES_DB'..."
docker compose -f "$ROOT_DIR/docker-compose.yml" exec -T db \
  pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner < "$DUMP_FILE"

echo "Restore complete."
