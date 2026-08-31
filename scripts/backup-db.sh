#!/usr/bin/env bash
#
# Dumps the production database to a timestamped file.
#
#   DATABASE_PUBLIC_URL='postgresql://user:pass@host:port/db' ./scripts/backup-db.sh [output-dir]
#
# On Railway: copy DATABASE_PUBLIC_URL from the Postgres service -> Variables.
# Use the PUBLIC url, not DATABASE_URL -- the internal *.railway.internal host
# only resolves inside Railway's network.
#
# Needs the Postgres client tools (macOS: brew install libpq). pg_dump must be
# at least the server's major version.
#
# The output is custom format (-Fc): compressed, and restorable selectively.

set -euo pipefail

# The connection URL always comes from the environment, so it never lands in
# shell history; the only positional argument is where to write.
URL="${DATABASE_PUBLIC_URL:-}"
OUT_DIR="${BACKUP_DIR:-${1:-./backups}}"

if [ -z "$URL" ]; then
    echo "error: no connection URL." >&2
    echo "usage: DATABASE_PUBLIC_URL='postgresql://...' $0 [output-dir]" >&2
    echo "       (output-dir defaults to ./backups; BACKUP_DIR also works)" >&2
    exit 2
fi

case "$URL" in
    *railway.internal*)
        echo "error: that is the internal hostname, reachable only from inside Railway." >&2
        echo "Use DATABASE_PUBLIC_URL from the Postgres service's Variables tab." >&2
        exit 2
        ;;
esac

# Homebrew installs libpq keg-only, so pick it up even when it is not on the PATH.
for candidate in /opt/homebrew/opt/libpq/bin /usr/local/opt/libpq/bin; do
    if [ -x "$candidate/pg_dump" ]; then
        PATH="$candidate:$PATH"
        break
    fi
done

if ! command -v pg_dump >/dev/null 2>&1; then
    echo "error: pg_dump not found. Install the Postgres client tools:" >&2
    echo "  macOS:  brew install libpq && brew link --force libpq" >&2
    echo "  Debian: sudo apt install postgresql-client" >&2
    exit 2
fi

mkdir -p "$OUT_DIR"
STAMP="$(date +%Y-%m-%d-%H%M%S)"
FILE="$OUT_DIR/yarn-accounts-$STAMP.dump"

echo "Dumping to $FILE ..."
pg_dump --format=custom --no-owner --no-privileges --file="$FILE" "$URL"

# A dump that "succeeded" but is empty is worse than no backup, because it
# looks like one. Fail loudly instead.
if [ ! -s "$FILE" ]; then
    echo "error: the dump is empty; not keeping it." >&2
    rm -f "$FILE"
    exit 1
fi

# Keep the most recent KEEP backups; a monthly job would otherwise grow forever.
KEEP="${KEEP:-12}"
ls -1t "$OUT_DIR"/yarn-accounts-*.dump 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do
    echo "Removing old backup: $(basename "$old")"
    rm -f "$old"
done

SIZE="$(du -h "$FILE" | cut -f1)"
TABLES="$(pg_restore --list "$FILE" | grep -c 'TABLE DATA' || true)"
echo "Done: $FILE ($SIZE, $TABLES tables with data)"
echo "Verify a backup occasionally by restoring it into a scratch database."
