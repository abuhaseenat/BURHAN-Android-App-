#!/bin/bash
# Full regression run. Use after every change, before any APK.
# Usage: bash tools/design-tests/regression/run-all.sh   (from anywhere)
# Needs: node, playwright (chromium), python3. Output pictures go to $OUT.
# Each line should end with [] (no errors). "home return" shows only the bzHome style line.
R=$(cd "$(dirname "$0")/../../.." && pwd); OUT=${OUT:-/tmp/burhan-tests}; H=$R/www/index.html; mkdir -p $OUT
cd $R; for c in scripts/check-*.mjs; do node $c >/dev/null 2>&1 || echo "FAIL $c"; done
bash tools/design-tests/regression/source-check.sh 2>&1 | tail -1 | cut -c1-40
# the Back test needs the shell bundled with stubs (never commit the bundle)
(cd tools/design-tests/sim; AL=$(grep -o "from '[@][^']*'" ../../../www/android-shell.js | sort -u | sed "s/from '\(.*\)'/--alias:\1=.\/stubs.js/" | tr '\n' ' '); npx esbuild ../../../www/android-shell.js --bundle --format=iife --outfile=../../../www/android-shell.bundle.js $AL --log-level=warning)
cd $R/tools/design-tests
for t in night day; do node contrast.js $H $t 2>&1 | grep -i "low-contrast"; done; node contrast-staff.js $H 2>&1 | grep -i "low-contrast"
echo "views $(node views.js $H $OUT/v 2>&1 | grep -i 'error' | head -2)"; echo "modals $(node modals.js $H 2>&1 | grep -i 'ERR' | head -2)"
for r in owner staff; do echo "audit $r $(timeout 400 node audit.js $H $OUT/au $r night 2>&1 | grep -i 'error' | tail -1)"; done
echo "audit 360 $(VW=360 timeout 400 node audit.js $H $OUT/au owner day 2>&1 | grep -i 'error' | tail -1)"
echo "journey $(timeout 300 node journey.js $H $OUT/j night 2>&1 | grep -i 'error' | tail -1)"
for f in trip-test float-test charts-test reports-filter-test storage-test share-test posday-test notitle-test worth-test extras-test discount-test codes-test resort-test refused-sale-test lendfix-test return-test photoview-test requests-test paybar-test fixsale-test payfix-test movefix-test twinpay-test hideamt-test reqscroll-test; do echo "$f $(timeout 300 node $f.js $H $OUT/x night 2>&1 | grep -i 'error' | tail -1)"; done
echo "home return $(timeout 120 node home-return.js $H 2>&1 | grep -A2 'from sell' | tail -1)"
echo "empty start $(timeout 120 node empty-start-test.js $H 2>&1 | tail -1) $(timeout 120 node empty-start-test.js $H none 2>&1 | tail -1)"
echo "bell zero $(timeout 150 node bellzero-test.js $H 2>&1 | tail -1)"
echo "notify $(timeout 120 node notify-test.js $H 2>&1 | grep -E "^count|^errors" | tr "\n" " ")"
echo "scroll light $(timeout 120 node scroll-light.js $H 2>&1 | tail -1)"
cd $R; echo "tripback $(node tools/design-tests/sim/back.js $H tools/design-tests/sim/scen-tripback.js night 2>&1 | grep errors)"
