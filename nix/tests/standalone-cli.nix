{ pkgs, cli }:
pkgs.runCommand "homescreen-standalone-cli" { nativeBuildInputs = [ pkgs.jq ]; } ''
  mkdir -m 0700 "$TMPDIR/home"
  export HOME="$TMPDIR/home"
  cd "$HOME"

  env PATH= ${cli}/bin/homescreen --version
  env PATH= ${cli}/bin/homescreen profile-schema | jq -e '.properties.version.enum == [1]'

  if env PATH= ${cli}/bin/homescreen doctor --host unused.invalid --json > doctor.json; then
    exit 1
  fi
  jq -e '.error == "unreachable"' doctor.json
  touch "$out"
''
