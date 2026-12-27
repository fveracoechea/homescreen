#!/usr/bin/env bash
set -euo pipefail

mode=${1:?choose compiler, integrated, refreshed, or candidate}
output=$(realpath -m "${2:?provide a fresh output directory}")
harness=$(realpath "$(dirname "$0")")
root=$(git rev-parse --show-toplevel)
entry=usr/palm/applications/com.homescreen.launcher/index.html
: "${BUN_CHROME_PATH:?select the comparison Chromium executable}"
mkdir "$output"
cd "$root"

archive_source() {
  local revision=$1 source=$2
  mkdir "$source"
  git archive "$revision" | tar -xf - -C "$source"
}

package() (
  cd "$1"
  local source="path:$PWD"
  if [[ "$PWD" == "$root" ]]; then source="git+file://$PWD"; fi
  local store
  if [[ $# == 2 ]]; then
    store=$(nix build "$source#tv-ipk" --no-update-lock-file --no-link --print-out-paths)
  else
    store=$(nix build --no-update-lock-file --impure --no-link --print-out-paths --expr "
      (builtins.getFlake \"$source\").packages.x86_64-linux.tv-ipk.override { apiUrl = \"$3\"; }
    ")
  fi
  python3 "$harness/unpack.py" "$store/"*.ipk "$2" > "$2.json"
)

profile() (
  cd "$1"
  bun --no-env-file install --frozen-lockfile
  bun --no-env-file "$harness/profile-build.ts" "$2"
)

workload() {
  bun --no-env-file "$harness/workload.ts" compare "$1" "$2" "$3" "$output/$4.json" "${files[@]}"
}

wallpaper() (
  source=$1 baseline=$2 compiler=$3 candidate=$4 server=$5
  tls=$(mktemp -d)
  mkdir -p "$tls/home/.pki/nssdb" "$tls/home/.local/share/pki/nssdb"
  trap 'rm -rf "$tls"' EXIT
  openssl req -x509 -newkey rsa:2048 -noenc -days 2 -subj '/CN=Homescreen fixture CA' \
    -addext 'basicConstraints=critical,CA:TRUE' -keyout "$tls/ca.key" -out "$tls/ca.crt"
  openssl req -new -newkey rsa:2048 -noenc -subj '/CN=localhost' \
    -keyout "$tls/localhost.key" -out "$tls/localhost.csr"
  printf '%s\n' 'subjectAltName=DNS:localhost' 'extendedKeyUsage=serverAuth' > "$tls/localhost.ext"
  openssl x509 -req -days 2 -in "$tls/localhost.csr" -CA "$tls/ca.crt" \
    -CAkey "$tls/ca.key" -extfile "$tls/localhost.ext" -out "$tls/localhost.crt"
  for db in "$tls/home/.pki/nssdb" "$tls/home/.local/share/pki/nssdb"; do
    certutil -N -d "sql:$db" --empty-password
    certutil -A -d "sql:$db" -n 'Homescreen fixture CA' -t 'C,,' -i "$tls/ca.crt"
  done
  HOME="$tls/home" XDG_DATA_HOME="$tls/home/.local/share" dbus-run-session -- \
    bun --no-env-file "$harness/wallpaper.ts" "$source" "$baseline" "$compiler" "$candidate" \
    "$server/bin/app-server" "$output/wallpaper" "$tls"
  python3 "$harness/summarize-wallpaper.py" "$output/wallpaper/samples.json" > "$output/wallpaper-timings.json"
)

if [[ "$mode" == candidate ]]; then
  git diff --exit-code HEAD -- apps nix flake.nix flake.lock bun.lock \
    packages/contracts packages/tooling/src/build packages/tsconfig
  : "${CHROME94_PATH:?select the Chromium 94 executable}"
  git rev-parse HEAD > "$output/revision.txt"
  package "$root" "$output/default"
  package "$root" "$output/tls" https://localhost:31481
  package "$root" "$output/http" http://127.0.0.1:39145
  python3 - "$output/default.json" <<'PY'
import json
import sys

with open(sys.argv[1]) as file:
    package = json.load(file)
assert package["appInfo"]["appCategory"] == ["home"]
assert package["inlinePreviewCount"] == 5 and not package["packagedPhotos"]
assert package["compilerCacheCalls"] > 0
PY
  bun --no-env-file install --frozen-lockfile
  bun --no-env-file "$harness/compiler-diagnostics.ts" > "$output/compiler-diagnostics.json"
  bun --no-env-file "$harness/preview-compiler-check.ts" > "$output/compiler-preview.log"
  files=("$output/default/$entry")
  BUN_CHROME_PATH="$CHROME94_PATH" workload fail reduce 1 chrome94-file
  bun --no-env-file "$harness/run-production-scenario.ts" run "$output/http/$entry" "$output/explore"
  server=$(nix build .#app-server --no-update-lock-file --no-link --print-out-paths)
  MEASURE_RUNS=1 MEASURE_CANDIDATE_ONLY=1 MEASURE_TRANSFER=1 \
    wallpaper "$root" "$output/tls/$entry" "$output/tls/$entry" "$output/tls/$entry" "$server"
  bun --no-env-file run quality > "$output/quality.log" 2>&1
  bun --no-env-file run verify > "$output/verify.log" 2>&1
  exit
fi

if [[ "$mode" == refreshed ]]; then
  archive_source 9f94056 "$output/source-integrated"
  archive_source 8572dc0 "$output/source-refreshed"
  package "$output/source-integrated" "$output/integrated"
  package "$output/source-refreshed" "$output/refreshed"
  cd "$output/source-refreshed"
  bun --no-env-file install --frozen-lockfile
  files=("$output/integrated/$entry" "$output/refreshed/$entry")
  workload launch no-preference 12 launch
  workload interaction no-preference 6 interaction
  workload trace no-preference 3 trace
  workload slow no-preference 2 slow
  workload fail reduce 2 fail
  bun --no-env-file "$harness/summarize.ts" \
    "$output"/{launch,interaction,trace,slow,fail}.json > "$output/workload-timings.md"
  exit
fi

case "$mode" in
  compiler) arms=(baseline compiler); launches=20; interactions=8; traces=3 ;;
  integrated) arms=(baseline compiler integrated); launches=21; interactions=9; traces=4 ;;
  *) echo "Unknown comparison: $mode" >&2; exit 1 ;;
esac

archive_source 0829175067b3d78ffe35e0c679cd2f2944308e28 "$output/source-baseline"
archive_source 552e36138989b232af8eb299045b95ca071ab2ad "$output/source-compiler"
if [[ "$mode" == integrated ]]; then
  archive_source 9f94056d37bf6a3a4b3cab053fc37163f1a44e2a "$output/source-integrated"
  server=$(nix build "path:$output/source-integrated#app-server" \
    --no-update-lock-file --no-link --print-out-paths)
fi
for arm in "${arms[@]}"; do
  package "$output/source-$arm" "$output/$arm"
  if [[ "$mode" == integrated ]]; then
    package "$output/source-$arm" "$output/$arm-tls" https://localhost:31481
  fi
done

cd "$output/source-$mode"
bun --no-env-file install --frozen-lockfile
files=()
for arm in "${arms[@]}"; do files+=("$output/$arm/$entry"); done
workload launch no-preference "$launches" launch
workload interaction no-preference "$interactions" interaction
workload interaction reduce 4 reduced
workload trace no-preference "$traces" trace
workload slow no-preference 2 slow
workload fail reduce 2 fail
if [[ "$mode" == compiler ]]; then
  workload decode no-preference 10 decode
else
  wallpaper "$PWD" "$output/baseline-tls/$entry" "$output/compiler-tls/$entry" \
    "$output/integrated-tls/$entry" "$server"
fi
files=()
for arm in "${arms[@]}"; do
  profile "$output/source-$arm" "$output/profile-$arm"
  files+=("$output/profile-$arm/index.html")
done
workload profile no-preference 5 profile
bun --no-env-file "$harness/summarize.ts" \
  "$output"/{launch,interaction,reduced,trace,slow,fail,profile}.json > "$output/workload-timings.md"
