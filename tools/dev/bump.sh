#!/bin/bash
# Vor jeder Veröffentlichung: neue Version an alle Importe, damit Browser sofort die neuen Dateien laden
cd "$(dirname "$0")/../../docs"; V=$(date +%s)
perl -pi -e "s#(from '\./[a-z0-9]+\.js)(\?v=[0-9]+)?'#\$1?v=$V'#g; s#(import\('\./[a-z0-9]+\.js)(\?v=[0-9]+)?'#\$1?v=$V'#g" js/*.js
perl -pi -e "s#(js/app\.js|css/(?:app|tv|layout)\.css)(\?v=[0-9]+)?\"#\$1?v=$V\"#g" index.html
echo $V
