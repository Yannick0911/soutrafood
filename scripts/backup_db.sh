#!/usr/bin/env bash
# Sauvegarde ponctuelle de la base Postgres locale (Checkpoint 6,
# PLAN_DURCISSEMENT_LOCAL.md). Format custom pg_dump (-Fc) : compressé,
# restaurable sélectivement, standard pour pg_restore.
set -euo pipefail

cd "$(dirname "$0")/.."
set -a
source .env
set +a

BACKUP_DIR="backups"
mkdir -p "$BACKUP_DIR"

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
OUT_FILE="$BACKUP_DIR/soutrafood_${TIMESTAMP}.dump"

DB_HOST=$(echo "$DATABASE_URL" | sed -E 's#.*@([^:/]+).*#\1#')
DB_PORT=$(echo "$DATABASE_URL" | sed -E 's#.*:([0-9]+)/.*#\1#')

PGPASSWORD="$POSTGRES_PASSWORD" pg_dump \
  -h "$DB_HOST" -p "$DB_PORT" -U "$POSTGRES_USER" \
  -Fc "$POSTGRES_DB" -f "$OUT_FILE"

echo "Sauvegarde créée : $OUT_FILE"
