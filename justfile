set positional-arguments

ipk_build := "nix build .#tv-ipk --out-link result-tv --print-out-paths"

[default]
[private]
recipes:
    @just --list

[doc('Build the webOS IPK into result-tv/')]
tv-ipk:
    {{ipk_build}}

[doc('Build and install over root SSH (host defaults to TV_HOST or lg-c3)')]
tv-install host=env_var_or_default("TV_HOST", "lg-c3") key=env_var_or_default("TV_SSH_KEY", ""):
    out=$({{ipk_build}}) && bun --no-env-file packages/tooling/src/install-tv.ts "$out" "$1" "$2"
