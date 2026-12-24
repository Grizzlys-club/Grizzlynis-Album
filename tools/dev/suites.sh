#!/bin/bash
# Oberflächen-Tests nacheinander (Port 8765, nie zwei gleichzeitig): tools/dev/suites.sh shop_ui sweep features new_ui social_ui trade_ui specials wartung_test mega_ui skill_e2e
cd "$(dirname "$0")/../.."; export GRZ_PRIV="${GRZ_PRIV:-$PWD/private}"; M="${GRZ_MEDIA:-$PWD/private/GrizzlysAlbum}"
for t in "$@"; do bash tools/dev/builddb.sh >/dev/null 2>&1; echo "=== $t"; python3 tests/$t.py docs "$M" /tmp/ui_$t > /tmp/ui_$t.txt 2>&1; echo "Ende $?"; tail -8 /tmp/ui_$t.txt | cut -c1-400; done
