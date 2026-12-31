#!/bin/bash
# Focused browser tests: run the tests of the game areas a change touched.
#   tests/t.sh map gifts     the tests of those areas (or tests by name), 3 at a time, one line each
#   tests/t.sh list          the areas and their tests
#   tests/t.sh all           everything (for major releases, ~5 minutes)
# Each test checks itself (ok(...)) and ends with "RESULT PASS n/n" or "RESULT FAIL"; full logs in tests/out/<test>.txt.
# J=<n> runs n at a time (default 3).
. "$(dirname "$0")/lib.sh"
J=${J:-3}
declare -A AREA=(
  [core]="smoke v269 v2717 v21616 v21617"
  [house]="v2150 v2141 v21412 v2149 v2167 v2168 v21611 v21614 v2172 v2175 v21713 v21718 v217182"
  [map]="fruit face pals tag excite props walkgift v258 v260 v261 v268 v270 v2713 v2714b v2724 v283 v290 v2104 v2120 v2121 v2122 v2130 v2140 v2141 v2149 v21412 v2150 v2160 v2177"
  [gifts]="gifts giftflow giftrun walkgift drops v257 v260 v261 v2722 v2110 v2111 v2120 v2121 v2122 v2123 v2140 v2178"
  [learn]="chain chain2 loop v257 v260 v267 v273 v2122"
  [words]="v242 smoke v267 v2714 v2121 v2122"
  [stones]="stones v267 v2721 v2122"
  [puzzle]="puzzle ghost v242 v258 v273 v2122 v21712"
  [read]="mushaf focus v257 v260 v268 readplay v2101 v2123 v21716"
  [explorers]="hold sync sync1 pals v271 v2105 v21311 v2170"
  [sync]="sync sync1 v271 v2120 v21311 v2165"
  [bag]="v241 v242 drops v258 v261 v2715 v2110 v2111 v2123"
  [settings]="speed v257 v2714"
  [audio]="loop speed dl v260 v267 v2123 v2180 v2187"
  [updates]="update v2718"
  [awards]="show"
  [files]="v241 v2105"
  [art]="allgifts face props v2101 v2104 moves v2170 v21719"
  [layout]="hit contrast"
  [buttons]="buttons"
  [elder]="elder stakes v261 v2611 v2612 v2614 v275 v280 v284"
)
declare -A SECS=([v2150]=240 [v2160]=180 [dl]=280 [buttons]=500 [allgifts]=300 [face]=240 [stakes]=120 [readplay]=150 [contrast]=150 [pals]=90)
if [ -z "$1" ] || [ "$1" = list ]; then for a in "${!AREA[@]}"; do printf '  %-10s %s\n' "$a" "${AREA[$a]}"; done | sort; exit; fi
tests=()
for x in "$@"; do
  if [ "$x" = all ]; then for a in "${!AREA[@]}"; do tests+=(${AREA[$a]}); done
  elif [ -n "${AREA[$x]}" ]; then tests+=(${AREA[$x]})
  else tests+=("$x"); fi
done
tests=($(printf '%s\n' "${tests[@]}" | awk '!s[$0]++')) # each once
start_server
one() {
  local t=$1 s=$(date +%s)
  bash "$T/run.sh" "$t" "${SECS[$t]:-90}" >/dev/null 2>&1
  local r=$(grep -m1 '^RESULT' "$OUT/$t.txt" 2>/dev/null) secs=$(( $(date +%s) - s ))
  if [[ "$r" == "RESULT PASS"* ]]; then echo "✓ $t ${r#RESULT PASS } (${secs}s)"
  elif [ -z "$r" ]; then echo "✗ $t: no result (${secs}s)"
  else echo "✗ $t ${r#RESULT FAIL } (${secs}s)"; sed -n '/^RESULT/,$p' "$OUT/$t.txt" | grep '✗'; fi
}
# the update test makes the server announce a newer version: it runs on its own, first
par=()
for t in "${tests[@]}"; do if [ "$t" = update ]; then one update; else par+=("$t"); fi; done
running=0
for t in "${par[@]}"; do
  one "$t" > "$OUT/.line-$t" &
  running=$((running + 1))
  if [ $running -ge "$J" ]; then wait -n; running=$((running - 1)); fi
done
wait
fails=0
for t in "${par[@]}"; do cat "$OUT/.line-$t"; grep -q '^✗' "$OUT/.line-$t" && fails=$((fails + 1)); rm -f "$OUT/.line-$t"; done
exit $fails
