{ pkgs }:
let
  inherit (pkgs) lib;
  root = ../.;
  manifests = lib.fileset.unions [
    ../package.json
    ../bun.lock
    ../bunfig.toml
    ../apps/cli/package.json
    ../apps/server/package.json
    ../apps/tv/package.json
    ../packages/contracts/package.json
    ../packages/tooling/package.json
    ../packages/tsconfig/package.json
  ];
  bunVersion = (builtins.fromJSON (builtins.readFile ../package.json)).engines.bun;
  bun = pkgs.bun.overrideAttrs (_: {
    version = bunVersion;
    src = pkgs.fetchurl {
      url = "https://github.com/oven-sh/bun/releases/download/bun-v${bunVersion}/bun-linux-x64-baseline.zip";
      hash = "sha256-leV+7L4V1FcLA1O60Onu4zZWyKTlM67oZ3ga2+LacB0=";
    };
  });
  dependencies = pkgs.stdenvNoCC.mkDerivation {
    pname = "homescreen-dependencies";
    version = "0";
    src = lib.fileset.toSource {
      inherit root;
      fileset = manifests;
    };
    nativeBuildInputs = [ bun ];
    dontConfigure = true;
    dontFixup = true;
    buildPhase = ''
      export HOME="$TMPDIR/home"
      mkdir -p "$HOME"
      bun --no-env-file install --frozen-lockfile --ignore-scripts
    '';
    installPhase = ''
      mkdir -p "$out"
      find . -type d -name node_modules -prune -exec cp -a --parents {} "$out" \;
      # Bun's isolated linker nondeterministically links peer bins into the package store.
      find "$out" -path '*/node_modules/.bun/*/node_modules/.bin' -prune -exec rm -rf {} +
    '';
    outputHashMode = "recursive";
    outputHashAlgo = "sha256";
    outputHash = "sha256-0eFgUzQvPfqDJYuIrp7uNEi5fpDCZmAmQs6q3GnfOpQ=";
  };
  src = lib.fileset.toSource {
    inherit root;
    fileset = lib.fileset.unions [
      manifests
      ../apps/server/src
      ../apps/tv/src
      ../apps/tv/public
      ../apps/tv/webos
      ../apps/tv/index.html
      ../apps/tv/tsconfig.json
      ../packages/contracts/src
      ../packages/tooling/src/build
      ../packages/tsconfig/base.json
      ../packages/tsconfig/browser.json
      ../packages/tsconfig/effect.json
    ];
  };
  common = {
    inherit src;
    nativeBuildInputs = [ bun ];
    dontConfigure = true;
    postUnpack = ''
      cp -a ${dependencies}/. "$sourceRoot/"
      chmod -R u+w "$sourceRoot"
    '';
    preBuild = ''
      export HOME="$TMPDIR/home"
      mkdir -p "$HOME"
    '';
    meta.platforms = [ "x86_64-linux" ];
  };
in
{
  inherit bun;
  cli = pkgs.stdenvNoCC.mkDerivation (
    common
    // {
      pname = "homescreen-cli";
      version = (builtins.fromJSON (builtins.readFile ../apps/cli/package.json)).version;
      src = lib.fileset.toSource {
        inherit root;
        fileset = lib.fileset.unions [
          manifests
          ../apps/cli/src
        ];
      };
      nativeBuildInputs = common.nativeBuildInputs ++ [ pkgs.makeWrapper ];
      buildPhase = ''
        runHook preBuild
        bun --no-env-file build apps/cli/src/main.ts \
          --compile --minify --target=bun-linux-x64-baseline \
          --compile-executable-path=${bun}/bin/bun \
          --no-compile-autoload-dotenv \
          --no-compile-autoload-bunfig \
          --no-compile-autoload-tsconfig \
          --no-compile-autoload-package-json \
          --outfile=homescreen
        runHook postBuild
      '';
      installPhase = ''
        install -Dm755 homescreen "$out/libexec/homescreen"
        makeWrapper "$out/libexec/homescreen" "$out/bin/homescreen" \
          --prefix PATH : ${lib.makeBinPath [ pkgs.openssh ]}
      '';
      dontFixup = true;
      meta = common.meta // {
        mainProgram = "homescreen";
      };
    }
  );
  app-server = pkgs.stdenvNoCC.mkDerivation (
    common
    // {
      pname = "homescreen-app-server";
      version = "0.1.0";
      buildPhase = ''
        runHook preBuild
        bun --no-env-file build apps/server/src/main.ts \
          --compile --minify --target=bun-linux-x64-baseline \
          --compile-executable-path=${bun}/bin/bun \
          --no-compile-autoload-dotenv \
          --no-compile-autoload-bunfig \
          --no-compile-autoload-tsconfig \
          --no-compile-autoload-package-json \
          --outfile=app-server
        runHook postBuild
      '';
      installPhase = ''
        install -Dm755 app-server "$out/bin/app-server"
      '';
      dontFixup = true;
      meta = common.meta // {
        mainProgram = "app-server";
      };
    }
  );
  tv-ipk = lib.makeOverridable (
    {
      apiUrl ? "https://homescreen.veracoechea.com",
    }:
    pkgs.stdenvNoCC.mkDerivation (
      common
      // {
        pname = "homescreen-tv-ipk";
        version = (builtins.fromJSON (builtins.readFile ../apps/tv/webos/appinfo.json)).version;
        nativeBuildInputs = common.nativeBuildInputs ++ [
          pkgs.ares-cli
        ];
        TV_API_URL = apiUrl;
        TV_OUT_DIR = "tv-package";
        buildPhase = ''
          runHook preBuild
          bun --no-env-file packages/tooling/src/build/build.ts --production
          ares-package --no-minify tv-package --outdir ipk
          runHook postBuild
        '';
        installPhase = ''
          mkdir -p "$out"
          cp ipk/*.ipk "$out/"
        '';
        dontFixup = true;
      }
    )
  ) { };
}
