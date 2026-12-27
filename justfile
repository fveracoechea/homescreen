ipk_build := "nix build .#tv-ipk --out-link result-tv --print-out-paths"

[default]
[private]
recipes:
    @just --list

[doc('Build the webOS IPK into result-tv/')]
tv-ipk:
    {{ipk_build}}

[doc('Build and install over root SSH (TV_HOST defaults to lg-c3)')]
tv-install:
    out=$({{ipk_build}}) && bun --no-env-file packages/tooling/src/install-tv.ts "$out"
