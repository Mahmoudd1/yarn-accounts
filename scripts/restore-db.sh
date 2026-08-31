#!/usr/bin/env bash
#
# Restores a dump produced by backup-db.sh.
#
#   CONFIRM=yes DATABASE_PUBLIC_URL='postgresql://...' ./scripts/restore-db.sh backups/file.dump
#
# DESTRUCTIVE: existing tables are dropped and replaced. CONFIRM=yes is required
# so this cannot run by accident against the wrong database.

set -euo pipefail

FILE="${1:-}"
URL="${DATABASE_PUBLIC_URL:-}"

# Same keg-only handling as the backup script.
for candidate in /opt/homebrew/opt/libpq/bin /usr/local/opt/libpq/bin; do
    if [ -x "$candidate/pg_restore" ]; then
        PATH="$candidate:$PATH"
        break
    fi
done

if [ -z "$FILE" ] || [ -z "$URL" ]; then
    echo "usage: CONFIRM=yes DATABASE_PUBLIC_URL='postgresql://...' $0 <dump-file>" >&2
    exit 2
fi

if [ ! -f "$FILE" ]; then
    echo "error: no such file: $FILE" >&2
    exit 2
fi

if [ "${CONFIRM:-}" != "yes" ]; then
    HOST="$(printf '%s' "$URL" | sed -E 's|.*@([^/:]+).*|\1|')"
    echo "This will DROP and replace the contents of the database at: $HOST" >&2
    echo "Re-run with CONFIRM=yes if that is what you want." >&2
    exit 1
fi

echo "Restoring $FILE ..."
pg_restore --clean --if-exists --no-owner --no-privileges --dbname="$URL" "$FILE"
echo "Done. Restart the app so it reconnects and re-checks the schema."
