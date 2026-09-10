#!/usr/bin/env bash
# Restauration d'une sauvegarde produite par backup_db.sh (Checkpoint 6,
# PLAN_DURCISSEMENT_LOCAL.md). --clean --if-exists : repart d'un état propre
# sans échouer si les tables n'existent pas encore.
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "Usage: $0 <fichier .dump>" >&2
  exit 1
fi

DUMP_FILE="$1"
if [ ! -f "$DUMP_FILE" ]; then
  echo "Fichier introuvable : $DUMP_FILE" >&2
  exit 1
fi

cd "$(dirname "$0")/.."
set -a
source .env
set +a

DB_HOST=$(echo "$DATABASE_URL" | sed -E 's#.*@([^:/]+).*#\1#')
DB_PORT=$(echo "$DATABASE_URL" | sed -E 's#.*:([0-9]+)/.*#\1#')

PGPASSWORD="$POSTGRES_PASSWORD" pg_restore \
  --clean --if-exists \
  -h "$DB_HOST" -p "$DB_PORT" -U "$POSTGRES_USER" \
  -d "$POSTGRES_DB" "$DUMP_FILE"

echo "Base restaurée depuis : $DUMP_FILE"
