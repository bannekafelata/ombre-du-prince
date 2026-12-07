#!/bin/sh
# Lance tous les scénarios de test dans Chromium sans interface.
# Prérequis : Node 18+, "npm i puppeteer-core" dans ce dossier, Chrome/Chromium (variable CHROME pour le chemin).
# usage : sh tests/run-all.sh [index.html|dist/ombre-du-prince.html]
cd "$(dirname "$0")"
PAGE="${1:-index.html}"
URL="file://$(cd .. && pwd)/$PAGE"
mkdir -p out
for t in t_boot t_ch1 t_story t_mech t_ai t_vis; do
  echo "=== $t ($PAGE)"
  node run.js "$URL" "$t.js" "out/$t" 2>&1 | tee "out/$t.log"
done
