#!/bin/bash
# Lokale Test-Datenbank neu aufbauen (alle Migrationen in der Reihenfolge von reihenfolge.txt). Neue Migration: dort unten anhängen.
cd "$(dirname "$0")/../.."; export GRZ_PRIV="${GRZ_PRIV:-$PWD/private}"; D=/tmp/pg
command -v pg_ctl >/dev/null || for x in /usr/lib/postgresql/*/bin /opt/homebrew/opt/postgresql@*/bin /usr/local/opt/postgresql@*/bin; do [ -d "$x" ] && PATH="$x:$PATH"; done
if ! pg_isready -h $D -p 5433 -q; then
  if [ "$(id -u)" = 0 ]; then R="su postgres -c"; mkdir -p $D && chown postgres $D; else R="bash -c"; mkdir -p $D; fi
  [ -d $D/data ] || $R "PATH=$PATH initdb -D $D/data -U postgres -A trust -E UTF8" >/dev/null
  $R "PATH=$PATH pg_ctl -D $D/data -o '-k $D -p 5433' -l $D/log -w start" >/dev/null
fi
P="psql -h $D -p 5433 -U postgres -q -X"
$P -c "drop database if exists t" -c "create database t" >/dev/null || exit 1
while read -r f; do
  [ -z "$f" ] && continue; g="${f/PRIV/$GRZ_PRIV}"; [ -f "$g" ] || { echo "FEHLT: $g"; exit 1; }
  case "$f" in */001_*|*/004_specials_reset*|*/005_extras.sql|*/006_*|*/007_*) S=0 ;; *) S=1 ;; esac   # diese alten Dateien melden lokal harmlose Fehler
  $P -d t -v ON_ERROR_STOP=$S -f "$g" >/dev/null 2>/tmp/builddb.err || { echo "FEHLER in $f"; grep ERROR /tmp/builddb.err | head -3; exit 1; }
done < tools/dev/reihenfolge.txt
$P -d t -c "update private.app_settings set value='false' where key='maintenance'" >/dev/null && echo DB-OK
